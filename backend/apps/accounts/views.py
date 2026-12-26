"""Sign-up, sign-in and password reset. Session cookies with CSRF protection."""

import logging

from django.conf import settings
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils.decorators import method_decorator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.errors import ApiProblem

from .models import User
from .throttles import (
    LoginEmailThrottle,
    LoginIPThrottle,
    RegisterThrottle,
    ResetEmailThrottle,
    ResetIPThrottle,
)

log = logging.getLogger(__name__)


def profile(user):
    return {
        "email": user.email,
        "full_name": user.first_name,
        "phone": user.phone_number,
        "is_staff": user.is_staff,
        "permissions": sorted(user.get_all_permissions()),
    }


def check_password_rules(password, user, field="password"):
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise ValidationError({field: error.messages}) from None


def reset_available():
    """False until an email provider is configured, so no one waits for a link."""
    return not settings.EMAIL_BACKEND.endswith("dummy.EmailBackend")


class NoStore:
    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "no-store"
        return response


# DRF only checks CSRF for signed-in users, so these must ask for it.
@method_decorator(csrf_protect, name="dispatch")
class AnonymousView(NoStore, APIView):
    authentication_classes = []
    permission_classes = [AllowAny]


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(status=204)


class SessionView(NoStore, APIView):
    """Who is signed in, if anyone, and whether passwords can be reset. Never an error."""

    permission_classes = [AllowAny]

    def get(self, request):
        user = request.user
        return Response(
            {
                "user": profile(user) if user.is_authenticated else None,
                "password_reset": reset_available(),
            }
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class LoginView(AnonymousView):
    throttle_classes = [LoginEmailThrottle, LoginIPThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request._request,
            username=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
        )
        # One message for every failure, including a disabled account.
        if user is None:
            raise AuthenticationFailed("The email or password is not correct.")
        login(request._request, user)
        return Response(profile(user))


class RegisterSerializer(serializers.Serializer):
    """Only these fields are read: a request can never choose roles or staff status."""

    full_name = serializers.CharField(min_length=2, max_length=120)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class RegisterView(AnonymousView):
    throttle_classes = [RegisterThrottle]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        email = data["email"].strip().lower()
        check_password_rules(data["password"], User(email=email, first_name=data["full_name"]))
        taken = ApiProblem(
            409,
            "ACCOUNT_EXISTS",
            "An account with this email already exists. Sign in or reset the password.",
        )
        if User.objects.filter(email__iexact=email).exists():
            raise taken
        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    email, data["password"], first_name=data["full_name"]
                )
        except IntegrityError:
            raise taken from None
        login(request._request, user)
        return Response(profile(user), status=201)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request._request)
        return Response(status=204)


class MeView(NoStore, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(profile(request.user))


def _resettable(users):
    # Staff passwords are reset by an administrator, not by whoever reads their email.
    return users.filter(is_active=True, is_staff=False, is_superuser=False)


class ResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class ResetRequestView(AnonymousView):
    throttle_classes = [ResetEmailThrottle, ResetIPThrottle]

    def post(self, request):
        if not reset_available():
            raise ApiProblem(409, "RESET_UNAVAILABLE", "Password reset is not available yet.")
        serializer = ResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = _resettable(User.objects.filter(email__iexact=email)).first()
        if user and user.has_usable_password():
            self.send_link(user)
        # The same answer whether or not there is an account.
        return Response(status=204)

    def send_link(self, user):
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        # After "#", so the token reaches no server log.
        link = f"{settings.SITE_URL}/account/reset#uid={uid}&token={token}"
        try:
            send_mail(
                "Reset your password",
                "Use this link within one hour to choose a new password:\n"
                f"{link}\n\nIf you did not ask for this, ignore this message.\n",
                None,
                [user.email],
            )
        except Exception:
            log.exception("Could not send a password reset email.")


class ResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=100)
    token = serializers.CharField(max_length=100)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class ResetConfirmView(AnonymousView):
    throttle_classes = [ResetIPThrottle]

    def post(self, request):
        serializer = ResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            pk = urlsafe_base64_decode(data["uid"]).decode()
            user = _resettable(User.objects.filter(pk=pk)).first()
        except (ValueError, DjangoValidationError):
            user = None
        if user is None or not default_token_generator.check_token(user, data["token"]):
            raise ApiProblem(
                400, "RESET_LINK_INVALID", "This link has expired or was already used."
            )
        check_password_rules(data["password"], user)
        # A new password ends every existing session and voids the link.
        user.set_password(data["password"])
        user.save(update_fields=["password", "updated_at"])
        return Response(status=204)


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(max_length=128, trim_whitespace=False)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class PasswordChangeView(NoStore, APIView):
    permission_classes = [IsAuthenticated]
    # Guessing the current password from a borrowed session is limited too.
    throttle_classes = [RegisterThrottle]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = request.user
        if not user.check_password(data["current_password"]):
            raise ValidationError({"current_password": ["That is not your current password."]})
        check_password_rules(data["password"], user)
        user.set_password(data["password"])
        user.save(update_fields=["password", "updated_at"])
        # Other sessions end; this one stays signed in.
        update_session_auth_hash(request._request, user)
        return Response(status=204)
