from django.shortcuts import get_object_or_404
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ContentPage, HomepageBanner, StoreSetting
from .serializers import (
    ContentPageSerializer,
    PublicBannerSerializer,
    PublicStoreSettingSerializer,
)


class PublicStoreSettingView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(PublicStoreSettingSerializer(StoreSetting.load()).data)


class PublicView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]


class ApprovedPageList(PublicView):
    def get(self, request):
        pages = ContentPage.objects.filter(is_approved=True)
        return Response(list(pages.values("slug", "updated_at")))


class ApprovedPage(PublicView):
    def get(self, request, slug):
        page = get_object_or_404(ContentPage, slug=slug, is_approved=True)
        return Response(ContentPageSerializer(page).data)


class BannerList(PublicView):
    def get(self, request):
        return Response(PublicBannerSerializer(HomepageBanner.objects.live(), many=True).data)
