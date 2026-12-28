import io

import pytest
from django.contrib.auth.models import Group
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.auditlog.models import AuditLog
from apps.catalog.models import Category

pytestmark = pytest.mark.django_db
LIST = "/api/v1/admin/categories/"


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    call_command("setup_roles", verbosity=0)
    return tmp_path


def client(role):
    user = User.objects.create_user(f"{role.split()[0].lower()}@example.com", "x", is_staff=True)
    user.groups.add(Group.objects.get(name=role))
    api = APIClient()
    api.force_authenticate(user)
    return api


def picture(name="p.png"):
    buffer = io.BytesIO()
    Image.new("RGB", (900, 700), "blue").save(buffer, "PNG")
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/png")


def files(media):
    return sorted(path.name for path in (media / "categories").glob("*"))


def test_add_replace_keep_and_remove(media, django_capture_on_commit_callbacks):
    staff = client("Catalogue manager")
    body = {"name": "Watches", "is_active": "true", "image": picture()}
    with django_capture_on_commit_callbacks(execute=True):
        created = staff.post(LIST, body, format="multipart")
    assert created.status_code == 201
    assert created.json()["is_active"] is True
    url = created.json()["image_url"]
    assert url.startswith("/media/categories/") and url.endswith(".webp")
    public = APIClient().get("/api/v1/catalog/categories/").json()
    assert next(row for row in public if row["slug"] == "watches")["image_url"] == url

    one = f"{LIST}{created.json()['id']}/"
    with django_capture_on_commit_callbacks(execute=True):
        renamed = staff.patch(one, {"name": "Smart watches"}, format="json")
    assert renamed.json()["image_url"] == url
    with django_capture_on_commit_callbacks(execute=True):
        replaced = staff.patch(one, {"image": picture()}, format="multipart")
    assert replaced.json()["image_url"] != url
    assert len(files(media)) == 1

    with django_capture_on_commit_callbacks(execute=True):
        removed = staff.patch(one, {"remove_image": True}, format="json")
    assert removed.json()["image_url"] == ""
    assert files(media) == []
    assert AuditLog.objects.filter(action="category.update").count() == 3


def test_bad_file_is_refused_and_nothing_changes(media):
    staff = client("Catalogue manager")
    bad = SimpleUploadedFile("p.png", b"<svg onload=alert(1)>", content_type="image/png")
    response = staff.post(
        LIST, {"name": "Bad", "is_active": "true", "image": bad}, format="multipart"
    )
    assert response.status_code == 400
    assert not Category.objects.filter(name="Bad").exists()


def test_other_roles_cannot_change_pictures(media):
    category = Category.objects.create(name="Audio", slug="audio")
    staff = client("Order manager")
    response = staff.patch(f"{LIST}{category.pk}/", {"image": picture()}, format="multipart")
    assert response.status_code == 403
    assert files(media) == []
