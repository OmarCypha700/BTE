"""Staff order queue, delivery options and dashboard counts."""

from django.db import transaction
from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import StaffPermission
from apps.auditlog.services import record
from apps.payments.models import Payment

from .models import DeliveryMethod, Order
from .regions import REGIONS
from .serializers import (
    AdminOrderListSerializer,
    AdminOrderSerializer,
    DeliveryMethodSerializer,
)
from .services import release_expired, stock_counts, transition


class Pages(PageNumberPagination):
    page_size = 20


# Mismatched or double payments, and money held for an order that was cancelled.
# Named one by one: "not blank" would drop an order that also has a clean payment.
NEEDS_ATTENTION = Q(payments__issue__in=Payment.Issue.values) | Q(
    status="cancelled", payment_status="paid"
)


def needing_attention(orders):
    return orders.filter(pk__in=Order.objects.filter(NEEDS_ATTENTION).values("pk"))


class OrderList(generics.ListAPIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "orders.view_order"}
    serializer_class = AdminOrderListSerializer
    pagination_class = Pages

    def get_queryset(self):
        release_expired()
        params = self.request.query_params
        orders = Order.objects.all()
        if params.get("attention"):
            orders = needing_attention(orders)
        if status := params.get("status"):
            orders = orders.filter(status=status)
        if payment := params.get("payment"):
            orders = orders.filter(payment_status=payment)
        if query := params.get("q", "").strip()[:100]:
            orders = orders.filter(
                Q(reference__icontains=query)
                | Q(customer_name__icontains=query)
                | Q(phone__icontains=query.removeprefix("0"))
            )
        return orders


class OrderDetail(generics.RetrieveAPIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "orders.view_order"}
    serializer_class = AdminOrderSerializer
    queryset = Order.objects.prefetch_related("items", "events", "payments")


class TransitionSerializer(serializers.Serializer):
    to = serializers.ChoiceField(choices=Order.Status.choices)
    note = serializers.CharField(max_length=200, required=False, allow_blank=True)


class OrderTransition(APIView):
    permission_classes = [StaffPermission]
    # The service also checks the permission for the particular move.
    perms = {"POST": "orders.view_order"}

    def post(self, request, pk):
        get_object_or_404(Order, pk=pk)
        serializer = TransitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        order = transition(pk, data["to"], actor=request.user, note=data.get("note", ""))
        return Response(AdminOrderSerializer(order, context={"request": request}).data)


class DeliveryAudit:
    permission_classes = [StaffPermission]
    queryset = DeliveryMethod.objects.all()
    serializer_class = DeliveryMethodSerializer

    def _save(self, serializer, action):
        with transaction.atomic():
            method = serializer.save()
            summary = {k: str(v) for k, v in serializer.validated_data.items()}
            record(self.request.user, f"delivery.{action}", method, summary)

    def perform_create(self, serializer):
        self._save(serializer, "create")

    def perform_update(self, serializer):
        self._save(serializer, "update")


class DeliveryList(DeliveryAudit, generics.ListCreateAPIView):
    perms = {"GET": "orders.view_deliverymethod", "POST": "orders.add_deliverymethod"}

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        response.data = {"results": response.data, "regions": REGIONS}
        return response


class DeliveryDetail(DeliveryAudit, generics.RetrieveUpdateAPIView):
    perms = {"GET": "orders.view_deliverymethod", "PATCH": "orders.change_deliverymethod"}
    http_method_names = ["get", "patch", "options"]


class Dashboard(APIView):
    """Counts only. Each block appears when the role may see that area."""

    permission_classes = [StaffPermission]
    perms = {"GET": "catalog.view_product"}

    def get(self, request):
        data = {}
        if request.user.has_perm("orders.view_order"):
            release_expired()
            data["orders"] = {
                "awaiting_payment": Order.objects.filter(status="pending_payment").count(),
                "to_prepare": Order.objects.filter(status__in=["confirmed", "processing"]).count(),
                "total": Order.objects.count(),
            }
        if request.user.has_perm("orders.view_order"):
            data["payments_to_check"] = needing_attention(Order.objects.all()).count()
        if request.user.has_perm("orders.view_revenue"):
            # Money verified as received, leaving out what is owed back.
            paid = Order.objects.filter(payment_status="paid").exclude(status="cancelled")
            total = paid.aggregate(total=Sum("grand_total"))["total"]
            data["paid_revenue"] = f"{total or 0:.2f}"
        if request.user.has_perm("inventory.view_inventoryitem"):
            data["stock"] = stock_counts()
        return Response(data)
