import pytest

from apps.inventory.models import InventoryItem
from apps.orders.tests.test_concurrency import together
from apps.payments import services
from apps.payments.models import Payment

from .conftest import deliver

pytestmark = pytest.mark.django_db(transaction=True)


def test_webhook_return_and_reconciliation_at_once_apply_one_payment(
    paystack, order_for, variant_with
):
    variant = variant_with()
    order = order_for(variant, 2)
    services.start_payment(order)
    payment = Payment.objects.get()
    paystack.succeed(payment)

    together(
        lambda: deliver(payment.reference),
        lambda: services.verify_payment(payment.reference),
        lambda: services.reconcile(),
        lambda: services.verify_payment(payment.reference),
    )

    order.refresh_from_db()
    item = InventoryItem.objects.get(variant=variant)
    assert (order.status, order.payment_status) == ("confirmed", "paid")
    assert (item.quantity_on_hand, item.quantity_reserved) == (3, 0)
    assert order.events.filter(to_status="confirmed").count() == 1
    assert Payment.objects.filter(issue="").count() == 1
