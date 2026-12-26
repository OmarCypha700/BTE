from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.auditlog.models import AuditLog
from apps.catalog.tests.test_staff_api import picture
from apps.content.models import ContentPage, HomepageBanner

pytestmark = pytest.mark.django_db

PAGE = {"title": "Returns", "sections": [{"heading": "Test heading", "text": "Test text"}]}


def test_only_approved_text_is_public(staff):
    admin, public = staff("Store administrator"), APIClient()
    url = "/api/v1/storefront/pages/returns/"

    assert admin.put("/api/v1/admin/pages/returns/", PAGE, format="json").status_code == 200
    assert public.get(url).status_code == 404
    admin.put("/api/v1/admin/pages/returns/", {**PAGE, "is_approved": True}, format="json")
    assert public.get(url).json()["sections"] == PAGE["sections"]
    assert [p["slug"] for p in public.get("/api/v1/storefront/pages/").json()] == ["returns"]
    # A later edit that does not repeat the approval takes the page down.
    admin.put("/api/v1/admin/pages/returns/", PAGE, format="json")
    assert public.get(url).status_code == 404


def test_an_empty_page_cannot_be_approved_and_unknown_pages_do_not_exist(staff):
    admin = staff("Store administrator")
    empty = {"title": "About", "sections": [], "is_approved": True}

    assert admin.put("/api/v1/admin/pages/about/", empty, format="json").status_code == 400
    assert admin.put("/api/v1/admin/pages/terms/", PAGE, format="json").status_code == 404
    assert len(admin.get("/api/v1/admin/pages/").json()) == len(ContentPage.Slug.values)


def test_store_details_can_be_saved_before_any_row_exists(staff):
    admin = staff("Store administrator")

    response = admin.patch(
        "/api/v1/admin/store-settings/",
        {"store_name": "Test Store", "whatsapp_number": "024 123 4567"},
        format="json",
    )

    assert response.status_code == 200
    public = APIClient().get("/api/v1/storefront/settings/").json()
    assert public["store_name"] == "Test Store"
    assert AuditLog.objects.filter(action="settings.update").exists()


@pytest.mark.parametrize("role", ["Order manager", "Catalogue manager", None])
def test_other_roles_cannot_edit_content(staff, role):
    client = staff(role)

    for url in ("store-settings", "pages", "banners"):
        assert client.get(f"/api/v1/admin/{url}/").status_code == 403


@pytest.mark.parametrize(
    "path", ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)"]
)
def test_banner_buttons_stay_on_this_site(staff, path):
    response = staff("Store administrator").post(
        "/api/v1/admin/banners/",
        {"headline": "Test", "cta_label": "Go", "cta_path": path},
        format="json",
    )

    assert response.status_code == 400, path


def test_only_active_banners_inside_their_dates_are_shown():
    now = timezone.now()
    day = timedelta(days=1)
    for headline, fields in {
        "live": {},
        "off": {"is_active": False},
        "later": {"starts_at": now + day},
        "over": {"ends_at": now - day},
    }.items():
        HomepageBanner.objects.create(headline=headline, **{"is_active": True, **fields})

    shown = APIClient().get("/api/v1/storefront/banners/").json()

    assert [b["headline"] for b in shown] == ["live"]


def test_a_banner_picture_is_reencoded_described_and_removed(
    staff, settings, django_capture_on_commit_callbacks
):
    admin = staff("Store administrator")
    url = "/api/v1/admin/banners/"

    missing = admin.post(url, {"headline": "Test", "image": picture()}, format="multipart")
    made = admin.post(
        url, {"headline": "Test", "image": picture(), "image_alt": "A test"}, format="multipart"
    )

    assert missing.status_code == 400
    assert made.json()["image_url"].endswith(".webp")
    stored = settings.MEDIA_ROOT / HomepageBanner.objects.get().image.name
    with django_capture_on_commit_callbacks(execute=True):
        assert admin.delete(f"{url}{made.json()['id']}/").status_code == 204
    assert not stored.exists()


def test_the_sitemap_leaves_out_sample_products(make_product):
    real = make_product(name="Real phone")
    sample = make_product(name="Sample phone")
    type(sample).objects.filter(pk=sample.pk).update(is_demo=True)

    data = APIClient().get("/api/v1/catalog/sitemap/").json()

    assert [p["slug"] for p in data["products"]] == [real.slug]
