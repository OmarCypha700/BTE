import re
import uuid

from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


def validate_brand_color(value):
    """A #rrggbb colour dark enough to read: it carries white text and is used for links."""
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
        raise ValidationError("Use a colour code such as #1558c0.")
    channels = (int(value[i : i + 2], 16) / 255 for i in (1, 3, 5))
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
    # WCAG AA: a contrast of at least 4.5 to 1 against white.
    if 1.05 / (luminance + 0.05) < 4.5:
        raise ValidationError("This colour is too light to read with white. Choose a darker one.")


class StoreSetting(models.Model):
    """The single row of public, non-secret store details. Never put credentials here."""

    SINGLETON_ID = 1

    id = models.PositiveSmallIntegerField(primary_key=True, default=SINGLETON_ID, editable=False)
    store_name = models.CharField(max_length=80, blank=True)
    tagline = models.CharField(max_length=120, blank=True)
    description = models.CharField(max_length=300, blank=True)
    announcement = models.CharField(max_length=140, blank=True)

    # Blank means the built-in blue and the store name in text.
    brand_color = models.CharField(max_length=7, blank=True, validators=[validate_brand_color])
    logo = models.ImageField(upload_to="branding/", blank=True)

    phone = models.CharField(max_length=20, blank=True)
    whatsapp_number = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    address = models.CharField(max_length=200, blank=True)

    facebook_url = models.URLField(blank=True)
    instagram_url = models.URLField(blank=True)
    x_url = models.URLField("X (Twitter) URL", blank=True)
    tiktok_url = models.URLField("TikTok URL", blank=True)

    # A trust claim is published only after the business confirms it can back it up.
    genuine_products_approved = models.BooleanField(default=False)
    warranty_support_approved = models.BooleanField(default=False)
    delivery_options_approved = models.BooleanField(default=False)
    secure_checkout_approved = models.BooleanField(default=False)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "store settings"
        verbose_name_plural = "store settings"
        constraints = [
            models.CheckConstraint(condition=models.Q(id=1), name="content_storesetting_single"),
        ]

    def __str__(self):
        return self.store_name or "Store settings"

    @classmethod
    def load(cls):
        """The saved row, or unsaved blank defaults. Never writes."""
        return cls.objects.filter(pk=cls.SINGLETON_ID).first() or cls()


class ContentPage(models.Model):
    """An information page written by the business. Unapproved text is never public."""

    class Slug(models.TextChoices):
        ABOUT = "about", "About us"
        FAQS = "faqs", "Frequently asked questions"
        DELIVERY = "delivery", "Delivery"
        WARRANTY = "warranty", "Warranty"
        RETURNS = "returns", "Returns"
        PRIVACY = "privacy", "Privacy"

    slug = models.CharField(max_length=20, primary_key=True, choices=Slug.choices)
    title = models.CharField(max_length=100)
    # [{"heading": str, "text": str}], shown as plain text. For FAQs: question and answer.
    sections = models.JSONField(default=list, blank=True)
    is_approved = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title


class BannerQuerySet(models.QuerySet):
    def live(self):
        now = timezone.now()
        return self.filter(
            models.Q(starts_at__isnull=True) | models.Q(starts_at__lte=now),
            models.Q(ends_at__isnull=True) | models.Q(ends_at__gt=now),
            is_active=True,
        )


class HomepageBanner(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    headline = models.CharField(max_length=80)
    copy = models.CharField(max_length=200, blank=True)
    cta_label = models.CharField(max_length=30, blank=True)
    cta_path = models.CharField(max_length=200, blank=True)
    image = models.ImageField(upload_to="banners/", blank=True)
    image_alt = models.CharField(max_length=150, blank=True)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=False)
    sort_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = BannerQuerySet.as_manager()

    class Meta:
        ordering = ["sort_order", "created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(starts_at__isnull=True)
                | models.Q(ends_at__isnull=True)
                | models.Q(ends_at__gt=models.F("starts_at")),
                name="content_banner_dates_in_order",
            ),
        ]

    def __str__(self):
        return self.headline
