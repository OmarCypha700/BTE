import csv
import datetime as dt
import io

import pytest
from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.catalog.models import Product
from apps.orders.models import Order

pytestmark = pytest.mark.django_db

SALES = "/api/v1/admin/reports/sales/"
STOCK = "/api/v1/admin/reports/stock/"


@pytest.fixture
def boss():
    client = APIClient()
    client.force_authenticate(
        User.objects.create_superuser(email="boss@example.com", password="x-Test-passw0rd")
    )
    return client


def mark(order, **changes):
    Order.objects.filter(pk=order.pk).update(**changes)


def test_revenue_counts_only_paid_orders_that_stand(boss, place, variant_with):
    variant = variant_with(stock=10, price="100.10")
    paid, unpaid, cancelled = (place((variant, n)) for n in (2, 1, 1))
    mark(paid, payment_status="paid", paid_at=timezone.now())
    mark(cancelled, payment_status="paid", paid_at=timezone.now(), status="cancelled")

    data = boss.get(SALES).json()

    assert data["totals"] == {
        "orders": 1,
        "units": 2,
        "subtotal": "200.20",
        "discount": "0.00",
        "delivery": "25.00",
        "revenue": "225.20",
    }
    assert data["unpaid"] == {"orders": 1, "value": "125.10"}
    assert data["refund_due"] == {"orders": 1, "value": "125.10"}
    assert data["by_item"][0]["units"] == 2
    assert "buyer@example.com" not in str(data)


def test_the_period_is_respected_and_limited(boss, place, variant_with):
    order = place((variant_with(), 1))
    mark(order, payment_status="paid", paid_at=timezone.now() - dt.timedelta(days=60))

    assert boss.get(SALES).json()["totals"]["orders"] == 0
    wide = (timezone.localdate() - dt.timedelta(days=90)).isoformat()
    assert boss.get(SALES, {"start": wide}).json()["totals"]["orders"] == 1
    assert boss.get(SALES, {"start": "2000-01-01"}).status_code == 400
    assert boss.get(SALES, {"start": "not-a-date"}).status_code == 400


def rows(response):
    return list(csv.reader(io.StringIO(response.content.decode("utf-8-sig"))))


def test_exports_hold_no_customer_details_and_no_formulas(boss, place, variant_with):
    order = place((variant_with(name="=HYPERLINK(1)"), 1))
    mark(order, payment_status="paid", paid_at=timezone.now())

    orders = boss.get(f"{SALES}export/")
    items = boss.get(f"{SALES}export/", {"detail": "items"})
    stock = boss.get("/api/v1/admin/reports/stock/export/")

    assert orders["Cache-Control"] == "no-store"
    assert rows(orders)[1][1] == order.reference
    assert rows(items)[1][3] == "'=HYPERLINK(1)"
    assert rows(stock)[1][1] == "'=HYPERLINK(1)"
    for response in (orders, items, stock):
        assert b"buyer@example.com" not in response.content


def test_stock_report_counts_units_held_for_orders(boss, place, variant_with):
    place((variant_with(stock=3), 1))

    data = boss.get("/api/v1/admin/reports/stock/").json()

    assert data["totals"]["on_hand"] == 3
    assert data["totals"]["reserved"] == 1
    assert data["attention"][0]["available"] == 2


def xlsx(response):
    book = load_workbook(io.BytesIO(response.content))
    return {page.title: [[cell.value for cell in row] for row in page.rows] for page in book}


def sell(place, variant, quantity=1, ago=0):
    order = place((variant, quantity))
    mark(order, payment_status="paid", paid_at=timezone.now() - dt.timedelta(days=ago))
    return order


def test_every_day_is_listed_and_long_periods_are_grouped(boss, place, variant_with):
    sell(place, variant_with(stock=10, price="100.10"), 2)
    today = timezone.localdate()

    data = boss.get(SALES).json()
    assert data["bucket"] == "day"
    assert len(data["series"]) == 30
    assert data["series"][0]["revenue"] == "0.00"
    assert data["series"][-1] == {
        "day": today.isoformat(),
        "end": today.isoformat(),
        "orders": 1,
        "revenue": "225.20",
    }
    assert len(data["by_day"]) == 1

    for days, bucket in ((90, "week"), (300, "month")):
        start = today - dt.timedelta(days=days - 1)
        long = boss.get(SALES, {"start": start.isoformat()}).json()
        assert long["bucket"] == bucket
        assert long["series"][0]["day"] == start.isoformat()
        assert long["series"][-1]["end"] == today.isoformat()
        assert sum(row["orders"] for row in long["series"]) == 1


def test_the_change_compares_with_the_period_before(boss, place, variant_with):
    variant = variant_with(stock=10, price="100.00")
    sell(place, variant)
    assert boss.get(SALES).json()["previous"]["change"] is None  # Nothing to compare with.

    sell(place, variant, 2, ago=31)
    previous = boss.get(SALES).json()["previous"]
    assert previous["revenue"] == "225.00"
    assert previous["change"] == "-44.4"


def test_excel_matches_the_screen_and_never_holds_a_formula(boss, place, variant_with):
    variant = variant_with(stock=10, price="100.10")
    Product.objects.filter(variants=variant).update(name="=1+1 <Fold> & Co")
    order = sell(place, variant, 2)

    response = boss.get(SALES + "export/", {"file": "xlsx"})
    book = load_workbook(io.BytesIO(response.content))

    assert response["Content-Disposition"].endswith('.xlsx"')
    assert response["Cache-Control"] == "no-store"
    assert book.sheetnames == ["Summary", "By day", "Orders", "Items sold"]
    summary = dict(row for row in xlsx(response)["Summary"][1:])
    assert f"{summary['Paid revenue (GHS)']:.2f}" == boss.get(SALES).json()["totals"]["revenue"]
    name = book["Items sold"]["D2"]
    assert (name.value, name.data_type) == ("=1+1 <Fold> & Co", "s")
    assert book["Orders"]["B2"].value == order.reference
    assert len(xlsx(response)["By day"]) == 31
    assert "buyer@example.com" not in str(xlsx(response))


def test_pdfs_are_made_with_awkward_names_and_with_nothing_sold(boss, place, variant_with):
    assert boss.get(SALES + "export/", {"file": "pdf"}).content.startswith(b"%PDF")

    variant = variant_with(stock=10)
    Product.objects.filter(variants=variant).update(name="Fold <b & Co")
    sell(place, variant)
    for url in (SALES + "export/", STOCK + "export/"):
        response = boss.get(url, {"file": "pdf"})
        assert response.status_code == 200
        assert response["Content-Type"] == "application/pdf"
        assert response.content.startswith(b"%PDF")


def test_stock_can_be_downloaded_as_excel(boss, variant_with):
    variant = variant_with(stock=3)

    rows = xlsx(boss.get(STOCK + "export/", {"file": "xlsx"}))["Stock"]

    assert rows[0][0] == "Sku"
    assert rows[1][0] == variant.sku
    assert rows[1][-4:] == [3, 0, 3, "In stock"] or rows[1][-4:] == [3, 0, 3, "Low"]


@pytest.mark.parametrize("url", [SALES + "export/", STOCK + "export/"])
def test_downloads_need_permission_and_a_known_type(boss, url):
    assert boss.get(url, {"file": "exe"}).status_code == 400
    nobody = APIClient()
    for kind in ("csv", "xlsx", "pdf"):
        assert nobody.get(url, {"file": kind}).status_code in (401, 403)


def test_the_dashboard_covers_the_chosen_period(boss, place, variant_with):
    sell(place, variant_with(stock=10, price="100.00"), ago=10)

    week = boss.get("/api/v1/admin/dashboard/", {"days": 7}).json()
    month = boss.get("/api/v1/admin/dashboard/").json()

    assert week["sales"]["revenue"] == "0.00"
    assert month["sales"]["revenue"] == "125.00"
    assert len(month["sales"]["series"]) == 30
    assert month["sales"]["top_items"][0]["units"] == 1
    assert len(month["recent_orders"]) == 1
    assert boss.get("/api/v1/admin/dashboard/", {"days": 3}).status_code == 400
