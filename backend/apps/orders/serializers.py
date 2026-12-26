import re

from django.utils import timezone
from rest_framework import serializers

from apps.payments import provider

from .models import DeliveryMethod, Order, OrderItem
from .regions import REGIONS
from .services import next_statuses, permission_for

PHONE = re.compile(r"^(?:\+233|0)(\d{9})$")


def ghana_phone(value):
    match = PHONE.match(re.sub(r"[\s-]", "", value))
    if not match:
        raise serializers.ValidationError("Use a Ghana number, such as 024 123 4567.")
    return f"+233{match[1]}"


class CartLineSerializer(serializers.Serializer):
    variant_id = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=100)


class QuoteRequestSerializer(serializers.Serializer):
    items = CartLineSerializer(many=True, allow_empty=False, max_length=50)
    delivery_method_id = serializers.UUIDField(required=False, allow_null=True)
    region = serializers.ChoiceField(choices=REGIONS, required=False, allow_blank=True)


class AddressSerializer(serializers.Serializer):
    address_line = serializers.CharField(max_length=200)
    area = serializers.CharField(max_length=80)
    city = serializers.CharField(max_length=80)
    region = serializers.ChoiceField(choices=REGIONS)
    directions = serializers.CharField(max_length=300, required=False, allow_blank=True)


class CheckoutSerializer(serializers.Serializer):
    """Prices, fees and totals are deliberately absent: the server works them out."""

    items = CartLineSerializer(many=True, allow_empty=False, max_length=50)
    full_name = serializers.CharField(min_length=2, max_length=120)
    email = serializers.EmailField(max_length=254)
    phone = serializers.CharField(max_length=20)
    delivery_method_id = serializers.UUIDField()
    address = AddressSerializer(required=False, allow_null=True)
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True)
    quote_id = serializers.CharField(max_length=64)

    def validate_phone(self, value):
        return ghana_phone(value)


class ItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "product_name",
            "brand_name",
            "sku",
            "variant_label",
            "condition",
            "image_url",
            "warranty_info",
            "is_demo",
            "unit_price",
            "quantity",
            "line_total",
        ]


class OrderSerializer(serializers.ModelSerializer):
    """What the customer who placed the order may see."""

    items = ItemSerializer(many=True, read_only=True)
    can_pay = serializers.SerializerMethodField()

    def get_can_pay(self, order):
        return (
            order.status == "pending_payment"
            and order.reservation_expires_at > timezone.now()
            and provider.configured()
        )

    class Meta:
        model = Order
        fields = [
            "reference",
            "status",
            "payment_status",
            "currency",
            "subtotal",
            "delivery_fee",
            "grand_total",
            "delivery_name",
            "delivery_kind",
            "customer_name",
            "email",
            "phone",
            "address",
            "notes",
            "created_at",
            "reservation_expires_at",
            "items",
            "can_pay",
        ]


class AdminOrderListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = [
            "id",
            "reference",
            "status",
            "payment_status",
            "grand_total",
            "customer_name",
            "phone",
            "delivery_name",
            "created_at",
        ]


class AdminOrderSerializer(OrderSerializer):
    events = serializers.SerializerMethodField()
    allowed_statuses = serializers.SerializerMethodField()
    needs_refund = serializers.SerializerMethodField()
    payments = serializers.SerializerMethodField()

    def get_payments(self, order):
        return [
            {
                "reference": p.reference,
                "status": p.status,
                "amount": str(p.amount),
                "channel": p.channel,
                "issue": p.issue,
                "note": p.note,
                "created_at": p.created_at,
                "verified_at": p.verified_at,
            }
            for p in order.payments.all()
        ]

    class Meta(OrderSerializer.Meta):
        fields = [
            "id",
            *OrderSerializer.Meta.fields,
            "cancel_reason",
            "paid_at",
            "events",
            "allowed_statuses",
            "needs_refund",
            "payments",
        ]

    def get_events(self, order):
        return [
            {
                "from_status": event.from_status,
                "to_status": event.to_status,
                "actor": event.actor_email,
                "note": event.note,
                "created_at": event.created_at,
            }
            for event in order.events.all()
        ]

    def get_allowed_statuses(self, order):
        user = self.context["request"].user
        return [s for s in next_statuses(order) if user.has_perm(permission_for(s))]

    def get_needs_refund(self, order):
        paid_and_cancelled = order.status == "cancelled" and order.payment_status == "paid"
        return paid_and_cancelled or any(p.issue == "duplicate" for p in order.payments.all())


class DeliveryMethodSerializer(serializers.ModelSerializer):
    fee = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)
    regions = serializers.ListField(
        child=serializers.ChoiceField(choices=REGIONS), required=False, max_length=len(REGIONS)
    )

    class Meta:
        model = DeliveryMethod
        fields = [
            "id",
            "name",
            "kind",
            "description",
            "fee",
            "regions",
            "is_active",
            "is_demo",
            "sort_order",
        ]
        read_only_fields = ["is_demo"]
