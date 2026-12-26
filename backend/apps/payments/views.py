import hashlib
import json

from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.orders.serializers import OrderSerializer
from apps.orders.views import PublicView, guest_order

from . import provider
from .models import PaymentEvent
from .services import start_payment, verify_payment


class PaymentView(PublicView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payment"


class StartPaymentView(PaymentView):
    def post(self, request, reference):
        url = start_payment(guest_order(request, reference))
        return Response({"authorization_url": url}, headers={"Cache-Control": "no-store"})


class CheckPaymentView(PaymentView):
    """Called when the customer comes back. The redirect itself proves nothing."""

    def post(self, request, reference):
        order = guest_order(request, reference)
        checked = True
        for payment in order.payments.exclude(authorization_url="").reverse()[:3]:
            try:
                verify_payment(payment.reference)
            except provider.ProviderError:
                checked = False
        order.refresh_from_db()
        return Response(
            {"order": OrderSerializer(order).data, "checked": checked},
            headers={"Cache-Control": "no-store"},
        )


class PaystackWebhookView(APIView):
    """A signed nudge to verify. Nothing in the body is taken as proof of payment."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        if not provider.configured():
            return Response(status=503)
        body = request._request.body
        if not provider.valid_signature(body, request.headers):
            return Response(status=401)
        try:
            payload = json.loads(body)
            name = str(payload.get("event", ""))[:60]
            reference = str((payload.get("data") or {}).get("reference", ""))[:40]
        except (ValueError, AttributeError):
            return Response(status=200)

        event, _ = PaymentEvent.objects.get_or_create(
            body_hash=hashlib.sha256(body).hexdigest(),
            defaults={"event": name, "reference": reference},
        )
        if event.processed_at:
            return Response(status=200)
        try:
            payment = verify_payment(reference) if reference else None
        except provider.ProviderError:
            # Left unprocessed, so a redelivery tries again.
            return Response(status=503)
        event.result = payment.status if payment else "ignored"
        event.processed_at = timezone.now()
        event.save(update_fields=["result", "processed_at"])
        return Response(status=200)
