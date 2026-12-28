"""Staff catalogue API. Every change is permission-checked and audited."""

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import StaffPermission
from apps.auditlog.services import record
from apps.inventory.models import InventoryItem
from apps.inventory.services import open_stock, set_stock

from . import admin_serializers as forms
from .images import MAX_IMAGES_PER_PRODUCT, process_upload
from .models import Brand, Category, Product, ProductImage, ProductVariant
from .skus import next_sku


class Pages(PageNumberPagination):
    page_size = 20


def changes(serializer):
    """Names of the fields sent, which is enough to trace an edit."""
    return {"fields": sorted(serializer.validated_data)}


class AuditedMixin:
    permission_classes = [StaffPermission]
    audit_name = ""

    @transaction.atomic
    def perform_create(self, serializer):
        obj = serializer.save()
        record(self.request.user, f"{self.audit_name}.create", obj, changes(serializer))

    @transaction.atomic
    def perform_update(self, serializer):
        obj = serializer.save()
        record(self.request.user, f"{self.audit_name}.update", obj, changes(serializer))


class CategoryPicture(AuditedMixin):
    """An uploaded `image` replaces the picture; `remove_image` takes it away."""

    parser_classes = [JSONParser, MultiPartParser]

    def save_category(self, serializer, action):
        upload = self.request.FILES.get("image")
        current = serializer.instance
        old = current.image.name if current else ""
        extra = {}
        if upload:
            # The 600px copy is enough for a tile, so the large one is not kept.
            _, extra["image"] = process_upload(upload)
        elif str(self.request.data.get("remove_image", "")).lower() == "true":
            extra["image"] = ""
        category = serializer.save(**extra)
        summary = changes(serializer)
        if "image" in extra:
            summary["image"] = "replaced" if upload else "removed"
            if old:
                storage = category.image.storage
                transaction.on_commit(lambda: storage.delete(old))
        record(self.request.user, f"category.{action}", category, summary)

    @transaction.atomic
    def perform_create(self, serializer):
        self.save_category(serializer, "create")

    @transaction.atomic
    def perform_update(self, serializer):
        self.save_category(serializer, "update")


class CategoryList(CategoryPicture, generics.ListCreateAPIView):
    queryset = Category.objects.all()
    serializer_class = forms.CategoryAdminSerializer
    perms = {"GET": "catalog.view_category", "POST": "catalog.add_category"}
    audit_name = "category"


class CategoryDetail(CategoryPicture, generics.RetrieveUpdateAPIView):
    queryset = Category.objects.all()
    serializer_class = forms.CategoryAdminSerializer
    perms = {"GET": "catalog.view_category", "PATCH": "catalog.change_category"}
    http_method_names = ["get", "patch", "options"]
    audit_name = "category"


class BrandList(AuditedMixin, generics.ListCreateAPIView):
    queryset = Brand.objects.all()
    serializer_class = forms.BrandAdminSerializer
    perms = {"GET": "catalog.view_brand", "POST": "catalog.add_brand"}
    audit_name = "brand"


class BrandDetail(AuditedMixin, generics.RetrieveUpdateAPIView):
    queryset = Brand.objects.all()
    serializer_class = forms.BrandAdminSerializer
    perms = {"GET": "catalog.view_brand", "PATCH": "catalog.change_brand"}
    http_method_names = ["get", "patch", "options"]
    audit_name = "brand"


def admin_products():
    return Product.objects.select_related("category", "brand").prefetch_related(
        "images", "variants__inventory"
    )


class ProductList(AuditedMixin, generics.ListCreateAPIView):
    serializer_class = forms.ProductAdminSerializer
    pagination_class = Pages
    perms = {"GET": "catalog.view_product", "POST": "catalog.add_product"}
    audit_name = "product"

    def get_queryset(self):
        params = self.request.query_params
        products = admin_products().filter(is_archived=params.get("archived") == "1")
        if query := params.get("q", "").strip()[:100]:
            sku = ProductVariant.objects.filter(sku__icontains=query).values("product_id")
            products = products.filter(Q(name__icontains=query) | Q(pk__in=sku))
        return products


class ProductDetail(AuditedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = forms.ProductAdminSerializer
    perms = {
        "GET": "catalog.view_product",
        "PATCH": "catalog.change_product",
        "DELETE": "catalog.change_product",
    }
    http_method_names = ["get", "patch", "delete", "options"]
    audit_name = "product"

    def get_queryset(self):
        return admin_products()

    @transaction.atomic
    def perform_destroy(self, product):
        # Archive rather than delete: future orders will refer to these records.
        if product.is_published and not self.request.user.has_perm("catalog.publish_product"):
            raise PermissionDenied("Archiving a published product needs publishing rights.")
        product.is_archived, product.is_published = True, False
        product.save(update_fields=["is_archived", "is_published", "updated_at"])
        record(self.request.user, "product.archive", product)


class ProductPublish(APIView):
    permission_classes = [StaffPermission]
    perms = {"POST": "catalog.publish_product"}

    @transaction.atomic
    def post(self, request, pk):
        product = get_object_or_404(Product.objects.select_for_update(), pk=pk)
        publish = request.data.get("publish")
        if not isinstance(publish, bool):
            raise ValidationError({"publish": "Send true or false."})
        if publish:
            if product.is_archived:
                raise ValidationError("An archived product cannot be published.")
            if not product.variants.filter(is_active=True).exists():
                raise ValidationError("Add an active variant before publishing.")
            product.published_at = product.published_at or timezone.now()
        product.is_published = publish
        product.save(update_fields=["is_published", "published_at", "updated_at"])
        record(request.user, "product.publish" if publish else "product.unpublish", product)
        return Response({"is_published": publish})


class VariantCreate(APIView):
    permission_classes = [StaffPermission]
    perms = {"POST": "catalog.add_productvariant"}

    @transaction.atomic
    def post(self, request, pk):
        # The lock stops two new variants of one product taking the same SKU.
        product = get_object_or_404(Product.objects.select_for_update(), pk=pk)
        serializer = forms.NewVariantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        quantity, threshold = data.pop("opening_quantity"), data.pop("threshold")
        variant = ProductVariant.objects.create(product=product, sku=next_sku(product), **data)
        open_stock(actor=request.user, variant=variant, quantity=quantity, threshold=threshold)
        record(
            request.user,
            "variant.create",
            variant,
            {"sku": variant.sku, "price": str(variant.price), "opening_quantity": quantity},
        )
        return Response(forms.VariantAdminSerializer(variant).data, status=status.HTTP_201_CREATED)


class VariantDetail(APIView):
    permission_classes = [StaffPermission]
    perms = {"PATCH": "catalog.change_productvariant"}

    @transaction.atomic
    def patch(self, request, pk):
        variant = get_object_or_404(ProductVariant.objects.select_for_update(), pk=pk)
        old_price = str(variant.price)
        serializer = forms.VariantAdminSerializer(variant, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        summary = changes(serializer)
        if str(variant.price) != old_price:
            summary["price"] = {"before": old_price, "after": str(variant.price)}
        record(request.user, "variant.update", variant, summary)
        return Response(serializer.data)


class ImageCreate(APIView):
    permission_classes = [StaffPermission]
    perms = {"POST": "catalog.add_productimage"}
    parser_classes = [MultiPartParser]

    @transaction.atomic
    def post(self, request, pk):
        product = get_object_or_404(Product.objects.select_for_update(), pk=pk)
        upload = request.FILES.get("image")
        alt_text = str(request.data.get("alt_text", "")).strip()[:150]
        if not upload:
            raise ValidationError({"image": "Choose an image file."})
        if not alt_text:
            raise ValidationError({"alt_text": "Describe the picture."})
        existing = product.images.count()
        if existing >= MAX_IMAGES_PER_PRODUCT:
            raise ValidationError(f"A product can have {MAX_IMAGES_PER_PRODUCT} images.")
        full, thumbnail = process_upload(upload)
        image = ProductImage.objects.create(
            product=product,
            image=full,
            thumbnail=thumbnail,
            alt_text=alt_text,
            sort_order=existing,
            is_primary=not product.images.filter(is_primary=True).exists(),
        )
        record(request.user, "image.create", image, {"product": str(product.pk)})
        return Response(forms.ImageAdminSerializer(image).data, status=status.HTTP_201_CREATED)


class ImageDetail(APIView):
    permission_classes = [StaffPermission]
    perms = {"PATCH": "catalog.change_productimage", "DELETE": "catalog.delete_productimage"}

    @transaction.atomic
    def patch(self, request, pk):
        image = get_object_or_404(ProductImage, pk=pk)
        serializer = forms.ImageAdminSerializer(image, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get("is_primary"):
            image.product.images.exclude(pk=image.pk).update(is_primary=False)
        serializer.save()
        record(request.user, "image.update", image, changes(serializer))
        return Response(serializer.data)

    @transaction.atomic
    def delete(self, request, pk):
        image = get_object_or_404(ProductImage, pk=pk)
        files = [image.image, image.thumbnail]
        product, was_primary = image.product, image.is_primary
        record(request.user, "image.delete", image, {"product": str(product.pk)})
        image.delete()
        if was_primary and (next_image := product.images.order_by("sort_order").first()):
            next_image.is_primary = True
            next_image.save(update_fields=["is_primary"])
        # Remove files only once the database change is certain.
        transaction.on_commit(lambda: [file.delete(save=False) for file in files])
        return Response(status=status.HTTP_204_NO_CONTENT)


class InventoryList(generics.ListAPIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "inventory.view_inventoryitem"}
    serializer_class = forms.InventorySerializer
    pagination_class = Pages

    def get_queryset(self):
        items = InventoryItem.objects.select_related("variant__product").order_by(
            "variant__product__name", "variant__sku"
        )
        if query := self.request.query_params.get("q", "").strip()[:100]:
            items = items.filter(
                Q(variant__sku__icontains=query) | Q(variant__product__name__icontains=query)
            )
        return items


class InventoryDetail(APIView):
    permission_classes = [StaffPermission]
    perms = {"PATCH": "inventory.change_inventoryitem"}

    def patch(self, request, pk):
        get_object_or_404(InventoryItem, variant_id=pk)
        serializer = forms.StockChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        item = set_stock(
            actor=request.user,
            variant_id=pk,
            quantity=data.get("quantity_on_hand"),
            threshold=data.get("low_stock_threshold"),
            expected=data.get("expected_quantity"),
            reason=data["reason"],
        )
        return Response(forms.InventorySerializer(item).data)
