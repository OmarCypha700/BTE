"""Real threads and real connections against PostgreSQL."""

import threading
import uuid
from datetime import timedelta

import pytest
from django.db import connection
from django.utils import timezone

from apps.core.errors import ApiProblem
from apps.inventory.models import InventoryItem
from apps.orders import services
from apps.orders.models import Order

pytestmark = pytest.mark.django_db(transaction=True)


def together(*calls):
    """Start every call at the same moment; return each result or ApiProblem."""
    gate, results = threading.Barrier(len(calls)), [None] * len(calls)

    def run(position, call):
        try:
            gate.wait(timeout=10)
            results[position] = call()
        except Exception as error:
            results[position] = error
        finally:
            connection.close()

    threads = [threading.Thread(target=run, args=pair) for pair in enumerate(calls)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
        assert not thread.is_alive(), "A checkout is stuck."
    unexpected = [r for r in results if isinstance(r, Exception) and not isinstance(r, ApiProblem)]
    assert not unexpected, unexpected
    return results


def test_two_buyers_cannot_both_get_the_last_unit(checkout, variant_with):
    variant = variant_with(stock=1)
    buyers = [checkout((variant, 1), phone=f"+23324000000{n}") for n in range(6)]

    results = together(*(lambda d=d: services.place_order(d, uuid.uuid4()) for d in buyers))

    assert sum(not isinstance(r, ApiProblem) for r in results) == 1
    item = InventoryItem.objects.get(variant=variant)
    assert (item.quantity_on_hand, item.quantity_reserved) == (1, 1)
    assert Order.objects.count() == 1


def test_a_double_submit_creates_one_order(checkout, variant_with):
    data, key = checkout((variant_with(stock=1), 1)), uuid.uuid4()

    results = together(*(lambda: services.place_order(data, key) for _ in range(4)))

    assert len({order.pk for order, _ in results}) == 1
    assert [created for _, created in results].count(True) == 1


def test_opposite_carts_do_not_deadlock(checkout, variant_with):
    first, second = variant_with(name="First"), variant_with(name="Second")
    calls = []
    for n in range(6):
        lines = [(first, 1), (second, 1)] if n % 2 else [(second, 1), (first, 1)]
        data = checkout(*lines, phone=f"+23324000000{n}")
        calls.append(lambda d=data: services.place_order(d, uuid.uuid4()))

    together(*calls)

    assert InventoryItem.objects.get(variant=first).quantity_reserved == 5


def test_payment_racing_expiry_applies_exactly_one(place, variant_with):
    variant = variant_with(stock=1)
    order = place((variant, 1))
    Order.objects.filter(pk=order.pk).update(
        reservation_expires_at=timezone.now() - timedelta(seconds=1)
    )

    together(lambda: services.mark_paid(order.pk), services.release_expired)

    order.refresh_from_db()
    item = InventoryItem.objects.get(variant=variant)
    # Whichever ran first, the money is received and the one unit is sold once.
    assert (order.status, order.payment_status) == ("confirmed", "paid")
    assert (item.quantity_on_hand, item.quantity_reserved) == (0, 0)
