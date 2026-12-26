"""Public quote, checkout and guest order lookup. No session, so no cookies are trusted."""

import uuid

from django.db import transaction
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import NotFound
from rest_framework.parsers import JSONParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.errors import ApiProblem
from apps.payments import provider

from . import notifications
from .models import DeliveryMethod, Order
from .regions import REGIONS
from .serializers import (
    CheckoutSerializer,
    DeliveryMethodSerializer,
    OrderSerializer,
    QuoteRequestSerializer,
)
from .services import build_quote, merge_lines, place_order, release_expired
from .tokens import access_token, order_id_from


def guest_order(request, reference):
    """The order named, if the request carries its token. Same answer for every failure."""
    order_id = order_id_from(request.headers.get("X-Order-Token", ""))
    order = Order.objects.filter(pk=order_id, reference=reference).first() if order_id else None
    if order is None:
        raise NotFound()
    return order


class PublicView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    parser_classes = [JSONParser]


class DeliveryOptionsView(PublicView):
    def get(self, request):
        methods = DeliveryMethod.objects.filter(is_active=True)
        data = DeliveryMethodSerializer(methods, many=True).data
        public = ["id", "name", "kind", "description", "fee", "regions", "is_demo"]
        return Response(
            {
                "methods": [{k: m[k] for k in public} for m in data],
                "regions": REGIONS,
                "online_payment": provider.configured(),
            }
        )


class QuoteView(PublicView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "quote"

    def post(self, request):
        serializer = QuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        quantities = merge_lines(data["items"])
        release_expired(list(quantities))
        method = None
        if method_id := data.get("delivery_method_id"):
            method = DeliveryMethod.objects.filter(pk=method_id, is_active=True).first()
        return Response(build_quote(quantities, method, data.get("region", "")))


class CheckoutView(PublicView):
    # Guests need nothing. A signed-in customer must send the CSRF token.
    authentication_classes = [SessionAuthentication]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "checkout"

    def post(self, request):
        try:
            key = uuid.UUID(request.headers.get("Idempotency-Key", ""))
        except ValueError:
            raise ApiProblem(
                400, "IDEMPOTENCY_KEY_REQUIRED", "Send an Idempotency-Key header."
            ) from None
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer = request.user if request.user.is_authenticated else None
        order, created = place_order(serializer.validated_data, key, customer)
        if created:
            transaction.on_commit(lambda: notifications.order_placed(order))
        return Response(
            {"access_token": access_token(order), "order": OrderSerializer(order).data},
            status=201 if created else 200,
            headers={"Cache-Control": "no-store"},
        )


class OrderLookupView(PublicView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "order_lookup"

    def get(self, request, reference):
        order = guest_order(request, reference)
        release_expired([item.variant_id for item in order.items.all()])
        order.refresh_from_db()
        return Response(OrderSerializer(order).data, headers={"Cache-Control": "no-store"})
