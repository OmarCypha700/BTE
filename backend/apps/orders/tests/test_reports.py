import csv
import datetime as dt
import io

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.orders.models import Order

pytestmark = pytest.mark.django_db

SALES = "/api/v1/admin/reports/sales/"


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
