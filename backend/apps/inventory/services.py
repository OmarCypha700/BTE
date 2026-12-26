"""Every stock change goes through here, under a row lock, and leaves a movement."""

from django.db import transaction

from apps.auditlog.services import record
from apps.core.errors import ApiProblem

from .models import InventoryItem, InventoryMovement


def lock_items(variant_ids):
    """Lock stock rows in one fixed order, so two orders cannot deadlock each other."""
    items = InventoryItem.objects.select_for_update().filter(variant_id__in=variant_ids)
    return {item.variant_id: item for item in items.order_by("variant_id")}


def move(item, kind, *, on_hand=0, reserved=0, actor=None, reason="", order_reference=""):
    """Change a locked item. The database rejects negative or over-reserved stock."""
    item.quantity_on_hand += on_hand
    item.quantity_reserved += reserved
    item.save()
    InventoryMovement.objects.create(
        item=item,
        kind=kind,
        on_hand_change=on_hand,
        reserved_change=reserved,
        on_hand_after=item.quantity_on_hand,
        reserved_after=item.quantity_reserved,
        actor=actor,
        reason=reason,
        order_reference=order_reference,
    )
    return item


@transaction.atomic
def open_stock(*, actor, variant, quantity, threshold):
    item = InventoryItem.objects.create(variant=variant, low_stock_threshold=threshold)
    if quantity:
        move(item, InventoryMovement.Kind.INITIAL, on_hand=quantity, actor=actor)
    return item


@transaction.atomic
def set_stock(*, actor, variant_id, quantity, threshold, reason, expected=None):
    """Staff recount. `expected` is the quantity the form showed, to catch stale edits."""
    item = InventoryItem.objects.select_for_update().get(variant_id=variant_id)
    before = {"quantity": item.quantity_on_hand, "threshold": item.low_stock_threshold}
    change = 0
    if quantity is not None:
        if expected is not None and expected != item.quantity_on_hand:
            raise ApiProblem(
                409,
                "STOCK_CHANGED",
                f"Stock is now {item.quantity_on_hand}. Check the figure and save again.",
                {"quantity_on_hand": item.quantity_on_hand},
            )
        if quantity < item.quantity_reserved:
            raise ApiProblem(
                400,
                "STOCK_RESERVED",
                f"{item.quantity_reserved} are held for unpaid orders. "
                "The quantity cannot be lower than that.",
            )
        change = quantity - item.quantity_on_hand
    if threshold is not None:
        item.low_stock_threshold = threshold
        item.save()
    if change:
        move(item, InventoryMovement.Kind.ADJUSTMENT, on_hand=change, actor=actor, reason=reason)
    after = {"quantity": item.quantity_on_hand, "threshold": item.low_stock_threshold}
    record(actor, "stock.adjust", item, {"before": before, "after": after, "reason": reason})
    return item
