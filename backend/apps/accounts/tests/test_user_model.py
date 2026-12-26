import pytest
from django.contrib.auth import authenticate
from django.db import IntegrityError

from apps.accounts.models import User

pytestmark = pytest.mark.django_db

PASSWORD = "local-test-only-Passw0rd"


def test_user_is_created_with_normalised_email_and_no_staff_access():
    user = User.objects.create_user("  Buyer@Example.COM ", PASSWORD)

    assert user.email == "buyer@example.com"
    assert user.password.startswith("argon2")
    assert not user.is_staff
    assert not user.is_superuser


def test_login_ignores_email_case():
    user = User.objects.create_user("buyer@example.com", PASSWORD)

    assert authenticate(username="BUYER@example.com", password=PASSWORD) == user


def test_database_rejects_emails_differing_only_by_case():
    User.objects.create_user("buyer@example.com", PASSWORD)

    with pytest.raises(IntegrityError):
        User.objects.bulk_create([User(email="Buyer@example.com")])


def test_superuser_cannot_be_created_without_staff_access():
    with pytest.raises(ValueError):
        User.objects.create_superuser("owner@example.com", PASSWORD, is_staff=False)
