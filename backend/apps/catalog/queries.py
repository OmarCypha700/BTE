"""Public listing filters. Every variant filter must be met by one and the same variant."""

from decimal import Decimal, InvalidOperation

from django.db.models import Case, F, IntegerField, OuterRef, Prefetch, Q, Subquery, Value, When
from rest_framework.exceptions import ValidationError

from .models import Product, ProductVariant

SORTS = {
    "newest": ["-published_at", "id"],
    "price_asc": ["price", "id"],
    "price_desc": ["-price", "id"],
    "relevance": ["rank", "-published_at", "id"],
}


def _price(params, name):
    raw = params.get(name, "").strip()
    if not raw:
        return None
    try:
        value = Decimal(raw)
    except InvalidOperation:
        value = None
    if value is None or not value.is_finite() or not 0 <= value < Decimal("10000000000"):
        raise ValidationError({name: "Enter an amount such as 1500 or 1500.50."})
    return value


def _whole(params, name):
    raw = params.get(name, "").strip()
    if not raw:
        return None
    if not (raw.isascii() and raw.isdigit() and len(raw) <= 5):
        raise ValidationError({name: "Enter a whole number."})
    return int(raw)


def matching_variants(params):
    variants = ProductVariant.objects.filter(is_active=True)
    lookups = {
        "price__gte": _price(params, "min_price"),
        "price__lte": _price(params, "max_price"),
        "ram_gb": _whole(params, "ram"),
        "storage_gb": _whole(params, "storage"),
        "condition": params.get("condition") or None,
    }
    variants = variants.filter(
        **{key: value for key, value in lookups.items() if value is not None}
    )
    if params.get("in_stock") == "1":
        variants = variants.filter(
            inventory__quantity_on_hand__gt=F("inventory__quantity_reserved")
        )
    if params.get("deals") == "1":
        variants = variants.filter(compare_at_price__isnull=False)
    return variants


def with_listing_data(queryset):
    active = ProductVariant.objects.filter(is_active=True).select_related("inventory")
    return queryset.select_related("brand", "category").prefetch_related(
        Prefetch("variants", queryset=active, to_attr="active_variants"), "images"
    )


def listing(params):
    """Visible products, each annotated with its lowest matching price and that variant."""
    cheapest = matching_variants(params).filter(product=OuterRef("pk")).order_by("price", "sku")
    products = (
        Product.objects.visible()
        .annotate(
            price=Subquery(cheapest.values("price")[:1]),
            matched_variant=Subquery(cheapest.values("id")[:1]),
        )
        .filter(matched_variant__isnull=False)
    )
    if category := params.get("category"):
        products = products.filter(category__slug=category)
    if brand := params.get("brand"):
        products = products.filter(brand__slug=brand)
    if params.get("featured") == "1":
        products = products.filter(is_featured=True)
    if params.get("best_seller") == "1":
        products = products.filter(is_best_seller=True)

    query = params.get("q", "").strip()[:100]
    if query:
        # Every word must appear somewhere. A subquery keeps one row per product.
        for word in query.split():
            sku_match = ProductVariant.objects.filter(is_active=True, sku__icontains=word)
            products = products.filter(
                Q(name__icontains=word)
                | Q(model_number__icontains=word)
                | Q(brand__name__icontains=word)
                | Q(pk__in=sku_match.values("product_id"))
            )
        rank = Case(
            When(name__iexact=query, then=Value(0)),
            When(name__istartswith=query, then=Value(1)),
            When(name__icontains=query, then=Value(2)),
            default=Value(3),
            output_field=IntegerField(),
        )
    else:
        rank = Value(0, output_field=IntegerField())

    sort = params.get("sort") or ("relevance" if query else "newest")
    if sort not in SORTS:
        raise ValidationError({"sort": "Unknown sort order."})
    return with_listing_data(products.annotate(rank=rank)).order_by(*SORTS[sort])
