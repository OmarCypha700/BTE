import hashlib
import hmac
import json
import uuid
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.orders.models import Order
from apps.orders.services import place_order
from apps.orders.tests.conftest import checkout, method, variant_with  # noqa: F401
from apps.payments import provider

WEBHOOK = "/api/v1/payments/paystack/webhook/"


class FakePaystack:
    """Stands in for the two Paystack calls and remembers what was asked."""

    def __init__(self):
        self.started, self.results, self.verified = [], {}, []
        self.down = False

    def initialize(self, **request):
        if self.down:
            raise provider.ProviderError("down")
        self.started.append(request)
        return f"https://checkout.example/{request['reference']}"

    def verify(self, reference):
        if self.down:
            raise provider.ProviderError("down")
        self.verified.append(reference)
        return self.results.get(reference, {"status": "abandoned", "reference": reference})

    def succeed(self, payment, **changes):
        self.results[payment.reference] = {
            "status": "success",
            "reference": payment.reference,
            "currency": "GHS",
            "amount": provider.to_minor(payment.amount),
            "domain": "test",
            "channel": "card",
            **changes,
        }


@pytest.fixture
def paystack(monkeypatch):
    fake = FakePaystack()
    monkeypatch.setattr(provider, "initialize", fake.initialize)
    monkeypatch.setattr(provider, "verify", fake.verify)
    return fake


@pytest.fixture
def order_for(checkout):  # noqa: F811
    def make(variant, quantity=1, phone="+233240000001"):
        return place_order(checkout((variant, quantity), phone=phone), uuid.uuid4())[0]

    return make


def expire(order):
    Order.objects.filter(pk=order.pk).update(
        reservation_expires_at=timezone.now() - timedelta(seconds=1)
    )


def deliver(reference, *, secret="sk_test_dummy_key_for_tests_only", event="charge.success"):
    body = json.dumps({"event": event, "data": {"reference": reference}}).encode()
    signature = hmac.new(secret.encode(), body, hashlib.sha512).hexdigest()
    return APIClient().post(
        WEBHOOK,
        body,
        content_type="application/json",
        headers={"x-paystack-signature": signature},
    )
