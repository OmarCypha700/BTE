import math

from django.shortcuts import get_object_or_404
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Brand, Category, Product, ProductVariant
from .queries import listing, with_listing_data
from .serializers import (
    BrandSerializer,
    CategorySerializer,
    ProductCardSerializer,
    ProductDetailSerializer,
)

PAGE_SIZE = 12


class PublicView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]


class CategoryListView(PublicView):
    def get(self, request):
        return Response(CategorySerializer(Category.objects.filter(is_active=True), many=True).data)


class BrandListView(PublicView):
    def get(self, request):
        return Response(BrandSerializer(Brand.objects.filter(is_active=True), many=True).data)


class ProductListView(PublicView):
    def get(self, request):
        products = listing(request.query_params)
        raw = request.query_params.get("page", "1")
        if not (raw.isascii() and raw.isdigit() and len(raw) <= 6 and int(raw) > 0):
            raise NotFound("That page does not exist.")
        page, count = int(raw), products.count()
        pages = max(1, math.ceil(count / PAGE_SIZE))
        if page > pages:
            raise NotFound("That page does not exist.")
        start = (page - 1) * PAGE_SIZE

        # Filter choices come from everything visible in the category.
        variants = ProductVariant.objects.filter(
            is_active=True, product__in=Product.objects.visible()
        )
        if category := request.query_params.get("category"):
            variants = variants.filter(product__category__slug=category)
        facets = {
            name: sorted(
                set(variants.filter(**{f"{field}__isnull": False}).values_list(field, flat=True))
            )
            for name, field in (("ram", "ram_gb"), ("storage", "storage_gb"))
        }
        return Response(
            {
                "count": count,
                "page": page,
                "pages": pages,
                "facets": facets,
                "results": ProductCardSerializer(
                    products[start : start + PAGE_SIZE], many=True
                ).data,
            }
        )


class ProductDetailView(PublicView):
    def get(self, request, slug):
        visible = with_listing_data(Product.objects.visible())
        product = get_object_or_404(visible, slug=slug)
        related = listing({"category": product.category.slug}).exclude(pk=product.pk)[:4]
        data = ProductDetailSerializer(product).data
        data["related"] = ProductCardSerializer(related, many=True).data
        return Response(data)


class SitemapView(PublicView):
    """Addresses worth indexing: published products that are not sample data."""

    def get(self, request):
        products = Product.objects.visible().filter(is_demo=False)
        # A sitemap file holds at most 50,000 addresses.
        return Response(
            {
                "products": list(products.values("slug", "updated_at")[:40000]),
                "brands": sorted(set(products.values_list("brand__slug", flat=True))),
            }
        )
