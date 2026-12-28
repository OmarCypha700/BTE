import pytest

from apps.inventory.models import InventoryItem
from apps.orders import services
from apps.orders.models import Order

ORDERS = "/api/v1/admin/orders/"


def move_to(client, order, status, note=""):
    return client.post(
        f"{ORDERS}{order.pk}/transition/", {"to": status, "note": note}, format="json"
    )


def test_fulfilment_follows_the_allowed_path(staff, place, variant_with):
    api = staff("Order manager")
    order = place((variant_with(), 1))

    assert move_to(api, order, "confirmed").status_code == 409
    assert move_to(api, order, "processing").status_code == 409
    services.mark_paid(order.pk)
    assert move_to(api, order, "ready_for_pickup").status_code == 409
    for status in ("processing", "dispatched", "delivered"):
        assert move_to(api, order, status).status_code == 200
    detail = api.get(f"{ORDERS}{order.pk}/").json()

    assert detail["allowed_statuses"] == []
    assert [e["to_status"] for e in detail["events"]][-1] == "delivered"
    assert move_to(api, order, "cancelled", "Too late").status_code == 409


def test_cancelling_a_paid_order_returns_stock_and_flags_a_refund(staff, place, variant_with):
    api, variant = staff("Order manager"), variant_with()
    order = place((variant, 2))
    services.mark_paid(order.pk)

    assert move_to(api, order, "cancelled").status_code == 400
    response = move_to(api, order, "cancelled", "Customer asked")

    assert response.json()["needs_refund"] is True
    assert InventoryItem.objects.get(variant=variant).quantity_on_hand == 5


@pytest.mark.parametrize("role", [None, "Catalogue manager"])
def test_other_roles_cannot_see_orders(staff, place, variant_with, role):
    order = place((variant_with(), 1))
    api = staff(role)

    assert api.get(ORDERS).status_code == 403
    assert api.get(f"{ORDERS}{order.pk}/").status_code == 403
    assert move_to(api, order, "cancelled", "nope").status_code == 403


def test_only_administrators_change_delivery_options(staff):
    body = {"name": "Courier 2", "kind": "delivery", "fee": "10.00"}
    url = "/api/v1/admin/delivery-methods/"

    assert staff("Order manager").post(url, body, format="json").status_code == 403
    created = staff("Store administrator").post(url, body, format="json")

    assert created.status_code == 201
    assert created.json()["is_active"] is False


def test_list_search_and_dashboard(staff, place, variant_with):
    api = staff("Order manager")
    order = place((variant_with(stock=1), 1))

    found = api.get(f"{ORDERS}?q=0240000001&status=pending_payment").json()
    counts = api.get("/api/v1/admin/dashboard/").json()

    assert [o["reference"] for o in found["results"]] == [order.reference]
    assert counts["orders"]["awaiting_payment"] == 1
    assert counts["stock"]["out_of_stock"] == 1


def test_to_prepare_lists_both_waiting_states(staff, place, variant_with):
    variant = variant_with(stock=10)
    orders = [place((variant, 1)) for _ in range(3)]
    for order, status in zip(orders, ["confirmed", "processing", "delivered"], strict=True):
        Order.objects.filter(pk=order.pk).update(status=status)

    found = staff("Order manager").get("/api/v1/admin/orders/", {"status": "to_prepare"}).json()

    assert {row["status"] for row in found["results"]} == {"confirmed", "processing"}
    assert found["count"] == 2
