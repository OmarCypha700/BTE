"""Quotes, checkout, stock holds and order transitions.

Lock order, everywhere: the order row first, then stock rows by variant.
"""

import hashlib
import json
import secrets
import uuid
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import connection, transaction
from django.utils import timezone

from apps.auditlog.services import record
from apps.catalog.models import Product, ProductVariant
from apps.core.errors import ApiProblem
from apps.inventory.models import InventoryItem, InventoryMovement
from apps.inventory.services import lock_items, move

from . import notifications
from .models import DeliveryMethod, Order, OrderEvent, OrderItem

MAX_LINES = 20
MAX_QUANTITY = 5
# Limits how much stock one phone number can hold without paying.
MAX_UNPAID_PER_PHONE = 3
# No 0/O or 1/I, so a reference can be read out over the phone.
ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

Status = Order.Status
Kind = InventoryMovement.Kind


def merge_lines(items):
    """One quantity per variant, in a stable order."""
    quantities = {}
    for item in items:
        key = item["variant_id"]
        quantities[key] = quantities.get(key, 0) + item["quantity"]
    if len(quantities) > MAX_LINES:
        raise ApiProblem(400, "CART_TOO_LARGE", f"An order can have up to {MAX_LINES} items.")
    return dict(sorted(quantities.items()))


def covers(method, region):
    return not method.regions or method.kind == "pickup" or region in method.regions


def build_quote(quantities, method=None, region="", stock=None):
    """Price the cart from the database. `stock` supplies locked rows during checkout."""
    variants = {
        variant.id: variant
        for variant in ProductVariant.objects.filter(
            id__in=quantities, is_active=True, product__in=Product.objects.visible()
        )
        .select_related("product__brand", "product__category", "inventory")
        .prefetch_related("product__images")
    }
    lines, subtotal = [], Decimal("0.00")
    # Sorted, so the same cart always has the same fingerprint.
    for variant_id, quantity in sorted(quantities.items()):
        variant = variants.get(variant_id)
        if variant is None:
            lines.append(
                {"variant_id": str(variant_id), "quantity": quantity, "problem": "unavailable"}
            )
            continue
        item = stock.get(variant_id) if stock is not None else getattr(variant, "inventory", None)
        available = item.available if item else 0
        problem = None
        if quantity > MAX_QUANTITY:
            problem = "over_limit"
        elif quantity > available:
            problem = "insufficient_stock"
        line_total = variant.price * quantity
        subtotal += line_total
        images = list(variant.product.images.all())
        image = next((i for i in images if i.is_primary), images[0] if images else None)
        line = {
            "variant_id": str(variant_id),
            "quantity": quantity,
            "problem": problem,
            "name": variant.product.name,
            "slug": variant.product.slug,
            "label": variant.label,
            "category": variant.product.category.slug,
            "sku": variant.sku,
            "is_sample": variant.product.is_demo,
            "image_url": image.thumbnail.url if image else "",
            "unit_price": str(variant.price),
            "line_total": str(line_total),
        }
        # Only reveal a count when the customer has asked for more than there is.
        if problem:
            line["available"] = max(min(available, MAX_QUANTITY), 0)
        lines.append(line)

    fee, total, delivery_problem = None, None, None
    if method is not None:
        if covers(method, region):
            fee = method.fee
            total = subtotal + fee
        else:
            delivery_problem = "region_not_covered"
    ready = bool(lines) and total is not None and not any(line["problem"] for line in lines)
    quote_id = ""
    if ready:
        # Changes when anything the customer agreed to changes.
        agreed = [[line["variant_id"], line["quantity"], line["unit_price"]] for line in lines] + [
            str(method.id),
            str(fee),
        ]
        quote_id = hashlib.sha256(json.dumps(agreed).encode()).hexdigest()
    return {
        "currency": "GHS",
        "lines": lines,
        "subtotal": str(subtotal),
        "delivery_fee": None if fee is None else str(fee),
        "grand_total": None if total is None else str(total),
        "delivery_problem": delivery_problem,
        "quote_id": quote_id,
    }


def add_event(order, from_status, actor=None, note=""):
    OrderEvent.objects.create(
        order=order,
        from_status=from_status,
        to_status=order.status,
        actor=actor,
        actor_email=getattr(actor, "email", ""),
        note=note,
    )


def _return_stock(order, actor, reason):
    """Give back whatever the order holds. Safe to call once per order."""
    if order.stock_state == Order.Stock.RELEASED:
        return
    lines = list(order.items.all())
    stock = lock_items([line.variant_id for line in lines])
    held = order.stock_state == Order.Stock.RESERVED
    for line in sorted(lines, key=lambda line: line.variant_id):
        move(
            stock[line.variant_id],
            Kind.RELEASE if held else Kind.CANCELLATION,
            on_hand=0 if held else line.quantity,
            reserved=-line.quantity if held else 0,
            actor=actor,
            reason=reason,
            order_reference=order.reference,
        )
    order.stock_state = Order.Stock.RELEASED


def _cancel(order, actor, reason):
    before = order.status
    _return_stock(order, actor, reason)
    order.status = Status.CANCELLED
    order.cancelled_at = timezone.now()
    order.cancel_reason = reason
    order.save()
    add_event(order, before, actor, reason)


@transaction.atomic
def _expire_one(order_id):
    order = Order.objects.select_for_update().get(pk=order_id)
    # Checked again under the lock: it may just have been paid or cancelled.
    if order.status != Status.PENDING_PAYMENT or order.reservation_expires_at > timezone.now():
        return False
    order.expired = True
    _cancel(order, None, "Payment was not received in time.")
    return True


def release_expired(variant_ids=None):
    """Cancel overdue unpaid orders, one transaction each. Returns how many."""
    due = Order.objects.filter(
        status=Status.PENDING_PAYMENT, reservation_expires_at__lte=timezone.now()
    )
    if variant_ids is not None:
        due = due.filter(items__variant_id__in=variant_ids)
    return sum(_expire_one(pk) for pk in set(due.values_list("pk", flat=True)))


def _hash(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True, default=str).encode()).hexdigest()


def _new_reference():
    return "ORD-" + "".join(secrets.choice(ALPHABET) for _ in range(10))


def place_order(data, key, customer=None):
    """Create one order and hold its stock. Returns (order, created)."""
    quantities = merge_lines(data["items"])
    request_hash = _hash({k: v for k, v in data.items() if k != "quote_id"})
    release_expired(list(quantities))
    with transaction.atomic():
        # A second request with the same key waits here, then finds the first order.
        # SQLite needs no lock here: its transactions already run one writer at a time.
        if connection.vendor == "postgresql":
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", [str(key)])
        if existing := Order.objects.filter(idempotency_key=key).first():
            if existing.request_hash != request_hash:
                raise ApiProblem(
                    409, "KEY_REUSED", "This request was already used for a different order."
                )
            return existing, False
        return _create(data, key, quantities, request_hash, customer), True


def _create(data, key, quantities, request_hash, customer):
    method = DeliveryMethod.objects.filter(pk=data["delivery_method_id"], is_active=True).first()
    if method is None:
        raise ApiProblem(409, "DELIVERY_UNAVAILABLE", "That delivery option is not available.")
    address = data.get("address") if method.kind == "delivery" else None
    if method.kind == "delivery" and not address:
        raise ApiProblem(
            400,
            "VALIDATION_ERROR",
            "A delivery address is required.",
            {"address": "Required for delivery."},
        )
    stock = lock_items(list(quantities))
    quote = build_quote(quantities, method, (address or {}).get("region", ""), stock)
    if quote["delivery_problem"]:
        raise ApiProblem(409, "DELIVERY_UNAVAILABLE", "That option does not cover your region.")
    if any(line["problem"] for line in quote["lines"]):
        raise ApiProblem(
            409,
            "INSUFFICIENT_STOCK",
            "Some items are no longer available in the quantity you asked for.",
            {"quote": quote},
        )
    if quote["quote_id"] != data["quote_id"]:
        raise ApiProblem(
            409,
            "PRICE_CHANGED",
            "Prices or fees have changed. Check the new total and try again.",
            {"quote": quote},
        )
    unpaid = Order.objects.filter(phone=data["phone"], status=Status.PENDING_PAYMENT).count()
    if unpaid >= MAX_UNPAID_PER_PHONE:
        raise ApiProblem(
            409,
            "TOO_MANY_UNPAID",
            "This phone number already has several unpaid orders. Try again later.",
        )

    order = Order.objects.create(
        reference=_new_reference(),
        customer_name=data["full_name"],
        email=data["email"],
        phone=data["phone"],
        address=address,
        notes=data.get("notes", ""),
        delivery_method=method,
        delivery_name=method.name,
        delivery_kind=method.kind,
        subtotal=Decimal(quote["subtotal"]),
        delivery_fee=Decimal(quote["delivery_fee"]),
        grand_total=Decimal(quote["grand_total"]),
        customer=customer,
        idempotency_key=key,
        request_hash=request_hash,
        reservation_expires_at=timezone.now() + timedelta(minutes=settings.ORDER_HOLD_MINUTES),
    )
    variants = ProductVariant.objects.select_related("product__brand").in_bulk(list(quantities))
    for line in quote["lines"]:
        variant = variants[uuid.UUID(line["variant_id"])]
        OrderItem.objects.create(
            order=order,
            variant=variant,
            product_name=line["name"],
            brand_name=variant.product.brand.name,
            sku=line["sku"],
            variant_label=line["label"],
            condition=variant.condition,
            image_url=line["image_url"],
            specifications=variant.product.specifications,
            warranty_info=variant.product.warranty_info,
            is_demo=line["is_sample"],
            unit_price=Decimal(line["unit_price"]),
            quantity=line["quantity"],
            line_total=Decimal(line["line_total"]),
        )
        move(
            stock[variant.id],
            Kind.RESERVATION,
            reserved=line["quantity"],
            order_reference=order.reference,
        )
    add_event(order, "", note="Order placed.")
    return order


def _take_stock(order, actor):
    """Turn a paid order's units into a sale. False if an expired order can no longer be met."""
    held = order.stock_state == Order.Stock.RESERVED
    lines = sorted(order.items.all(), key=lambda line: line.variant_id)
    stock = lock_items([line.variant_id for line in lines])
    if not held and any(stock[line.variant_id].available < line.quantity for line in lines):
        return False
    for line in lines:
        move(
            stock[line.variant_id],
            Kind.SALE,
            on_hand=-line.quantity,
            reserved=-line.quantity if held else 0,
            actor=actor,
            order_reference=order.reference,
        )
    order.stock_state = Order.Stock.COMMITTED
    return True


@transaction.atomic
def mark_paid(order_id, *, actor=None, note="Payment confirmed."):
    """For money that has been verified as received. Always records it.

    The order is confirmed when its stock can be supplied. Otherwise it stays
    cancelled and paid, which staff see as a refund owed.
    """
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.payment_status == Order.Payment.PAID:
        return order
    before = order.status
    order.payment_status = Order.Payment.PAID
    order.paid_at = timezone.now()
    payable = order.status == Status.PENDING_PAYMENT or order.expired
    if payable and _take_stock(order, actor):
        order.status = Status.CONFIRMED
        order.expired = False
        order.cancelled_at = None
        order.cancel_reason = ""
    else:
        note = "Paid after the order was cancelled. A refund is owed."
    order.save()
    add_event(order, before, actor, note)
    return order


def next_statuses(order):
    """Where staff may move an order. Payment, not staff, confirms it."""
    hand_over = Status.DISPATCHED if order.delivery_kind == "delivery" else Status.READY_FOR_PICKUP
    return {
        Status.PENDING_PAYMENT: [Status.CANCELLED],
        Status.CONFIRMED: [Status.PROCESSING, Status.CANCELLED],
        Status.PROCESSING: [hand_over, Status.CANCELLED],
        Status.DISPATCHED: [Status.DELIVERED],
        Status.READY_FOR_PICKUP: [Status.DELIVERED, Status.CANCELLED],
    }.get(order.status, [])


def permission_for(to_status):
    return "orders.cancel_order" if to_status == Status.CANCELLED else "orders.process_order"


@transaction.atomic
def transition(order_id, to_status, *, actor, note=""):
    order = Order.objects.select_for_update().get(pk=order_id)
    if not actor.has_perm(permission_for(to_status)):
        raise ApiProblem(403, "PERMISSION_DENIED", "Your role does not allow this change.")
    if to_status not in next_statuses(order):
        raise ApiProblem(409, "INVALID_TRANSITION", "The order cannot move to that status.")
    before = order.status
    if to_status == Status.CANCELLED:
        if len(note.strip()) < 3:
            raise ApiProblem(
                400, "VALIDATION_ERROR", "Give a reason for cancelling.", {"note": "Required."}
            )
        _cancel(order, actor, note.strip())
    else:
        order.status = to_status
        order.save()
        add_event(order, before, actor, note.strip())
    transaction.on_commit(lambda: notifications.status_changed(order))
    record(actor, "order.transition", order, {"from": before, "to": to_status, "note": note})
    return order


def stock_counts():
    items = InventoryItem.objects.filter(variant__is_active=True).select_related("variant")
    statuses = [item.status for item in items]
    return {
        "low_stock": statuses.count("low_stock"),
        "out_of_stock": statuses.count("out_of_stock"),
    }
