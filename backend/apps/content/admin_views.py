"""Staff editing of store details, information pages and homepage banners."""

from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import StaffPermission
from apps.auditlog.services import record
from apps.catalog.images import process_upload

from .models import ContentPage, HomepageBanner, StoreSetting
from .serializers import BannerSerializer, ContentPageSerializer, StoreSettingSerializer


class StaffView(APIView):
    permission_classes = [StaffPermission]


def changes(data):
    return {key: str(value)[:200] for key, value in data.items() if key != "sections"}


class StoreSettingsView(StaffView):
    perms = {"GET": "content.view_storesetting", "PATCH": "content.change_storesetting"}

    def get(self, request):
        return Response(StoreSettingSerializer(StoreSetting.load()).data)

    @transaction.atomic
    def patch(self, request):
        setting = locked_settings()
        serializer = StoreSettingSerializer(setting, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record(request.user, "settings.update", setting, changes(serializer.validated_data))
        return Response(serializer.data)


def locked_settings():
    setting, _ = StoreSetting.objects.select_for_update().get_or_create(
        pk=StoreSetting.SINGLETON_ID
    )
    return setting


def replace_logo(user, setting, logo):
    """Save the new logo (or none) and remove the old file once that is committed."""
    old, storage = setting.logo.name, setting.logo.storage
    setting.logo = logo
    setting.save()
    if old:
        transaction.on_commit(lambda: storage.delete(old))
    record(user, "settings.logo", setting, {"logo": setting.logo.name})
    return Response(StoreSettingSerializer(setting).data)


class StoreLogoView(StaffView):
    perms = {"PUT": "content.change_storesetting", "DELETE": "content.change_storesetting"}
    parser_classes = [MultiPartParser]

    @transaction.atomic
    def put(self, request):
        upload = request.FILES.get("image")
        if not upload:
            raise ValidationError({"image": "Choose a picture."})
        _, small = process_upload(upload)
        return replace_logo(request.user, locked_settings(), small)

    @transaction.atomic
    def delete(self, request):
        return replace_logo(request.user, locked_settings(), "")


def page_or_blank(slug):
    if slug not in ContentPage.Slug.values:
        raise Http404
    return ContentPage.objects.filter(pk=slug).first() or ContentPage(
        slug=slug, title=ContentPage.Slug(slug).label
    )


class PageList(StaffView):
    perms = {"GET": "content.view_contentpage"}

    def get(self, request):
        pages = [page_or_blank(slug) for slug in ContentPage.Slug.values]
        return Response(ContentPageSerializer(pages, many=True).data)


class PageDetail(StaffView):
    perms = {"PUT": "content.change_contentpage"}

    @transaction.atomic
    def put(self, request, slug):
        page = page_or_blank(slug)
        serializer = ContentPageSerializer(page, data=request.data)
        serializer.is_valid(raise_exception=True)
        # Approval is never carried over silently: the request must say it.
        page = serializer.save(is_approved=serializer.validated_data.get("is_approved", False))
        record(
            request.user,
            "page.update",
            page,
            {"approved": page.is_approved, "title": page.title},
        )
        return Response(ContentPageSerializer(page).data)


def save_banner(request, banner=None):
    serializer = BannerSerializer(banner, data=request.data, partial=banner is not None)
    serializer.is_valid(raise_exception=True)
    extra = {}
    if upload := request.FILES.get("image"):
        extra["image"], _ = process_upload(upload)
    image = extra.get("image") or (banner.image if banner else None)
    alt = serializer.validated_data.get("image_alt", banner.image_alt if banner else "")
    if image and not alt:
        raise ValidationError({"image_alt": "Describe the picture."})
    old = banner.image.name if banner and "image" in extra else ""
    saved = serializer.save(**extra)
    if old:
        transaction.on_commit(lambda: saved.image.storage.delete(old))
    record(request.user, "banner.save", saved, changes(serializer.validated_data))
    return BannerSerializer(saved).data


class BannerAdminList(StaffView):
    perms = {"GET": "content.view_homepagebanner", "POST": "content.add_homepagebanner"}
    parser_classes = [JSONParser, MultiPartParser]

    def get(self, request):
        return Response(BannerSerializer(HomepageBanner.objects.all(), many=True).data)

    @transaction.atomic
    def post(self, request):
        return Response(save_banner(request), status=status.HTTP_201_CREATED)


class BannerAdminDetail(StaffView):
    perms = {
        "PATCH": "content.change_homepagebanner",
        "DELETE": "content.delete_homepagebanner",
    }
    parser_classes = [JSONParser, MultiPartParser]

    @transaction.atomic
    def patch(self, request, pk):
        banner = get_object_or_404(HomepageBanner.objects.select_for_update(), pk=pk)
        return Response(save_banner(request, banner))

    @transaction.atomic
    def delete(self, request, pk):
        banner = get_object_or_404(HomepageBanner, pk=pk)
        name, storage = banner.image.name, banner.image.storage
        record(request.user, "banner.delete", banner, {"headline": banner.headline})
        banner.delete()
        if name:
            transaction.on_commit(lambda: storage.delete(name))
        return Response(status=status.HTTP_204_NO_CONTENT)
