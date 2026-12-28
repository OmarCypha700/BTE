import uuid

from django.db import models
from django.db.models.functions import Upper


class Taxonomy(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=80)
    slug = models.SlugField(max_length=90, unique=True)
    description = models.CharField(max_length=300, blank=True)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        abstract = True
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name


class Category(Taxonomy):
    # One picture for the shop's category tiles; already re-encoded when stored.
    image = models.ImageField(upload_to="categories/", blank=True)

    class Meta(Taxonomy.Meta):
        verbose_name_plural = "categories"


class Brand(Taxonomy):
    pass


class ProductQuerySet(models.QuerySet):
    def visible(self):
        """The one definition of what customers may see."""
        active_variants = ProductVariant.objects.filter(
            product=models.OuterRef("pk"), is_active=True
        )
        return self.filter(
            models.Exists(active_variants),
            is_published=True,
            is_archived=False,
            category__is_active=True,
            brand__is_active=True,
        )


class Product(models.Model):
    """A model family. Price, SKU, condition and stock belong to its variants."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    brand = models.ForeignKey(Brand, on_delete=models.PROTECT, related_name="products")
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    model_number = models.CharField(max_length=60, blank=True)
    short_description = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True, max_length=5000)
    # {"Group heading": {"Label": "Value"}}
    specifications = models.JSONField(default=dict, blank=True)
    warranty_info = models.CharField(max_length=300, blank=True)
    seo_title = models.CharField(max_length=70, blank=True)
    seo_description = models.CharField(max_length=160, blank=True)
    is_published = models.BooleanField(default=False)
    published_at = models.DateTimeField(null=True, blank=True)
    is_featured = models.BooleanField(default=False)
    is_best_seller = models.BooleanField(default=False)
    is_demo = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = ProductQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "id"]
        indexes = [models.Index(fields=["is_published", "is_archived", "-published_at"])]
        permissions = [("publish_product", "Can publish and unpublish products")]

    def __str__(self):
        return self.name


class ProductVariant(models.Model):
    class Condition(models.TextChoices):
        BRAND_NEW = "brand_new", "Brand new"
        REFURBISHED = "refurbished", "Refurbished"
        USED = "used", "Used"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="variants")
    sku = models.CharField(max_length=40, unique=True)
    colour = models.CharField(max_length=40, blank=True)
    ram_gb = models.PositiveSmallIntegerField(null=True, blank=True)
    storage_gb = models.PositiveIntegerField(null=True, blank=True)
    condition = models.CharField(max_length=12, choices=Condition.choices)
    price = models.DecimalField(max_digits=12, decimal_places=2, db_index=True)
    compare_at_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["price", "sku"]
        constraints = [
            models.UniqueConstraint(Upper("sku"), name="catalog_variant_sku_ci_unique"),
            models.CheckConstraint(
                condition=models.Q(price__gt=0), name="catalog_variant_price_positive"
            ),
            models.CheckConstraint(
                condition=models.Q(compare_at_price__isnull=True)
                | models.Q(compare_at_price__gt=models.F("price")),
                name="catalog_variant_compare_above_price",
            ),
            models.CheckConstraint(
                condition=models.Q(condition__in=["brand_new", "refurbished", "used"]),
                name="catalog_variant_condition_known",
            ),
        ]

    def __str__(self):
        return f"{self.sku} {self.label}"

    @property
    def label(self):
        parts = [
            f"{self.ram_gb}GB RAM" if self.ram_gb else "",
            f"{self.storage_gb}GB" if self.storage_gb else "",
            self.colour,
            self.get_condition_display(),
        ]
        return " · ".join(part for part in parts if part)


class ProductImage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="products/", width_field="width", height_field="height")
    thumbnail = models.ImageField(upload_to="products/thumbs/")
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    alt_text = models.CharField(max_length=150)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_primary", "sort_order", "created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["product"],
                condition=models.Q(is_primary=True),
                name="catalog_one_primary_image",
            )
        ]

    def __str__(self):
        return self.alt_text
