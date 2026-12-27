import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test.client import BOUNDARY, MULTIPART_CONTENT, encode_multipart
from PIL import Image

from apps.accounts.models import User
from apps.content.models import StoreSetting

pytestmark = pytest.mark.django_db

SETTINGS = "/api/v1/admin/store-settings/"
LOGO = "/api/v1/admin/store-logo/"
PUBLIC = "/api/v1/storefront/settings/"


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    return tmp_path


@pytest.fixture
def owner(client):
    client.force_login(User.objects.create_superuser("owner@example.com", "x-Passw0rd-1234"))
    return client


def png(name="logo.png"):
    buffer = io.BytesIO()
    Image.new("RGBA", (1200, 300), (0, 0, 0, 0)).save(buffer, "PNG")
    return SimpleUploadedFile(name, buffer.getvalue(), "image/png")


def upload(client, file):
    body = encode_multipart(BOUNDARY, {"image": file})
    return client.put(LOGO, body, content_type=MULTIPART_CONTENT)


def stored(media):
    return list((media / "branding").glob("*"))


def patch(client, data):
    return client.patch(SETTINGS, data, content_type="application/json")


@pytest.mark.parametrize("colour", ["blue", "#12345", "#1558c0;}", "#ffd500", "#ffffff"])
def test_refuses_unreadable_or_malformed_colours(owner, colour):
    assert patch(owner, {"brand_color": colour}).status_code == 400
    assert owner.get(PUBLIC).json()["brand_color"] == ""


def test_colour_is_published_and_can_be_reset(owner):
    assert patch(owner, {"brand_color": "#8a1538"}).status_code == 200
    assert owner.get(PUBLIC).json()["brand_color"] == "#8a1538"

    assert patch(owner, {"brand_color": ""}).status_code == 200
    assert owner.get(PUBLIC).json()["brand_color"] == ""


def test_details_update_cannot_set_the_logo(owner):
    patch(owner, {"logo": "branding/anything.svg", "logo_url": "https://example.com/a.png"})

    assert not StoreSetting.load().logo


def test_logo_is_reencoded_keeping_transparency_then_replaced_and_removed(
    owner, media, django_capture_on_commit_callbacks
):
    with django_capture_on_commit_callbacks(execute=True):
        response = upload(owner, png())
    assert response.status_code == 200
    [first] = stored(media)
    assert response.json()["logo_url"].endswith(first.name)
    assert owner.get(PUBLIC).json()["logo_url"].endswith(first.name)
    with Image.open(first) as image:
        assert (image.format, image.mode, image.size) == ("WEBP", "RGBA", (600, 150))

    with django_capture_on_commit_callbacks(execute=True):
        upload(owner, png())
    [second] = stored(media)
    assert second.name != first.name

    with django_capture_on_commit_callbacks(execute=True):
        assert owner.delete(LOGO).json()["logo_url"] == ""
    assert stored(media) == []


def test_refuses_a_file_that_is_not_a_picture(owner, media):
    file = SimpleUploadedFile("logo.svg", b"<svg onload='alert(1)'/>", "image/svg+xml")

    assert upload(owner, file).status_code == 400
    assert stored(media) == []


def test_staff_without_the_permission_cannot_change_the_logo(client, media):
    client.force_login(User.objects.create_user("s@example.com", "x-Passw0rd-1234", is_staff=True))

    assert upload(client, png()).status_code == 403
    assert client.delete(LOGO).status_code == 403
    assert stored(media) == []
