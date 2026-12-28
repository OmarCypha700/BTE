"""Sales and stock reports: on screen, and as CSV, Excel and PDF. No customer details."""

import csv
import datetime as dt
from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import StaffPermission
from apps.inventory.models import InventoryItem

from . import report_files
from .models import Order, OrderItem

MAX_DAYS = 366


class Period(serializers.Serializer):
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)

    def validate(self, data):
        data["end"] = data.get("end") or timezone.localdate()
        data["start"] = data.get("start") or data["end"] - dt.timedelta(days=29)
        if data["start"] > data["end"]:
            raise serializers.ValidationError("The start date is after the end date.")
        if (data["end"] - data["start"]).days >= MAX_DAYS:
            raise serializers.ValidationError("Choose a period of one year or less.")
        return data


def period(request):
    serializer = Period(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    start, end = serializer.validated_data["start"], serializer.validated_data["end"]
    return start, end, window_of(start, end)


def window_of(start, end):
    """The instants that bound these whole days."""
    after = end + dt.timedelta(days=1)
    return tuple(
        timezone.make_aware(dt.datetime.combine(day, dt.time.min)) for day in (start, after)
    )


def money(value):
    return f"{value or 0:.2f}"


def paid_orders(window):
    """Money verified as received in the window, leaving out what is owed back."""
    return Order.objects.filter(
        payment_status="paid", paid_at__gte=window[0], paid_at__lt=window[1]
    ).exclude(status="cancelled")


def summary(orders):
    totals = orders.aggregate(count=Count("id"), value=Sum("grand_total"))
    return {"orders": totals["count"], "value": money(totals["value"])}


def daily_sales(paid, start, end):
    """Every day of the period in order, including the days without a sale."""
    found = {
        row["day"]: row
        for row in paid.annotate(day=TruncDate("paid_at"))
        .values("day")
        .annotate(orders=Count("id"), revenue=Sum("grand_total"))
        .order_by("day")
    }
    return [
        found.get(day, {"day": day, "orders": 0, "revenue": Decimal("0")})
        for day in (start + dt.timedelta(days=n) for n in range((end - start).days + 1))
    ]


def bucketed(days):
    """Days as they are, or added up into weeks or months so a chart stays readable."""
    size = "day" if len(days) <= 45 else "week" if len(days) <= 186 else "month"
    buckets = {}
    for index, row in enumerate(days):
        key = (
            index
            if size == "day"
            else (len(days) - 1 - index) // 7  # Counted back, so the latest week is whole.
            if size == "week"
            else (row["day"].year, row["day"].month)
        )
        bucket = buckets.setdefault(
            key, {"day": row["day"], "end": row["day"], "orders": 0, "revenue": Decimal("0")}
        )
        bucket["end"] = row["day"]
        bucket["orders"] += row["orders"]
        bucket["revenue"] += row["revenue"]
    return size, [{**row, "revenue": money(row["revenue"])} for row in buckets.values()]


def compared(paid, start, end):
    """Revenue against the period of the same length just before this one."""
    before_end = start - dt.timedelta(days=1)
    before_start = before_end - (end - start)
    now = paid.aggregate(n=Sum("grand_total"))["n"] or Decimal("0")
    before = paid_orders(window_of(before_start, before_end)).aggregate(n=Sum("grand_total"))["n"]
    change = (
        str(((now - before) * 100 / before).quantize(Decimal("0.1"), ROUND_HALF_UP))
        if before
        else None
    )
    return {
        "start": before_start,
        "end": before_end,
        "revenue": money(before),
        "change": change,
    }


def top_items(lines, limit):
    rows = (
        lines.values("sku", "product_name", "variant_label")
        .annotate(units=Sum("quantity"), revenue=Sum("line_total"))
        .order_by("-revenue", "sku")[:limit]
    )
    return [{**row, "revenue": money(row["revenue"])} for row in rows]


def sales_data(start, end, window):
    paid = paid_orders(window)
    totals = paid.aggregate(
        orders=Count("id"),
        subtotal=Sum("subtotal"),
        discount=Sum("discount_total"),
        delivery=Sum("delivery_fee"),
        revenue=Sum("grand_total"),
    )
    lines = OrderItem.objects.filter(order__in=paid)
    placed = Order.objects.filter(created_at__gte=window[0], created_at__lt=window[1])
    days = daily_sales(paid, start, end)
    bucket, series = bucketed(days)
    return {
        "start": start,
        "end": end,
        "totals": {
            "orders": totals.pop("orders"),
            "units": lines.aggregate(n=Sum("quantity"))["n"] or 0,
            **{key: money(value) for key, value in totals.items()},
        },
        "previous": compared(paid, start, end),
        # Never part of revenue: not yet paid, and paid but to be refunded.
        "unpaid": summary(
            placed.filter(payment_status__in=["pending", "failed"]).exclude(status="cancelled")
        ),
        "refund_due": summary(
            Order.objects.filter(
                payment_status="paid",
                status="cancelled",
                paid_at__gte=window[0],
                paid_at__lt=window[1],
            )
        ),
        "by_day": [{**row, "revenue": money(row["revenue"])} for row in days if row["orders"]],
        "bucket": bucket,
        "series": series,
        "by_item": top_items(lines, 50),
    }


def wanted_file(request):
    """`format` belongs to Django REST framework, so the file type is `file`."""
    kind = request.query_params.get("file", "csv")
    if kind not in ("csv", "xlsx", "pdf"):
        raise ValidationError({"file": "Choose csv, xlsx or pdf."})
    return kind


class SalesReport(APIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "orders.view_revenue"}

    def get(self, request):
        return Response(sales_data(*period(request)))


def cell(value):
    """A spreadsheet must not run a value as a formula."""
    text = str(value)
    return f"'{text}" if text.startswith(("=", "+", "-", "@", "\t", "\r")) else text


def csv_response(filename, header, rows):
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response["Cache-Control"] = "no-store"
    response.write("\ufeff")  # So that Excel reads UTF-8.
    writer = csv.writer(response)
    writer.writerow(header)
    writer.writerows([cell(value) for value in row] for row in rows)
    return response


def order_rows(paid):
    for order in paid.order_by("paid_at", "reference").iterator():
        yield [
            timezone.localdate(order.paid_at),
            order.reference,
            order.get_status_display(),
            order.subtotal,
            order.discount_total,
            order.delivery_fee,
            order.grand_total,
        ]


def line_rows(paid):
    lines = (
        OrderItem.objects.filter(order__in=paid)
        .select_related("order")
        .order_by("order__paid_at", "order__reference", "sku")
    )
    for line in lines.iterator():
        yield [
            timezone.localdate(line.order.paid_at),
            line.order.reference,
            line.sku,
            line.product_name,
            line.variant_label,
            line.quantity,
            line.unit_price,
            line.line_total,
        ]


class SalesExport(APIView):
    """`?file=xlsx` or `pdf` is the whole report. CSV is one row per paid order,
    or per item sold with `?detail=items`."""

    permission_classes = [StaffPermission]
    perms = {"GET": "orders.view_revenue"}

    def get(self, request):
        kind = wanted_file(request)
        start, end, window = period(request)
        paid = paid_orders(window)
        name = f"sales-{start}-to-{end}"
        if kind == "pdf":
            body = report_files.sales_pdf(sales_data(start, end, window))
            return report_files.download(f"{name}.pdf", "application/pdf", body)
        if kind == "xlsx":
            body = report_files.sales_workbook(
                sales_data(start, end, window),
                daily_sales(paid, start, end),
                order_rows(paid),
                line_rows(paid),
            )
            return report_files.download(f"{name}.xlsx", report_files.XLSX, body)
        if request.query_params.get("detail") == "items":
            return csv_response(
                f"items-sold-{start}-to-{end}.csv",
                [
                    "Paid on",
                    "Order",
                    "SKU",
                    "Product",
                    "Variant",
                    "Quantity",
                    "Unit price GHS",
                    "Line total GHS",
                ],
                ([*row[:6], money(row[6]), money(row[7])] for row in line_rows(paid)),
            )
        return csv_response(
            f"{name}.csv",
            [
                "Paid on",
                "Order",
                "Status",
                "Items GHS",
                "Discount GHS",
                "Delivery GHS",
                "Total GHS",
            ],
            ([*row[:3], *(money(value) for value in row[3:])] for row in order_rows(paid)),
        )


def stock_rows():
    items = InventoryItem.objects.select_related(
        "variant__product__brand", "variant__product__category"
    ).order_by("variant__product__name", "variant__sku")
    for item in items:
        variant = item.variant
        yield {
            "sku": variant.sku,
            "product": variant.product.name,
            "brand": variant.product.brand.name,
            "category": variant.product.category.name,
            "variant": variant.label,
            "active": variant.is_active,
            "on_hand": item.quantity_on_hand,
            "reserved": item.quantity_reserved,
            "available": item.available,
            "status": item.status,
        }


def stock_totals(rows):
    active = [row for row in rows if row["active"]]
    return {
        "variants": len(active),
        "on_hand": sum(row["on_hand"] for row in rows),
        "reserved": sum(row["reserved"] for row in rows),
        "low_stock": sum(row["status"] == "low_stock" for row in active),
        "out_of_stock": sum(row["status"] == "out_of_stock" for row in active),
    }


def needing_stock(rows, limit):
    """Sold out first, then the fewest left."""
    short = [row for row in rows if row["active"] and row["status"] != "in_stock"]
    return sorted(short, key=lambda row: (row["available"], row["product"], row["sku"]))[:limit]


class StockReport(APIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "inventory.view_inventoryitem"}

    def get(self, request):
        rows = list(stock_rows())
        return Response(
            {
                "totals": stock_totals(rows),
                # The full list is in the files; the screen shows what needs restocking.
                "attention": needing_stock(rows, 100),
            }
        )


class StockExport(APIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "inventory.view_inventoryitem"}

    def get(self, request):
        kind = wanted_file(request)
        name = f"stock-{timezone.localdate()}"
        if kind == "pdf":
            rows = list(stock_rows())
            body = report_files.stock_pdf(rows, stock_totals(rows))
            return report_files.download(f"{name}.pdf", "application/pdf", body)
        keys = [
            "sku",
            "product",
            "brand",
            "category",
            "variant",
            "active",
            "on_hand",
            "reserved",
            "available",
            "status",
        ]
        if kind == "xlsx":
            body = report_files.stock_workbook(keys, stock_rows())
            return report_files.download(f"{name}.xlsx", report_files.XLSX, body)
        return csv_response(
            f"{name}.csv",
            [key.replace("_", " ").capitalize() for key in keys],
            ([row[key] for key in keys] for row in stock_rows()),
        )
