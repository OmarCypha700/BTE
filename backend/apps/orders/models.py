import uuid

from django.conf import settings
from django.db import models


class DeliveryMethod(models.Model):
    """A way to receive an order, with its fee and the regions it covers."""

    class Kind(models.TextChoices):
        DELIVERY = "delivery", "Delivery"
        PICKUP = "pickup", "Collection"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=80, unique=True)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    description = models.CharField(max_length=300, blank=True)
    fee = models.DecimalField(max_digits=12, decimal_places=2)
    # Empty means every region.
    regions = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=False)
    is_demo = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(fee__gte=0), name="orders_method_fee_not_negative"
            ),
            models.CheckConstraint(
                condition=models.Q(kind__in=["delivery", "pickup"]),
                name="orders_method_kind_known",
            ),
        ]

    def __str__(self):
        return self.name


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "pending_payment", "Awaiting payment"
        CONFIRMED = "confirmed", "Confirmed"
        PROCESSING = "processing", "Processing"
        READY_FOR_PICKUP = "ready_for_pickup", "Ready for collection"
        DISPATCHED = "dispatched", "Dispatched"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    class Payment(models.TextChoices):
        PENDING = "pending", "Not paid"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"

    class Stock(models.TextChoices):
        RESERVED = "reserved", "Held"
        COMMITTED = "committed", "Taken from stock"
        RELEASED = "released", "Returned"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference = models.CharField(max_length=20, unique=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING_PAYMENT, db_index=True
    )
    payment_status = models.CharField(
        max_length=10, choices=Payment.choices, default=Payment.PENDING, db_index=True
    )
    stock_state = models.CharField(max_length=10, choices=Stock.choices, default=Stock.RESERVED)

    customer_name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=16, db_index=True)
    address = models.JSONField(null=True, blank=True)
    notes = models.CharField(max_length=500, blank=True)

    # Snapshots: editing a delivery method later must not change past orders.
    delivery_method = models.ForeignKey(DeliveryMethod, on_delete=models.PROTECT)
    delivery_name = models.CharField(max_length=80)
    delivery_kind = models.CharField(max_length=10)

    currency = models.CharField(max_length=3, default="GHS")
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    discount_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    delivery_fee = models.DecimalField(max_digits=12, decimal_places=2)
    grand_total = models.DecimalField(max_digits=12, decimal_places=2)

    # Set only when a signed-in customer places the order; never matched by email.
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="orders",
    )
    idempotency_key = models.UUIDField(unique=True)
    request_hash = models.CharField(max_length=64)
    reservation_expires_at = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.CharField(max_length=200, blank=True)
    # A payment can still be honoured for an expired order, never for a staff cancellation.
    expired = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]
        permissions = [
            ("process_order", "Can move orders through fulfilment"),
            ("cancel_order", "Can cancel orders"),
            ("view_revenue", "Can see paid revenue"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(subtotal__gte=0, discount_total__gte=0, delivery_fee__gte=0),
                name="orders_amounts_not_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    grand_total=models.F("subtotal")
                    - models.F("discount_total")
                    + models.F("delivery_fee")
                ),
                name="orders_total_adds_up",
            ),
            models.CheckConstraint(
                condition=models.Q(currency="GHS"), name="orders_currency_is_ghs"
            ),
        ]

    def __str__(self):
        return self.reference


class OrderItem(models.Model):
    """What was bought, as it was at the time. Never edited."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="items")
    variant = models.ForeignKey("catalog.ProductVariant", on_delete=models.PROTECT)
    product_name = models.CharField(max_length=120)
    brand_name = models.CharField(max_length=80)
    sku = models.CharField(max_length=40)
    variant_label = models.CharField(max_length=120)
    condition = models.CharField(max_length=12)
    image_url = models.CharField(max_length=300, blank=True)
    specifications = models.JSONField(default=dict, blank=True)
    warranty_info = models.CharField(max_length=300, blank=True)
    is_demo = models.BooleanField(default=False)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    quantity = models.PositiveSmallIntegerField()
    line_total = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        ordering = ["product_name", "sku"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity__gt=0, unit_price__gt=0),
                name="orders_item_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(line_total=models.F("unit_price") * models.F("quantity")),
                name="orders_item_total_adds_up",
            ),
        ]

    def __str__(self):
        return f"{self.quantity} x {self.sku}"

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValueError("Order lines cannot be changed.")
        super().save(*args, **kwargs)


class OrderEvent(models.Model):
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="events")
    from_status = models.CharField(max_length=20, blank=True)
    to_status = models.CharField(max_length=20)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    actor_email = models.EmailField(blank=True)
    note = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"{self.order}: {self.from_status} to {self.to_status}"
