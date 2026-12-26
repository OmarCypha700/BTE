import pytest

from apps.accounts.models import User

URL = "/django-admin/login/"
PASSWORD = "admin-login-test-Passw0rd"


@pytest.fixture
def admin_user(db):
    return User.objects.create_user("owner@example.com", PASSWORD, is_staff=True)


def attempt(client, password, email="owner@example.com"):
    return client.post(URL, {"username": email, "password": password, "next": "/django-admin/"})


def test_correct_password_still_signs_in(client, admin_user):
    assert attempt(client, PASSWORD).status_code == 302


def test_repeated_guesses_are_blocked_even_with_the_right_password(client, admin_user):
    codes = [attempt(client, "wrong").status_code for _ in range(5)]

    assert codes == [200] * 5
    assert attempt(client, PASSWORD).status_code == 429


def test_admin_and_api_share_the_limit(client, admin_user):
    for _ in range(5):
        attempt(client, "wrong")

    response = client.post(
        "/api/v1/auth/login/",
        {"email": "owner@example.com", "password": PASSWORD},
        content_type="application/json",
    )

    assert response.status_code == 429
