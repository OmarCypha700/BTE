import hashlib
import hmac
import json
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.core.errors import ApiProblem
from apps.inventory.models import InventoryItem
from apps.orders.models import Order
from apps.orders.services import release_expired
from apps.orders.tokens import access_token
from apps.payments import provider, services
from apps.payments.models import Payment, PaymentEvent

from .conftest import WEBHOOK, deliver, expire

pytestmark = pytest.mark.django_db


def stock(variant):
    item = InventoryItem.objects.get(variant=variant)
    return item.quantity_on_hand, item.quantity_reserved


def start(order):
    # By its link: two attempts can share a timestamp.
    return Payment.objects.get(authorization_url=services.start_payment(order))


def guest(order, path):
    return APIClient().post(
        f"/api/v1/orders/{order.reference}/{path}/",
        {},
        format="json",
        headers={"X-Order-Token": access_token(order)},
    )


def state(order):
    order.refresh_from_db()
    return order.status, order.payment_status


def test_starting_sends_the_server_total_and_no_token(paystack, order_for, variant_with):
    order = order_for(variant_with(price="1200.50"))

    first, again = guest(order, "pay"), guest(order, "pay")

    assert first.json()["authorization_url"] == again.json()["authorization_url"]
    [sent] = paystack.started
    assert sent["amount"] == Decimal("1225.50")
    assert provider.to_minor(sent["amount"]) == 122550
    assert sent["callback_url"] == f"http://localhost:3000/order/{order.reference}"
    assert state(order) == ("pending_payment", "pending")


def test_paying_needs_the_order_token(paystack, order_for, variant_with):
    order = order_for(variant_with())

    response = APIClient().post(f"/api/v1/orders/{order.reference}/pay/", {}, format="json")

    assert response.status_code == 404
    assert not paystack.started


def test_coming_back_from_paystack_is_not_proof(paystack, order_for, variant_with):
    order = order_for(variant_with())
    start(order)

    response = guest(order, "check-payment")

    assert response.json()["order"]["payment_status"] == "pending"
    assert state(order) == ("pending_payment", "pending")


def test_a_verified_payment_confirms_the_order_once(
    paystack, order_for, variant_with, mailoutbox, django_capture_on_commit_callbacks
):
    variant = variant_with()
    order = order_for(variant, 2)
    payment = start(order)
    paystack.succeed(payment)

    with django_capture_on_commit_callbacks(execute=True):
        codes = [deliver(payment.reference).status_code for _ in range(3)]
        guest(order, "check-payment")
        services.verify_payment(payment.reference)

    assert codes == [200, 200, 200]
    assert state(order) == ("confirmed", "paid")
    assert stock(variant) == (3, 0)
    assert PaymentEvent.objects.count() == 1
    assert len(paystack.verified) == 1
    assert [m.to for m in mailoutbox] == [["buyer@example.com"]]
    assert "#t=" in mailoutbox[0].body


def test_a_bad_signature_is_refused(paystack, order_for, variant_with):
    order = order_for(variant_with())
    payment = start(order)
    paystack.succeed(payment)

    assert deliver(payment.reference, secret="sk_test_someone_else").status_code == 401
    assert not paystack.verified
    assert state(order) == ("pending_payment", "pending")


def test_the_newer_signature_header_needs_its_own_secret(
    paystack, order_for, variant_with, settings
):
    order = order_for(variant_with())
    payment = start(order)
    paystack.succeed(payment)
    body = json.dumps({"event": "charge.success", "data": {"reference": payment.reference}})
    digest = hmac.new(b"whsec_dummy", f"1700000000.{body}".encode(), hashlib.sha512).hexdigest()

    def send():
        return APIClient().post(
            WEBHOOK,
            body,
            content_type="application/json",
            headers={"Paystack-Signature": f"t=1700000000,v1=whk_x:{digest}"},
        )

    assert send().status_code == 401
    settings.PAYSTACK_WEBHOOK_SECRET = "whsec_dummy"
    assert send().status_code == 200
    assert state(order) == ("confirmed", "paid")


def test_a_signed_webhook_alone_does_not_mark_anything_paid(paystack, order_for, variant_with):
    order = order_for(variant_with())
    payment = start(order)  # Paystack still says it is not complete.

    assert deliver(payment.reference).status_code == 200
    assert state(order) == ("pending_payment", "pending")


@pytest.mark.parametrize(
    "change",
    [{"amount": 100}, {"currency": "NGN"}, {"reference": "other"}, {"domain": "live"}],
)
def test_details_that_do_not_match_are_held_for_staff(paystack, order_for, variant_with, change):
    variant = variant_with()
    order = order_for(variant)
    payment = start(order)
    paystack.succeed(payment, **change)

    services.verify_payment(payment.reference)

    payment.refresh_from_db()
    assert (payment.status, payment.issue) == ("mismatch", "mismatch")
    assert state(order) == ("pending_payment", "pending")
    assert stock(variant) == (5, 1)


def test_an_abandoned_attempt_can_still_succeed_later(paystack, order_for, variant_with):
    order = order_for(variant_with())
    payment = start(order)
    services.verify_payment(payment.reference)
    paystack.succeed(payment)

    assert services.reconcile() == (1, 1, 0)
    assert state(order) == ("confirmed", "paid")


def test_a_declined_payment_leaves_the_order_open_for_another_try(
    paystack, order_for, variant_with
):
    order = order_for(variant_with())
    first = start(order)
    paystack.results[first.reference] = {"status": "failed", "reference": first.reference}

    services.verify_payment(first.reference)
    second = start(order)

    first.refresh_from_db()
    assert first.status == "failed"
    assert second.reference != first.reference
    assert state(order) == ("pending_payment", "pending")


def test_late_payment_is_honoured_when_stock_remains(paystack, order_for, variant_with):
    variant = variant_with()
    order = order_for(variant)
    payment = start(order)
    expire(order)
    release_expired()
    paystack.succeed(payment)

    services.verify_payment(payment.reference)

    assert state(order) == ("confirmed", "paid")
    assert stock(variant) == (4, 0)


def test_late_payment_without_stock_is_flagged_for_refund(paystack, order_for, variant_with):
    variant = variant_with(stock=1)
    late = order_for(variant)
    payment = start(late)
    expire(late)
    release_expired()
    order_for(variant, phone="+233240000002")
    paystack.succeed(payment)

    services.verify_payment(payment.reference)

    payment.refresh_from_db()
    assert payment.issue == "unfulfillable"
    assert state(late) == ("cancelled", "paid")
    assert stock(variant) == (1, 1)


def test_paying_twice_is_flagged(paystack, order_for, variant_with):
    variant = variant_with()
    order = order_for(variant)
    first = start(order)
    Payment.objects.filter(pk=first.pk).update(status="failed")
    second = start(order)
    paystack.succeed(first)
    paystack.succeed(second)

    services.verify_payment(first.reference)
    services.verify_payment(second.reference)

    assert sorted(p.issue for p in order.payments.all()) == ["", "duplicate"]
    assert stock(variant) == (4, 0)


def test_provider_outages_change_nothing_and_can_be_retried(paystack, order_for, variant_with):
    order = order_for(variant_with())
    paystack.down = True
    assert guest(order, "pay").status_code == 502
    paystack.down = False
    payment = start(order)
    paystack.succeed(payment)
    paystack.down = True

    assert deliver(payment.reference).status_code == 503
    assert guest(order, "check-payment").json()["checked"] is False
    paystack.down = False
    assert deliver(payment.reference).status_code == 200
    assert state(order) == ("confirmed", "paid")


def test_an_expired_or_unknown_order_cannot_be_started(paystack, order_for, variant_with):
    order = order_for(variant_with())
    expire(order)

    with pytest.raises(ApiProblem) as refused:
        services.start_payment(order)

    assert refused.value.code == "ORDER_NOT_PAYABLE"
    assert deliver("ORD-NOT-OURS").status_code == 200
    assert not paystack.verified


@pytest.mark.parametrize("key", ["", "sk_live_not_approved_key", "pk_test_wrong_kind"])
def test_payments_stay_off_without_an_allowed_key(paystack, order_for, variant_with, settings, key):
    order = order_for(variant_with())
    settings.PAYSTACK_SECRET_KEY = key

    assert not provider.configured()
    assert guest(order, "pay").json()["error"]["code"] == "PAYMENTS_UNAVAILABLE"
    assert APIClient().get("/api/v1/delivery/options/").json()["online_payment"] is False


def test_revenue_counts_verified_money_and_is_for_administrators(
    staff, paystack, order_for, variant_with
):
    order = order_for(variant_with())
    paid = start(order)
    paystack.succeed(paid)
    services.verify_payment(paid.reference)
    order_for(variant_with(name="Other"), phone="+233240000002")
    url = "/api/v1/admin/dashboard/"

    assert staff("Store administrator").get(url).json()["paid_revenue"] == "1025.00"
    assert "paid_revenue" not in staff("Order manager").get(url).json()
    assert Order.objects.count() == 2


def test_staff_can_list_every_order_that_needs_attention(staff, paystack, order_for, variant_with):
    variant = variant_with(stock=20)
    mismatched = order_for(variant, phone="+233240000001")
    paystack.succeed(start(mismatched), amount=100)
    twice = order_for(variant, phone="+233240000002")
    first = start(twice)
    Payment.objects.filter(pk=first.pk).update(status="failed")
    second = start(twice)
    cancelled = order_for(variant, phone="+233240000003")
    paid = start(cancelled)
    fine = order_for(variant, phone="+233240000004")
    start(fine)
    for payment in (first, second, paid):
        paystack.succeed(payment)
    services.reconcile()
    services.verify_payment(first.reference)
    client = staff("Store administrator")
    client.post(
        f"/api/v1/admin/orders/{cancelled.pk}/transition/",
        {"to": "cancelled", "note": "Customer asked"},
        format="json",
    )

    listed = client.get("/api/v1/admin/orders/?attention=1").json()

    assert {row["reference"] for row in listed["results"]} == {
        mismatched.reference,
        twice.reference,
        cancelled.reference,
    }
    assert client.get("/api/v1/admin/dashboard/").json()["payments_to_check"] == 3
