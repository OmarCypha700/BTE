"""A signed-in customer's own details. Every query starts from request.user."""

from django.db import transaction
from rest_framework import generics, serializers
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.orders.regions import REGIONS
from apps.orders.serializers import ghana_phone
from apps.orders.tokens import access_token

from .models import Address, User
from .views import NoStore, profile

MAX_ADDRESSES = 10


class Own(NoStore):
    permission_classes = [IsAuthenticated]


class ProfileSerializer(serializers.Serializer):
    """The email cannot be changed here: nothing yet proves who owns a new one."""

    full_name = serializers.CharField(min_length=2, max_length=120)
    phone = serializers.CharField(max_length=20, allow_blank=True)

    def validate_phone(self, value):
        return ghana_phone(value) if value else ""


class ProfileView(Own, APIView):
    def get(self, request):
        return Response(profile(request.user))

    def patch(self, request):
        serializer = ProfileSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = request.user
        user.first_name = data.get("full_name", user.first_name)
        user.phone_number = data.get("phone", user.phone_number)
        user.save(update_fields=["first_name", "phone_number", "updated_at"])
        return Response(profile(user))


class AddressSerializer(serializers.ModelSerializer):
    region = serializers.ChoiceField(choices=REGIONS)

    class Meta:
        model = Address
        fields = [
            "id",
            "label",
            "full_name",
            "phone",
            "address_line",
            "area",
            "city",
            "region",
            "directions",
            "is_default",
        ]
        read_only_fields = ["id"]
        # The one-default rule is applied by the view, which moves the mark.
        validators = []

    def validate_phone(self, value):
        return ghana_phone(value)


class AddressViews(Own):
    serializer_class = AddressSerializer
    pagination_class = None

    def get_queryset(self):
        # Another customer's address is simply not found.
        return Address.objects.filter(user=self.request.user)

    def _save(self, serializer, **extra):
        with transaction.atomic():
            # One change at a time per customer, so the limit and default hold.
            User.objects.select_for_update().get(pk=self.request.user.pk)
            creating = serializer.instance is None
            if creating and self.get_queryset().count() >= MAX_ADDRESSES:
                raise ValidationError(f"You can save up to {MAX_ADDRESSES} addresses.")
            if serializer.validated_data.get("is_default"):
                self.get_queryset().update(is_default=False)
            serializer.save(**extra)


class AddressList(AddressViews, generics.ListCreateAPIView):
    def perform_create(self, serializer):
        self._save(serializer, user=self.request.user)


class AddressDetail(AddressViews, generics.RetrieveUpdateDestroyAPIView):
    http_method_names = ["get", "patch", "delete", "options"]

    def perform_update(self, serializer):
        self._save(serializer)


class AccountOrderSerializer(serializers.ModelSerializer):
    # Opens the order page, where payment and details already work for guests.
    access_token = serializers.SerializerMethodField()

    def get_access_token(self, order):
        return access_token(order)

    class Meta:
        model = Order
        fields = [
            "reference",
            "created_at",
            "status",
            "payment_status",
            "grand_total",
            "access_token",
        ]


class Pages(PageNumberPagination):
    page_size = 10


class AccountOrderList(Own, generics.ListAPIView):
    serializer_class = AccountOrderSerializer
    pagination_class = Pages

    def get_queryset(self):
        return Order.objects.filter(customer=self.request.user).order_by("-created_at", "id")
