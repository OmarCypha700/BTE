import pytest
from django.db import IntegrityError

from apps.accounts.models import User
from apps.content.models import StoreSetting

pytestmark = pytest.mark.django_db

URL = "/api/v1/storefront/settings/"
PASSWORD = "local-test-only-Passw0rd"


def test_returns_blank_defaults_without_writing(client):
    response = client.get(URL)

    assert response.status_code == 200
    body = response.json()
    assert body["store_name"] == ""
    assert body["social_links"] == []
    assert body["approved_claims"] == []
    assert StoreSetting.objects.count() == 0


def test_exposes_only_listed_fields(client):
    StoreSetting.objects.create(store_name="Sample Store")

    assert set(client.get(URL).json()) == {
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
    }


def test_publishes_only_approved_claims_and_filled_social_links(client):
    StoreSetting.objects.create(
        warranty_support_approved=True, instagram_url="https://example.com/store"
    )

    body = client.get(URL).json()

    assert body["approved_claims"] == ["warranty_support"]
    assert body["social_links"] == [{"label": "Instagram", "url": "https://example.com/store"}]


def test_cannot_be_written_through_the_public_api(client):
    assert client.post(URL, {"store_name": "Changed"}).status_code == 405


def test_database_allows_only_one_row():
    StoreSetting.objects.create()

    with pytest.raises(IntegrityError):
        StoreSetting.objects.bulk_create([StoreSetting(id=2)])


def test_non_superuser_staff_cannot_open_settings_admin(client):
    staff = User.objects.create_user("staff@example.com", PASSWORD, is_staff=True)
    client.force_login(staff)

    assert client.get("/django-admin/content/storesetting/add/").status_code == 403


def test_superuser_can_add_once_and_never_delete(client):
    owner = User.objects.create_superuser("owner@example.com", PASSWORD)
    client.force_login(owner)
    add_url = "/django-admin/content/storesetting/add/"

    assert client.get(add_url).status_code == 200
    StoreSetting.objects.create()
    assert client.get(add_url).status_code == 403
    assert client.get("/django-admin/content/storesetting/1/delete/").status_code == 403
