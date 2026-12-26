import uuid
from decimal import Decimal

import pytest

from apps.orders.models import DeliveryMethod
from apps.orders.services import build_quote, place_order


@pytest.fixture
def method(db):
    return DeliveryMethod.objects.create(
        name="Courier", kind="delivery", fee=Decimal("25.00"), is_active=True
    )


@pytest.fixture
def checkout(method):
    """Checkout data for variants, with a fresh quote like the browser would hold."""

    def make(*lines, phone="+233240000001", **extra):
        items = [{"variant_id": v.id, "quantity": q} for v, q in lines]
        quote = build_quote({v.id: q for v, q in lines}, method, "Greater Accra")
        return {
            "items": items,
            "full_name": "Test Buyer",
            "email": "buyer@example.com",
            "phone": phone,
            "delivery_method_id": method.id,
            "address": {
                "address_line": "1 Test Street",
                "area": "Area",
                "city": "Accra",
                "region": "Greater Accra",
            },
            "quote_id": quote["quote_id"],
            **extra,
        }

    return make


@pytest.fixture
def place(checkout):
    def make(*lines, **extra):
        return place_order(checkout(*lines, **extra), uuid.uuid4())[0]

    return make


@pytest.fixture
def variant_with(make_product):
    def make(stock=5, price="1000.00", name="Test phone"):
        product = make_product(name=name, variants=[{"stock": stock, "price": price}])
        return product.variants.get()

    return make
