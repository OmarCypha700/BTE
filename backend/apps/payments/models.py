import uuid

from django.db import models


class Payment(models.Model):
    """One attempt to pay for an order. No card or account data is ever kept."""

    class Status(models.TextChoices):
        PENDING = "pending", "Started"
        ABANDONED = "abandoned", "Not completed"
        FAILED = "failed", "Failed"
        SUCCESS = "success", "Received"
        MISMATCH = "mismatch", "Does not match the order"

    class Issue(models.TextChoices):
        MISMATCH = "mismatch", "Amount, currency or reference mismatch"
        DUPLICATE = "duplicate", "Order paid twice"
        UNFULFILLABLE = "unfulfillable", "Paid after the order was cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey("orders.Order", on_delete=models.PROTECT, related_name="payments")
    provider = models.CharField(max_length=20, default="paystack")
    reference = models.CharField(max_length=40, unique=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3, default="GHS")
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    authorization_url = models.URLField(max_length=500, blank=True)
    channel = models.CharField(max_length=30, blank=True)
    issue = models.CharField(max_length=14, choices=Issue.choices, blank=True)
    note = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount__gt=0), name="payments_amount_positive"
            ),
        ]

    def __str__(self):
        return f"{self.reference} ({self.status})"


class PaymentEvent(models.Model):
    """A signed webhook delivery, stored once by the hash of its body."""

    body_hash = models.CharField(max_length=64, unique=True)
    event = models.CharField(max_length=60, blank=True)
    reference = models.CharField(max_length=40, blank=True, db_index=True)
    result = models.CharField(max_length=20, blank=True)
    received_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.event} {self.reference}"
