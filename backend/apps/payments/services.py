"""Starting and verifying payments. No database lock is held while calling Paystack."""

import secrets
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.auditlog.services import record
from apps.core.errors import ApiProblem
from apps.orders import notifications
from apps.orders.models import Order
from apps.orders.services import ALPHABET, mark_paid
from apps.orders.tokens import order_link

from . import provider
from .models import Payment

Status = Payment.Status
# How long a payment that has not succeeded is still worth asking about.
RECONCILE_DAYS = 3


def start_payment(order):
    """The payment page for an unpaid order."""
    if not provider.configured():
        raise ApiProblem(409, "PAYMENTS_UNAVAILABLE", "Online payment is not available.")
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order.pk)
        if (
            order.status != Order.Status.PENDING_PAYMENT
            or order.reservation_expires_at <= timezone.now()
        ):
            raise ApiProblem(409, "ORDER_NOT_PAYABLE", "This order can no longer be paid.")
        # Send the customer back to an unfinished attempt instead of starting another.
        unfinished = order.payments.filter(status__in=[Status.PENDING, Status.ABANDONED])
        if payment := unfinished.exclude(authorization_url="").last():
            return payment.authorization_url
        suffix = "".join(secrets.choice(ALPHABET) for _ in range(6))
        payment = Payment.objects.create(
            order=order, reference=f"{order.reference}-{suffix}", amount=order.grand_total
        )
    try:
        url = provider.initialize(
            email=order.email,
            amount=payment.amount,
            reference=payment.reference,
            # No token here: Paystack must not receive it.
            callback_url=order_link(order).split("#")[0],
        )
    except provider.ProviderError as error:
        Payment.objects.filter(pk=payment.pk).update(status=Status.FAILED, note=str(error)[:200])
        raise ApiProblem(
            502, "PAYMENT_PROVIDER_ERROR", "Payment could not be started. Please try again."
        ) from None
    Payment.objects.filter(pk=payment.pk).update(authorization_url=url)
    return url


def verify_payment(reference):
    """Ask Paystack what happened and apply it once. The only way an order becomes paid.

    Used by the webhook, the customer's return and reconciliation alike.
    Returns None for a reference this store did not create.
    """
    payment = Payment.objects.filter(reference=reference).first()
    if payment is None or payment.status == Status.SUCCESS or not provider.configured():
        return payment
    return _apply(payment.pk, payment.order_id, provider.verify(reference))


def _mismatches(payment, order, data):
    checks = {
        "reference": data.get("reference") == payment.reference,
        "currency": data.get("currency") == "GHS",
        "amount": data.get("amount") == provider.to_minor(order.grand_total)
        and payment.amount == order.grand_total,
        "test or live mode": data.get("domain") == provider.mode(),
    }
    return [name for name, ok in checks.items() if not ok]


@transaction.atomic
def _apply(payment_id, order_id, data):
    order = Order.objects.select_for_update().get(pk=order_id)
    payment = Payment.objects.select_for_update().get(pk=payment_id)
    if payment.status == Status.SUCCESS:
        return payment
    status = data.get("status")
    if status != "success":
        # Not final: the same attempt can still succeed later.
        if payment.status != Status.MISMATCH:
            payment.status = {
                "failed": Status.FAILED,
                "reversed": Status.FAILED,
                "abandoned": Status.ABANDONED,
            }.get(status, Status.PENDING)
            payment.save(update_fields=["status"])
        return payment

    payment.verified_at = timezone.now()
    payment.channel = str(data.get("channel") or "")[:30]
    if wrong := _mismatches(payment, order, data):
        first_time = payment.status != Status.MISMATCH
        payment.status = Status.MISMATCH
        payment.issue = Payment.Issue.MISMATCH
        payment.note = f"Paystack reports a different {', '.join(wrong)}."[:200]
        payment.save()
        if first_time:
            record(None, "payment.mismatch", payment, {"wrong": wrong})
            transaction.on_commit(lambda: notifications.needs_attention(order, payment.note))
        return payment

    payment.status = Status.SUCCESS
    payment.issue = ""
    payment.note = ""
    if order.payment_status == Order.Payment.PAID:
        payment.issue = Payment.Issue.DUPLICATE
        payment.note = "The order was already paid. Refund this payment."
    else:
        order = mark_paid(order.pk, note=f"Paystack payment {payment.reference}.")
        if order.status == Order.Status.CANCELLED:
            payment.issue = Payment.Issue.UNFULFILLABLE
            payment.note = "Paid, but the order cannot be supplied. A refund is owed."
    payment.save()
    record(None, "payment.success", payment, {"amount": str(payment.amount)})
    if payment.issue:
        transaction.on_commit(lambda: notifications.needs_attention(order, payment.note))
    else:
        transaction.on_commit(lambda: notifications.payment_received(order))
    return payment


def reconcile():
    """Check every recent unfinished payment, including ones on cancelled orders.

    Returns (checked, newly received, unreachable).
    """
    since = timezone.now() - timedelta(days=RECONCILE_DAYS)
    references = list(
        Payment.objects.filter(created_at__gte=since)
        .exclude(status__in=[Status.SUCCESS, Status.MISMATCH])
        .exclude(authorization_url="")
        .values_list("reference", flat=True)
    )
    received = unreachable = 0
    for reference in references:
        try:
            received += verify_payment(reference).status == Status.SUCCESS
        except provider.ProviderError:
            unreachable += 1
    return len(references), received, unreachable
