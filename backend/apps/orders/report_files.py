"""The sales and stock reports as Excel workbooks and PDF documents.

Both are drawn from the same figures as the screens, and carry no customer details.
"""

import datetime as dt
import io
from decimal import Decimal
from xml.sax.saxutils import escape

from django.http import HttpResponse
from django.utils import timezone
from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from apps.content.models import StoreSetting

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
# The PDF's built-in fonts have no cedi sign, so both files say GHS.
MONEY_FORMAT = "#,##0.00"
STOCK_STATUS = {"in_stock": "In stock", "low_stock": "Low", "out_of_stock": "Out"}


def download(filename, content_type, body):
    response = HttpResponse(body, content_type=content_type)
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response["Cache-Control"] = "no-store"
    return response


def store_name():
    return StoreSetting.load().store_name


# Excel


def sheet(book, title, header, rows):
    """A sheet with a frozen, filterable header. Decimals are shown as money."""
    page = book.create_sheet(title)
    page.append(header)
    widths = [len(str(name)) for name in header]
    # The row number is counted here: asking openpyxl for it rescans the sheet.
    for number, row in enumerate(rows, start=2):
        for column, value in enumerate(row):
            cell = page.cell(row=number, column=column + 1)
            if isinstance(value, str):
                value = ILLEGAL_CHARACTERS_RE.sub("", value)
                cell.value = value
                cell.data_type = "s"  # Never a formula, whatever it starts with.
            else:
                cell.value = value
                if isinstance(value, Decimal):
                    cell.number_format = MONEY_FORMAT
                elif isinstance(value, dt.date):
                    cell.number_format = "dd mmm yyyy"
            widths[column] = max(
                widths[column], 14 if isinstance(value, dt.date) else len(str(value))
            )
    for cell in page[1]:
        cell.font = Font(bold=True)
        cell.fill = PatternFill("solid", fgColor="EEF2F7")
        cell.alignment = Alignment(vertical="center")
    for column, width in enumerate(widths, start=1):
        page.column_dimensions[get_column_letter(column)].width = min(width + 3, 48)
    page.freeze_panes = "A2"
    page.auto_filter.ref = page.dimensions
    return page


def workbook(sheets):
    book = Workbook()
    book.remove(book.active)
    for title, header, rows in sheets:
        sheet(book, title, header, rows)
    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def sales_workbook(data, days, orders, lines):
    totals = data["totals"]
    summary = [
        ["From", data["start"]],
        ["To", data["end"]],
        ["Paid orders", totals["orders"]],
        ["Items sold", totals["units"]],
        ["Items before discount (GHS)", Decimal(totals["subtotal"])],
        ["Discount (GHS)", Decimal(totals["discount"])],
        ["Delivery (GHS)", Decimal(totals["delivery"])],
        ["Paid revenue (GHS)", Decimal(totals["revenue"])],
        ["Not yet paid, not revenue (GHS)", Decimal(data["unpaid"]["value"])],
        ["To refund, not revenue (GHS)", Decimal(data["refund_due"]["value"])],
    ]
    return workbook(
        [
            ("Summary", ["Measure", "Value"], summary),
            (
                "By day",
                ["Date", "Paid orders", "Revenue (GHS)"],
                [[row["day"], row["orders"], Decimal(row["revenue"])] for row in days],
            ),
            (
                "Orders",
                [
                    "Paid on",
                    "Order",
                    "Status",
                    "Items (GHS)",
                    "Discount (GHS)",
                    "Delivery (GHS)",
                    "Total (GHS)",
                ],
                orders,
            ),
            (
                "Items sold",
                [
                    "Paid on",
                    "Order",
                    "SKU",
                    "Product",
                    "Variant",
                    "Quantity",
                    "Unit price (GHS)",
                    "Line total (GHS)",
                ],
                lines,
            ),
        ]
    )


def stock_workbook(keys, rows):
    return workbook(
        [
            (
                "Stock",
                [key.replace("_", " ").capitalize() for key in keys],
                (
                    [
                        STOCK_STATUS[row[key]]
                        if key == "status"
                        else ("Yes" if row[key] else "No")
                        if key == "active"
                        else row[key]
                        for key in keys
                    ]
                    for row in rows
                ),
            )
        ]
    )


# PDF

styles = getSampleStyleSheet()
small = styles["BodyText"].clone("small", fontSize=8.5, leading=11)
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#5b6472")
LINE = colors.HexColor("#e5e7eb")
BRAND = colors.HexColor("#1558c0")


def amount(value):
    return f"{Decimal(value):,.2f}"


def table(header, rows, widths, right=()):
    """A plain ruled table that repeats its header on each page."""
    body = [header, *rows]
    result = Table(body, colWidths=widths, repeatRows=1, hAlign="LEFT")
    style = [
        ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 8.5),
        ("FONT", (0, 1), (-1, -1), "Helvetica", 8.5),
        ("TEXTCOLOR", (0, 0), (-1, -1), INK),
        ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]
    style += [("ALIGN", (column, 0), (column, -1), "RIGHT") for column in right]
    result.setStyle(TableStyle(style))
    return result


def text(value):
    """Product names are data, not the markup that Paragraph would read."""
    return Paragraph(escape(str(value)), small)


def chart(series, width):
    drawing = Drawing(width, 170)
    bars = VerticalBarChart()
    bars.x, bars.y, bars.width, bars.height = 50, 22, width - 56, 138
    bars.data = [[float(row["revenue"]) for row in series]]  # Bar heights only.
    bars.valueAxis.valueMin = 0
    if not any(bars.data[0]):
        bars.valueAxis.valueMax = 1
    bars.valueAxis.labelTextFormat = "{:,.0f}".format
    bars.valueAxis.labels.fontSize = 7
    bars.valueAxis.strokeColor = None
    bars.valueAxis.visibleGrid = True
    bars.valueAxis.gridStrokeColor = LINE
    step = max(1, len(series) // 6)
    bars.categoryAxis.categoryNames = [
        row["day"].strftime("%d %b") if index % step == 0 else ""
        for index, row in enumerate(series)
    ]
    bars.categoryAxis.labels.fontSize = 7
    bars.categoryAxis.labels.fontName = bars.valueAxis.labels.fontName = "Helvetica"
    bars.categoryAxis.strokeColor = LINE
    bars.categoryAxis.visibleTicks = False
    bars.bars[0].fillColor = BRAND
    bars.bars[0].strokeColor = None
    drawing.add(bars)
    return drawing


def document(title, subtitle, story, pagesize=A4):
    output = io.BytesIO()
    name = store_name()
    heading = f"{name}: {title}" if name else title
    made = timezone.localtime().strftime("%d %b %Y %H:%M")

    def footer(canvas, doc):
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(MUTED)
        canvas.drawString(16 * mm, 10 * mm, f"Made {made}")
        canvas.drawRightString(pagesize[0] - 16 * mm, 10 * mm, f"Page {doc.page}")

    page = SimpleDocTemplate(
        output,
        pagesize=pagesize,
        title=heading,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=18 * mm,
    )
    top = [
        Paragraph(escape(heading), styles["Title"].clone("t", alignment=0, fontSize=17)),
        Paragraph(escape(subtitle), small),
        Spacer(1, 6 * mm),
    ]
    page.build(top + story, onFirstPage=footer, onLaterPages=footer)
    return output.getvalue()


def section(title):
    return Paragraph(title, styles["Heading3"].clone("s", fontName="Helvetica-Bold"))


def sales_pdf(data):
    totals = data["totals"]
    width = A4[0] - 32 * mm
    story = [
        table(
            ["Measure", "GHS or count"],
            [
                ["Paid revenue", amount(totals["revenue"])],
                ["of which delivery", amount(totals["delivery"])],
                ["Paid orders", str(totals["orders"])],
                ["Items sold", str(totals["units"])],
                ["Not yet paid (not revenue)", amount(data["unpaid"]["value"])],
                ["To refund (not revenue)", amount(data["refund_due"]["value"])],
            ],
            [70 * mm, 40 * mm],
            right=(1,),
        ),
        Spacer(1, 6 * mm),
        section(f"Revenue by {data['bucket']} (GHS)"),
        chart(data["series"], width),
        table(
            [
                "Date" if data["bucket"] == "day" else f"{data['bucket'].capitalize()} starting",
                "Paid orders",
                "Revenue (GHS)",
            ],
            [
                [row["day"].strftime("%d %b %Y"), str(row["orders"]), amount(row["revenue"])]
                for row in data["series"]
            ],
            [50 * mm, 30 * mm, 40 * mm],
            right=(1, 2),
        ),
        Spacer(1, 6 * mm),
        section("Items sold, highest value first (up to 50)"),
    ]
    if data["by_item"]:
        story.append(
            table(
                ["Product", "SKU", "Units", "Value (GHS)"],
                [
                    [
                        text(f"{row['product_name']} ({row['variant_label']})"),
                        text(row["sku"]),
                        str(row["units"]),
                        amount(row["revenue"]),
                    ]
                    for row in data["by_item"]
                ],
                [82 * mm, 52 * mm, 16 * mm, 28 * mm],
                right=(2, 3),
            )
        )
    else:
        story.append(text("Nothing sold in this period."))
    subtitle = f"Paid from {data['start']:%d %b %Y} to {data['end']:%d %b %Y}"
    return document("Sales report", subtitle, story)


def stock_pdf(rows, totals):
    story = [
        text(
            f"{totals['on_hand']} units on hand, {totals['reserved']} held for orders. "
            f"{totals['low_stock']} variants low and {totals['out_of_stock']} out of stock."
        ),
        Spacer(1, 4 * mm),
        table(
            ["Product", "Category", "SKU", "On hand", "Held", "Available", "Status"],
            [
                [
                    text(f"{row['product']} ({row['variant']})"),
                    text(row["category"]),
                    text(row["sku"]),
                    str(row["on_hand"]),
                    str(row["reserved"]),
                    str(row["available"]),
                    STOCK_STATUS[row["status"]] if row["active"] else "Not on sale",
                ]
                for row in rows
            ],
            [88 * mm, 28 * mm, 58 * mm, 20 * mm, 16 * mm, 22 * mm, 25 * mm],
            right=(3, 4, 5),
        ),
    ]
    subtitle = f"Stock on {timezone.localdate():%d %b %Y}"
    return document("Stock report", subtitle, story, pagesize=landscape(A4))
