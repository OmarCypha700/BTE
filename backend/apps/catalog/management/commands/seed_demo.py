"""Sample catalogue for development. Invented names, prices and stock."""

from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.catalog.models import Brand, Category, Product, ProductVariant
from apps.inventory.services import open_stock
from apps.orders.models import DeliveryMethod

# (category, name, featured, [(ram, storage, condition, price, stock)])
SAMPLES = [
    (
        "phones",
        "Sample phone A",
        True,
        [(6, 128, "brand_new", "1000.00", 8), (8, 256, "brand_new", "1300.00", 2)],
    ),
    ("phones", "Sample phone B", False, [(4, 128, "used", "800.00", 1)]),
    ("phones", "Sample phone C", False, [(8, 256, "brand_new", "1500.00", 0)]),
    (
        "laptops",
        "Sample laptop A",
        True,
        [(8, 256, "brand_new", "5000.00", 5), (16, 512, "brand_new", "6500.00", 3)],
    ),
    ("laptops", "Sample laptop B", False, [(8, 256, "refurbished", "3500.00", 4)]),
    ("tablets", "Sample tablet A", True, [(4, 64, "refurbished", "2000.00", 6)]),
    ("tablets", "Sample tablet B", False, [(6, 128, "brand_new", "2500.00", 7)]),
]


class Command(BaseCommand):
    help = "Add clearly marked sample products. Development only; safe to run again."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Sample data is for development only (DEBUG must be on).")
        brand, _ = Brand.objects.get_or_create(
            slug="sample-brand", defaults={"name": "Sample brand"}
        )
        created = 0
        for category_slug, name, featured, variants in SAMPLES:
            slug = name.lower().replace(" ", "-")
            product, is_new = Product.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "category": Category.objects.get(slug=category_slug),
                    "brand": brand,
                    "is_demo": True,
                    "is_featured": featured,
                    "is_published": True,
                    "published_at": timezone.now(),
                    "short_description": "Sample listing used during development.",
                    "description": "This is sample data, not a real product.",
                    "specifications": {"General": {"Note": "Sample specification"}},
                },
            )
            if not is_new:
                continue
            created += 1
            for number, (ram, storage, condition, price, stock) in enumerate(variants, 1):
                variant = ProductVariant.objects.create(
                    product=product,
                    sku=f"DEMO-{slug.upper()}-{number}",
                    ram_gb=ram,
                    storage_gb=storage,
                    condition=condition,
                    price=Decimal(price),
                )
                open_stock(actor=None, variant=variant, quantity=stock, threshold=2)
        # Not a real fee or coverage: lets checkout be tried in development.
        DeliveryMethod.objects.get_or_create(
            name="Sample delivery (not a real fee)",
            defaults={
                "kind": "delivery",
                "fee": Decimal("25.00"),
                "is_active": True,
                "is_demo": True,
            },
        )
        self.stdout.write(f"Sample products added: {created}")
