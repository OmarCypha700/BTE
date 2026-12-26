import uuid

from django.conf import settings
from django.db import models


class InventoryItem(models.Model):
    """Stock for one variant. Reserved units are held for unpaid orders."""

    variant = models.OneToOneField(
        "catalog.ProductVariant", on_delete=models.PROTECT, related_name="inventory"
    )
    quantity_on_hand = models.PositiveIntegerField(default=0)
    quantity_reserved = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=2)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity_on_hand__gte=0), name="inventory_stock_not_negative"
            ),
            models.CheckConstraint(
                condition=models.Q(quantity_reserved__lte=models.F("quantity_on_hand")),
                name="inventory_reserved_within_stock",
            ),
        ]

    def __str__(self):
        return f"{self.variant} ({self.quantity_on_hand})"

    @property
    def available(self):
        return self.quantity_on_hand - self.quantity_reserved

    @property
    def status(self):
        if self.available <= 0:
            return "out_of_stock"
        if self.available <= self.low_stock_threshold:
            return "low_stock"
        return "in_stock"


class InventoryMovement(models.Model):
    """One change to stock. Written once, never edited."""

    class Kind(models.TextChoices):
        INITIAL = "initial_stock", "Opening stock"
        ADJUSTMENT = "adjustment", "Adjustment"
        RESERVATION = "reservation", "Reservation"
        RELEASE = "reservation_release", "Reservation released"
        SALE = "sale", "Sale"
        CANCELLATION = "cancellation", "Cancellation return"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    item = models.ForeignKey(InventoryItem, on_delete=models.PROTECT, related_name="movements")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    on_hand_change = models.IntegerField(default=0)
    reserved_change = models.IntegerField(default=0)
    on_hand_after = models.PositiveIntegerField()
    reserved_after = models.PositiveIntegerField()
    order_reference = models.CharField(max_length=20, blank=True, db_index=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    reason = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_kind_display()} {self.on_hand_change:+d}/{self.reserved_change:+d}"
