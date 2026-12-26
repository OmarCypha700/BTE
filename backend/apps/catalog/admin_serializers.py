from django.utils.text import slugify
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from apps.inventory.models import InventoryItem

from .models import Brand, Category, Product, ProductImage, ProductVariant

MAX_SPEC_ENTRIES = 80


class SlugFromName:
    """Fill a blank slug from the name, keeping it unique."""

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if not attrs.get("slug") and not self.instance:
            model = self.Meta.model
            base = slugify(attrs.get("name", ""))[:80] or "item"
            slug, number = base, 2
            while model.objects.filter(slug=slug).exists():
                slug, number = f"{base}-{number}", number + 1
            attrs["slug"] = slug
        elif "slug" in attrs and not attrs["slug"]:
            del attrs["slug"]
        return attrs


class CategoryAdminSerializer(SlugFromName, serializers.ModelSerializer):
    slug = serializers.SlugField(
        required=False,
        allow_blank=True,
        max_length=90,
        validators=[UniqueValidator(queryset=Category.objects.all())],
    )

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description", "is_active", "sort_order"]


class BrandAdminSerializer(SlugFromName, serializers.ModelSerializer):
    slug = serializers.SlugField(
        required=False,
        allow_blank=True,
        max_length=90,
        validators=[UniqueValidator(queryset=Brand.objects.all())],
    )

    class Meta:
        model = Brand
        fields = ["id", "name", "slug", "description", "is_active", "sort_order"]


class VariantAdminSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(max_length=40)
    label = serializers.CharField(read_only=True)
    quantity_on_hand = serializers.IntegerField(source="inventory.quantity_on_hand", read_only=True)
    low_stock_threshold = serializers.IntegerField(
        source="inventory.low_stock_threshold", read_only=True
    )

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "sku",
            "label",
            "colour",
            "ram_gb",
            "storage_gb",
            "condition",
            "price",
            "compare_at_price",
            "is_active",
            "quantity_on_hand",
            "low_stock_threshold",
        ]

    def validate_sku(self, value):
        value = value.strip().upper()
        others = ProductVariant.objects.filter(sku__iexact=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("This SKU is already in use.")
        return value

    def validate(self, attrs):
        price = attrs.get("price", getattr(self.instance, "price", None))
        compare = attrs.get("compare_at_price", getattr(self.instance, "compare_at_price", None))
        if price is not None and price <= 0:
            raise serializers.ValidationError({"price": "The price must be above zero."})
        if compare is not None and price is not None and compare <= price:
            raise serializers.ValidationError(
                {"compare_at_price": "Must be higher than the price, or left blank."}
            )
        return attrs


class NewVariantSerializer(VariantAdminSerializer):
    opening_quantity = serializers.IntegerField(
        write_only=True, min_value=0, max_value=100000, default=0
    )
    threshold = serializers.IntegerField(write_only=True, min_value=0, max_value=100000, default=2)

    class Meta(VariantAdminSerializer.Meta):
        fields = [*VariantAdminSerializer.Meta.fields, "opening_quantity", "threshold"]


class ImageAdminSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ["id", "url", "alt_text", "sort_order", "is_primary"]

    def get_url(self, image):
        return image.thumbnail.url


class ProductAdminSerializer(SlugFromName, serializers.ModelSerializer):
    slug = serializers.SlugField(
        required=False,
        allow_blank=True,
        max_length=140,
        validators=[UniqueValidator(queryset=Product.objects.all())],
    )
    variants = VariantAdminSerializer(many=True, read_only=True)
    images = ImageAdminSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    brand_name = serializers.CharField(source="brand.name", read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "category",
            "category_name",
            "brand",
            "brand_name",
            "model_number",
            "short_description",
            "description",
            "specifications",
            "warranty_info",
            "seo_title",
            "seo_description",
            "is_featured",
            "is_best_seller",
            "is_published",
            "is_archived",
            "is_demo",
            "variants",
            "images",
        ]
        # Publishing and archiving have their own checked actions.
        read_only_fields = ["is_published", "is_archived", "is_demo"]

    def validate_specifications(self, value):
        message = 'Use groups of labelled text values, e.g. {"Display": {"Size": "6 inches"}}.'
        if not isinstance(value, dict):
            raise serializers.ValidationError(message)
        entries = 0
        for group, rows in value.items():
            if not (0 < len(group) <= 60 and isinstance(rows, dict)):
                raise serializers.ValidationError(message)
            for label, text in rows.items():
                entries += 1
                if not (0 < len(label) <= 60 and isinstance(text, str) and len(text) <= 300):
                    raise serializers.ValidationError(message)
        if entries > MAX_SPEC_ENTRIES:
            raise serializers.ValidationError("Too many specification rows.")
        return value


class InventorySerializer(serializers.ModelSerializer):
    variant_id = serializers.UUIDField(read_only=True)
    sku = serializers.CharField(source="variant.sku", read_only=True)
    label = serializers.CharField(source="variant.label", read_only=True)
    product = serializers.CharField(source="variant.product.name", read_only=True)
    status = serializers.CharField(read_only=True)

    class Meta:
        model = InventoryItem
        fields = [
            "variant_id",
            "sku",
            "label",
            "product",
            "quantity_on_hand",
            "quantity_reserved",
            "low_stock_threshold",
            "status",
        ]


class StockChangeSerializer(serializers.Serializer):
    quantity_on_hand = serializers.IntegerField(min_value=0, max_value=100000, required=False)
    low_stock_threshold = serializers.IntegerField(min_value=0, max_value=100000, required=False)
    expected_quantity = serializers.IntegerField(min_value=0, required=False)
    reason = serializers.CharField(min_length=3, max_length=200)

    def validate(self, attrs):
        if "quantity_on_hand" not in attrs and "low_stock_threshold" not in attrs:
            raise serializers.ValidationError("Nothing to change.")
        if "quantity_on_hand" in attrs and "expected_quantity" not in attrs:
            raise serializers.ValidationError(
                {"expected_quantity": "Send the quantity you are changing from."}
            )
        return attrs
