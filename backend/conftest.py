import pytest
from django.core.cache import cache
from django.utils import timezone

from apps.accounts.management.commands.setup_roles import setup_roles
from apps.accounts.models import User

PASSWORD = "local-test-only-Passw0rd"


@pytest.fixture(autouse=True)
def isolated(settings, tmp_path, monkeypatch):
    """Temporary uploads, fresh limits, a dummy payment key and no real network calls."""

    def no_network(*args, **kwargs):
        raise AssertionError("A test tried to call Paystack.")

    settings.PAYSTACK_SECRET_KEY = "sk_test_dummy_key_for_tests_only"
    settings.PAYSTACK_ALLOW_LIVE = False
    settings.PAYSTACK_WEBHOOK_SECRET = ""
    monkeypatch.setattr("apps.payments.provider.urlopen", no_network)
    settings.MEDIA_ROOT = tmp_path
    cache.clear()


@pytest.fixture
def staff(db):
    """Build a signed-in client for a role."""
    from django.contrib.auth.models import Group
    from rest_framework.test import APIClient

    setup_roles()

    def make(role=None, is_staff=True):
        email = f"{(role or 'none').replace(' ', '.').lower()}.{is_staff}@example.com"
        user = User.objects.create_user(email, PASSWORD, is_staff=is_staff)
        if role:
            user.groups.add(Group.objects.get(name=role))
        client = APIClient()
        client.force_login(user)
        return client

    return make


@pytest.fixture
def make_product(db):
    from apps.catalog.models import Brand, Category, Product, ProductVariant
    from apps.inventory.models import InventoryItem

    def make(
        name="Test phone", category="phones", brand="acme", published=True, variants=None, **extra
    ):
        brand_obj, _ = Brand.objects.get_or_create(slug=brand, defaults={"name": brand.title()})
        product = Product.objects.create(
            name=name,
            slug=name.lower().replace(" ", "-"),
            category=Category.objects.get_or_create(
                slug=category, defaults={"name": category.title()}
            )[0],
            brand=brand_obj,
            is_published=published,
            published_at=timezone.now() if published else None,
            **extra,
        )
        for number, spec in enumerate(variants if variants is not None else [{}]):
            spec = {"price": "1000.00", "condition": "brand_new", **spec}
            stock = spec.pop("stock", 5)
            variant = ProductVariant.objects.create(
                product=product, sku=f"{product.slug}-{number}".upper(), **spec
            )
            InventoryItem.objects.create(variant=variant, quantity_on_hand=stock)
        return product

    return make
