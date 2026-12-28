"""Public catalogue shapes. Stock is exposed as a status, never as a quantity."""

from rest_framework import serializers

from .models import Brand, Category, Product, ProductVariant


class CategorySerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["name", "slug", "description", "image_url"]

    def get_image_url(self, category):
        return category.image.url if category.image else ""


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ["name", "slug", "description"]


def image_data(image, *, thumbnail=False):
    # Relative URLs: the browser reaches media through the same origin as the page.
    file = image.thumbnail if thumbnail else image.image
    return {"url": file.url, "alt": image.alt_text, "width": image.width, "height": image.height}


def availability(variant):
    item = getattr(variant, "inventory", None)
    return item.status if item else "out_of_stock"


class PublicVariantSerializer(serializers.ModelSerializer):
    label = serializers.CharField(read_only=True)
    availability = serializers.SerializerMethodField()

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
            "availability",
        ]

    def get_availability(self, variant):
        return availability(variant)


class ProductCardSerializer(serializers.ModelSerializer):
    brand = serializers.CharField(source="brand.name")
    category = serializers.CharField(source="category.slug")
    is_sample = serializers.BooleanField(source="is_demo")

    class Meta:
        model = Product
        fields = ["slug", "name", "brand", "category", "is_sample"]

    def to_representation(self, product):
        data = super().to_representation(product)
        variants = product.active_variants
        matched_id = getattr(product, "matched_variant", None)
        matched = next((v for v in variants if v.id == matched_id), variants[0])
        card = PublicVariantSerializer(matched).data
        sizes = sorted({v.storage_gb for v in variants if v.storage_gb})
        images = list(product.images.all())
        data.update(
            price=card["price"],
            compare_at_price=card["compare_at_price"],
            condition=card["condition"],
            availability=card["availability"],
            variant_cue=" · ".join(f"{size}GB" for size in sizes),
            image=image_data(images[0], thumbnail=True) if images else None,
        )
        return data


class ProductDetailSerializer(serializers.ModelSerializer):
    brand = BrandSerializer()
    category = CategorySerializer()
    is_sample = serializers.BooleanField(source="is_demo")
    variants = PublicVariantSerializer(source="active_variants", many=True)
    images = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "slug",
            "name",
            "model_number",
            "short_description",
            "description",
            "specifications",
            "warranty_info",
            "seo_title",
            "seo_description",
            "brand",
            "category",
            "is_sample",
            "variants",
            "images",
        ]

    def get_images(self, product):
        return [image_data(image) for image in product.images.all()]
