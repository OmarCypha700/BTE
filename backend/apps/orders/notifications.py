"""Plain-text order emails. A mail problem must never undo or block an order."""

import logging

from django.core.mail import send_mail

from apps.content.models import StoreSetting

from .tokens import order_link

log = logging.getLogger(__name__)


def _send(to, subject, body):
    if not to:
        return
    try:
        send_mail(subject, body, None, [to])
    except Exception:
        log.exception("Could not send an order email: %s", subject)


def _customer(order, subject, message):
    store = StoreSetting.load().store_name or "the store"
    _send(
        order.email,
        f"{subject}: order {order.reference}",
        f"Hello {order.customer_name},\n\n{message}\n\n"
        f"Total: GHS {order.grand_total}\n"
        f"See your order (keep this link private):\n{order_link(order)}\n\n{store}\n",
    )


def order_placed(order):
    _customer(
        order,
        "Order received",
        "We have your order. It is not paid yet, and the items are held for a short time.",
    )


def payment_received(order):
    _customer(order, "Payment received", "Your payment has been received.")
    _send(
        StoreSetting.load().email,
        f"Paid order {order.reference}",
        f"Order {order.reference} is paid and ready to prepare.\n",
    )


def status_changed(order):
    messages = {
        "ready_for_pickup": "Your order is ready for collection.",
        "dispatched": "Your order has been dispatched.",
        "cancelled": "Your order has been cancelled.",
    }
    if message := messages.get(order.status):
        _customer(order, "Order update", message)


def needs_attention(order, problem):
    _send(
        StoreSetting.load().email,
        f"Check payment for order {order.reference}",
        f"{problem}\nOpen the order in the staff area.\n",
    )
