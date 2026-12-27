import re

from rest_framework import serializers

from .models import ContentPage, HomepageBanner, StoreSetting

SOCIAL_FIELDS = {
    "facebook_url": "Facebook",
    "instagram_url": "Instagram",
    "x_url": "X",
    "tiktok_url": "TikTok",
}
CLAIM_FIELDS = {
    "genuine_products_approved": "genuine_products",
    "warranty_support_approved": "warranty_support",
    "delivery_options_approved": "delivery_options",
    "secure_checkout_approved": "secure_checkout",
}


class PublicStoreSettingSerializer(serializers.ModelSerializer):
    """Explicit allow-list: a new model field stays private until added here."""

    social_links = serializers.SerializerMethodField()
    approved_claims = serializers.SerializerMethodField()
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = StoreSetting
        fields = [
            "store_name",
            "tagline",
            "description",
            "announcement",
            "brand_color",
            "logo_url",
            "phone",
            "whatsapp_number",
            "email",
            "address",
            "social_links",
            "approved_claims",
        ]

    def get_logo_url(self, obj):
        return obj.logo.url if obj.logo else ""

    def get_social_links(self, obj):
        return [
            {"label": label, "url": getattr(obj, field)}
            for field, label in SOCIAL_FIELDS.items()
            if getattr(obj, field)
        ]

    def get_approved_claims(self, obj):
        return [claim for field, claim in CLAIM_FIELDS.items() if getattr(obj, field)]


INTERNAL_PATH = re.compile(r"^/(?![/\\])[A-Za-z0-9/_\-?=&.%#]*$")


class StoreSettingSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = StoreSetting
        # The logo is only set through its own endpoint, which re-encodes the upload.
        exclude = ["id", "logo"]
        read_only_fields = ["updated_at"]

    def get_logo_url(self, obj):
        return obj.logo.url if obj.logo else ""


class SectionSerializer(serializers.Serializer):
    heading = serializers.CharField(max_length=200)
    text = serializers.CharField(max_length=5000)


class ContentPageSerializer(serializers.ModelSerializer):
    sections = SectionSerializer(many=True, max_length=40)

    class Meta:
        model = ContentPage
        fields = ["slug", "title", "sections", "is_approved", "updated_at"]
        read_only_fields = ["slug", "updated_at"]

    def validate(self, attrs):
        if attrs.get("is_approved") and not attrs.get("sections"):
            raise serializers.ValidationError({"sections": "Add the text before approving it."})
        return attrs


class BannerSerializer(serializers.ModelSerializer):
    """Staff view. The upload is re-encoded by the view, never stored as sent."""

    image_url = serializers.SerializerMethodField()

    class Meta:
        model = HomepageBanner
        fields = [
            "id",
            "headline",
            "copy",
            "cta_label",
            "cta_path",
            "image_url",
            "image_alt",
            "starts_at",
            "ends_at",
            "is_active",
            "sort_order",
        ]
        read_only_fields = ["id"]

    def get_image_url(self, banner):
        return banner.image.url if banner.image else ""

    def validate_cta_path(self, value):
        if value and not INTERNAL_PATH.match(value):
            raise serializers.ValidationError("Use a page on this site, such as /phones.")
        return value

    def validate(self, attrs):
        def value(name):
            return attrs.get(name, getattr(self.instance, name, None))

        if value("starts_at") and value("ends_at") and value("ends_at") <= value("starts_at"):
            raise serializers.ValidationError({"ends_at": "End after the start."})
        if bool(value("cta_label")) != bool(value("cta_path")):
            raise serializers.ValidationError(
                {"cta_path": "Give the button both a label and a page, or neither."}
            )
        return attrs


class PublicBannerSerializer(BannerSerializer):
    class Meta(BannerSerializer.Meta):
        fields = ["id", "headline", "copy", "cta_label", "cta_path", "image_url", "image_alt"]
