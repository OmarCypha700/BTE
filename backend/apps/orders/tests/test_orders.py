import uuid
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.core.errors import ApiProblem
from apps.inventory.models import InventoryItem, InventoryMovement
from apps.inventory.services import set_stock
from apps.orders import services
from apps.orders.models import DeliveryMethod, Order

CHECKOUT = "/api/v1/checkout/"
QUOTE = "/api/v1/checkout/quote/"


def stock(variant):
    item = InventoryItem.objects.get(variant=variant)
    return item.quantity_on_hand, item.quantity_reserved


def overdue(order):
    Order.objects.filter(pk=order.pk).update(
        reservation_expires_at=timezone.now() - timedelta(seconds=1)
    )


def post(client, data, key=None):
    return client.post(
        CHECKOUT, data, format="json", headers={"Idempotency-Key": str(key or uuid.uuid4())}
    )


def as_json(data):
    return {
        **data,
        "delivery_method_id": str(data["delivery_method_id"]),
        "items": [{**i, "variant_id": str(i["variant_id"])} for i in data["items"]],
    }


def test_totals_come_from_the_database_and_stock_is_held(checkout, variant_with):
    variant = variant_with(price="1200.50")
    data = as_json(checkout((variant, 2)))
    # Values a tampered browser might add are ignored.
    data.update(grand_total="1.00", delivery_fee="0.00")
    data["items"][0]["unit_price"] = "1.00"

    response = post(APIClient(), data)

    assert response.status_code == 201
    order = response.json()["order"]
    assert (order["subtotal"], order["delivery_fee"], order["grand_total"]) == (
        "2401.00",
        "25.00",
        "2426.00",
    )
    assert (order["status"], order["payment_status"]) == ("pending_payment", "pending")
    assert order["reference"].startswith("ORD-")
    assert stock(variant) == (5, 2)
    assert InventoryMovement.objects.filter(kind="reservation", reserved_change=2).exists()


def test_repeating_a_request_returns_the_same_order(checkout, variant_with):
    variant = variant_with(stock=1)
    data, key, client = as_json(checkout((variant, 1))), uuid.uuid4(), APIClient()

    first, second = post(client, data, key), post(client, data, key)
    different = post(client, {**data, "full_name": "Someone Else"}, key)

    assert (first.status_code, second.status_code) == (201, 200)
    assert first.json()["order"]["reference"] == second.json()["order"]["reference"]
    assert different.json()["error"]["code"] == "KEY_REUSED"
    assert Order.objects.count() == 1
    assert stock(variant) == (1, 1)


def test_insufficient_stock_leaves_nothing_behind(checkout, variant_with):
    plenty, scarce = variant_with(name="Plenty"), variant_with(stock=1, name="Scarce")
    data = as_json(checkout((plenty, 1), (scarce, 1)))
    data["items"][1]["quantity"] = 3

    response = post(APIClient(), data)

    assert response.status_code == 409
    error = response.json()["error"]
    assert error["code"] == "INSUFFICIENT_STOCK"
    assert [line["problem"] for line in error["details"]["quote"]["lines"]].count(None) == 1
    assert not Order.objects.exists()
    assert stock(plenty) == (5, 0)


def test_a_price_change_after_the_quote_is_refused(checkout, variant_with):
    variant = variant_with()
    data = as_json(checkout((variant, 1)))
    type(variant).objects.filter(pk=variant.pk).update(price=Decimal("1100.00"))

    response = post(APIClient(), data)

    assert response.json()["error"]["code"] == "PRICE_CHANGED"
    assert response.json()["error"]["details"]["quote"]["grand_total"] == "1125.00"
    assert not Order.objects.exists()


@pytest.mark.parametrize(
    "change,field",
    [
        ({"phone": "12345"}, "phone"),
        ({"email": ""}, "email"),
        ({"address": None}, "address"),
        ({"items": []}, "items"),
    ],
)
def test_bad_checkout_input_is_rejected(checkout, variant_with, change, field):
    data = {**as_json(checkout((variant_with(), 1))), **change}

    response = post(APIClient(), data)

    assert response.status_code == 400
    assert field in response.json()["error"]["details"]


def test_hidden_products_and_unknown_regions_cannot_be_ordered(checkout, variant_with, method):
    variant = variant_with()
    data = as_json(checkout((variant, 1)))
    method.regions = ["Ashanti"]
    method.save()
    assert post(APIClient(), data).json()["error"]["code"] == "DELIVERY_UNAVAILABLE"

    type(variant.product).objects.filter(pk=variant.product_id).update(is_published=False)
    quote = APIClient().post(QUOTE, {"items": data["items"]}, format="json").json()
    assert quote["lines"] == [
        {"variant_id": str(variant.id), "quantity": 1, "problem": "unavailable"}
    ]


def test_order_lines_keep_what_was_bought(place, variant_with):
    variant = variant_with()
    order = place((variant, 1))
    product = variant.product
    product.name = "Renamed"
    product.save()

    line = order.items.get()
    assert (line.product_name, line.unit_price) == ("Test phone", Decimal("1000.00"))
    with pytest.raises(ValueError):
        line.save()


def test_one_phone_number_cannot_hoard_stock(place, variant_with):
    variant = variant_with(stock=10)
    for _ in range(services.MAX_UNPAID_PER_PHONE):
        place((variant, 1))

    with pytest.raises(ApiProblem) as refused:
        place((variant, 1))

    assert refused.value.code == "TOO_MANY_UNPAID"


def test_expired_holds_are_released_once(place, variant_with):
    variant = variant_with(stock=1)
    order = place((variant, 1))
    overdue(order)

    assert services.release_expired() == 1
    assert services.release_expired() == 0
    order.refresh_from_db()
    assert (order.status, stock(variant)) == ("cancelled", (1, 0))


def test_a_quote_frees_stock_from_an_expired_hold(place, variant_with):
    variant = variant_with(stock=1)
    overdue(place((variant, 1)))

    response = APIClient().post(
        QUOTE, {"items": [{"variant_id": str(variant.id), "quantity": 1}]}, format="json"
    )

    assert response.json()["lines"][0]["problem"] is None


def test_payment_takes_the_held_units_exactly_once(place, variant_with):
    variant = variant_with()
    order = place((variant, 2))

    services.mark_paid(order.pk)
    paid = services.mark_paid(order.pk)

    assert (paid.status, paid.payment_status) == ("confirmed", "paid")
    assert stock(variant) == (3, 0)


def test_money_for_a_staff_cancelled_order_is_recorded_as_owed(place, variant_with):
    variant = variant_with()
    order = place((variant, 1))
    Order.objects.filter(pk=order.pk).update(status="cancelled", stock_state="released")

    paid = services.mark_paid(order.pk)

    assert (paid.status, paid.payment_status) == ("cancelled", "paid")


def test_staff_cannot_lower_stock_below_what_is_held(place, variant_with):
    variant = variant_with()
    place((variant, 2))
    change = dict(actor=None, variant_id=variant.id, threshold=None, reason="Count")

    with pytest.raises(ApiProblem) as below:
        set_stock(quantity=1, **change)
    with pytest.raises(ApiProblem) as stale:
        set_stock(quantity=9, expected=4, **change)

    assert (below.value.code, stale.value.code) == ("STOCK_RESERVED", "STOCK_CHANGED")
    assert stock(variant) == (5, 2)


def test_held_stock_is_not_advertised(place, variant_with):
    variant = variant_with(stock=1)
    place((variant, 1))
    client = APIClient()

    product = client.get(f"/api/v1/catalog/products/{variant.product.slug}/").json()
    listed = client.get("/api/v1/catalog/products/?in_stock=1").json()

    assert product["variants"][0]["availability"] == "out_of_stock"
    assert listed["count"] == 0


def test_a_guest_needs_the_token_to_see_an_order(checkout, variant_with):
    client = APIClient()
    made = post(client, as_json(checkout((variant_with(), 1)))).json()
    url = f"/api/v1/orders/{made['order']['reference']}/"

    assert client.get(url).status_code == 404
    assert client.get(url, headers={"X-Order-Token": "forged"}).status_code == 404
    seen = client.get(url, headers={"X-Order-Token": made["access_token"]})
    assert seen.status_code == 200
    assert seen.headers["Cache-Control"] == "no-store"


def test_checkout_is_rate_limited(checkout, variant_with):
    client, data = APIClient(), as_json(checkout((variant_with(), 1)))
    key = uuid.uuid4()

    codes = [post(client, data, key).status_code for _ in range(11)]

    assert codes[-1] == 429


def test_delivery_options_show_only_active_methods(method):
    DeliveryMethod.objects.create(name="Hidden", kind="pickup", fee="0.00")

    body = APIClient().get("/api/v1/delivery/options/").json()

    assert [m["name"] for m in body["methods"]] == ["Courier"]
    assert len(body["regions"]) == 16


def test_retired_variants_cannot_be_ordered_and_past_orders_keep_them(place, variant_with):
    variant = variant_with()
    order = place((variant, 1))
    product = variant.product
    type(variant).objects.filter(pk=variant.pk).update(is_active=False)
    items = [{"variant_id": str(variant.id), "quantity": 1}]

    quote = APIClient().post(QUOTE, {"items": items}, format="json").json()
    assert quote["lines"][0]["problem"] == "unavailable"

    type(product).objects.filter(pk=product.pk).update(is_archived=True, is_published=False)
    line = order.items.get()
    assert (line.variant_id, line.product_name) == (variant.id, "Test phone")


def test_a_quote_line_names_its_category(variant_with):
    variant = variant_with(stock=1)

    response = APIClient().post(
        QUOTE, {"items": [{"variant_id": str(variant.id), "quantity": 1}]}, format="json"
    )

    assert response.json()["lines"][0]["category"] == variant.product.category.slug
