import io
import re

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.auditlog.models import AuditLog
from apps.catalog.models import Brand, Category, ProductImage

pytestmark = pytest.mark.django_db
PASSWORD = "local-test-only-Passw0rd"
ADMIN = "/api/v1/admin/"
ANY_ID = "00000000-0000-0000-0000-000000000000"

ENDPOINTS = [
    ("get", "categories/"),
    ("post", "categories/"),
    ("patch", f"categories/{ANY_ID}/"),
    ("get", "brands/"),
    ("post", "brands/"),
    ("get", "products/"),
    ("post", "products/"),
    ("get", f"products/{ANY_ID}/"),
    ("patch", f"products/{ANY_ID}/"),
    ("delete", f"products/{ANY_ID}/"),
    ("post", f"products/{ANY_ID}/publish/"),
    ("post", f"products/{ANY_ID}/variants/"),
    ("post", f"products/{ANY_ID}/images/"),
    ("patch", f"variants/{ANY_ID}/"),
    ("patch", f"images/{ANY_ID}/"),
    ("delete", f"images/{ANY_ID}/"),
    ("get", "inventory/"),
    ("patch", f"inventory/{ANY_ID}/"),
]


@pytest.mark.parametrize("method,path", ENDPOINTS)
def test_outsiders_are_refused_everywhere(staff, method, path):
    for client in (APIClient(), staff(None), staff("Catalogue manager", is_staff=False)):
        assert getattr(client, method)(ADMIN + path).status_code == 403


@pytest.mark.parametrize("method,path", ENDPOINTS)
def test_order_manager_can_only_read_products_and_stock(staff, method, path):
    status = getattr(staff("Order manager"), method)(ADMIN + path).status_code

    if method == "get" and path.startswith(("products/", "inventory/")):
        assert status in (200, 404)
    else:
        assert status == 403


def picture(name="p.png", size=(40, 30), fmt="PNG"):
    buffer = io.BytesIO()
    Image.new("RGB", size, "blue").save(buffer, fmt)
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/png")


def test_catalogue_manager_builds_and_publishes_a_product(staff, client):
    api = staff("Catalogue manager")
    brand = api.post(ADMIN + "brands/", {"name": "Acme"}, format="json").json()
    category = Category.objects.get(slug="phones")
    created = api.post(
        ADMIN + "products/",
        {
            "name": "New phone",
            "brand": brand["id"],
            "category": str(category.id),
            "is_published": True,
            "specifications": {"Display": {"Size": "6 inches"}},
        },
        format="json",
    )
    assert created.status_code == 201, created.content
    product = created.json()
    assert product["slug"] == "new-phone"
    assert product["is_published"] is False
    url = f"{ADMIN}products/{product['id']}/"

    assert api.post(url + "publish/", {"publish": True}, format="json").status_code == 400
    variant = api.post(
        url + "variants/",
        {"condition": "brand_new", "price": "1200.50", "opening_quantity": 4},
        format="json",
    )
    assert variant.status_code == 201, variant.content
    assert re.fullmatch(r"PHO-[0-9A-F]{6}-01", variant.json()["sku"])
    assert client.get("/api/v1/catalog/products/new-phone/").status_code == 404

    assert api.post(url + "publish/", {"publish": True}, format="json").status_code == 200
    public = client.get("/api/v1/catalog/products/new-phone/").json()
    assert public["variants"][0]["price"] == "1200.50"

    stock_url = f"{ADMIN}inventory/{variant.json()['id']}/"
    assert api.patch(stock_url, {"quantity_on_hand": 9}, format="json").status_code == 400
    assert (
        api.patch(stock_url, {"quantity_on_hand": -1, "reason": "oops"}, format="json").status_code
        == 400
    )
    changed = api.patch(
        stock_url,
        {"quantity_on_hand": 9, "expected_quantity": 4, "reason": "Recount"},
        format="json",
    )
    assert changed.json()["quantity_on_hand"] == 9
    log = AuditLog.objects.get(action="stock.adjust")
    assert log.summary["before"]["quantity"] == 4
    assert log.summary["reason"] == "Recount"
    assert {"product.create", "variant.create", "product.publish"} <= set(
        AuditLog.objects.values_list("action", flat=True)
    )

    assert api.delete(url).status_code == 204
    assert client.get("/api/v1/catalog/products/new-phone/").status_code == 404


@pytest.mark.parametrize(
    "extra",
    [
        {"price": "0"},
        {"price": "-5"},
        {"compare_at_price": "10"},
        {"opening_quantity": -1},
    ],
)
def test_invalid_variants_are_rejected(staff, make_product, extra):
    product = make_product()
    data = {"condition": "used", "price": "100", **extra}

    response = staff("Catalogue manager").post(
        f"{ADMIN}products/{product.id}/variants/", data, format="json"
    )

    assert response.status_code == 400


def test_bad_specifications_are_rejected(staff, make_product):
    product = make_product()

    response = staff("Catalogue manager").patch(
        f"{ADMIN}products/{product.id}/", {"specifications": {"A": "text"}}, format="json"
    )

    assert response.status_code == 400


def test_upload_is_reencoded_and_removed_cleanly(
    staff, make_product, settings, django_capture_on_commit_callbacks
):
    api, product = staff("Catalogue manager"), make_product()
    url = f"{ADMIN}products/{product.id}/images/"

    first = api.post(url, {"image": picture(size=(2000, 1000)), "alt_text": "Front"})
    second = api.post(url, {"image": picture(), "alt_text": "Back"})
    assert first.status_code == 201, first.content
    assert first.json()["is_primary"] and not second.json()["is_primary"]
    image = ProductImage.objects.get(pk=first.json()["id"])
    assert image.image.name.endswith(".webp")
    assert (image.width, image.height) == (1600, 800)

    with django_capture_on_commit_callbacks(execute=True):
        assert api.delete(f"{ADMIN}images/{image.pk}/").status_code == 204
    assert not (settings.MEDIA_ROOT / image.image.name).exists()
    assert ProductImage.objects.get(pk=second.json()["id"]).is_primary


@pytest.mark.parametrize(
    "upload",
    [
        SimpleUploadedFile("fake.png", b"not an image", content_type="image/png"),
        SimpleUploadedFile("x.svg", b"<svg xmlns='http://www.w3.org/2000/svg'/>"),
        picture("a.gif", fmt="GIF"),
        SimpleUploadedFile("big.png", b"0" * (5 * 1024 * 1024 + 1)),
        picture("huge.png", size=(8000, 6000)),
    ],
    ids=["fake", "svg", "gif", "too-big", "too-many-pixels"],
)
def test_unsafe_uploads_are_rejected(staff, make_product, upload):
    product = make_product()
    upload.seek(0)

    response = staff("Catalogue manager").post(
        f"{ADMIN}products/{product.id}/images/", {"image": upload, "alt_text": "x"}
    )

    assert response.status_code == 400
    assert not ProductImage.objects.exists()


def test_duplicate_brand_slug_is_rejected(staff):
    Brand.objects.create(name="Acme", slug="acme")

    response = staff("Catalogue manager").post(
        ADMIN + "brands/", {"name": "Other", "slug": "acme"}, format="json"
    )

    assert response.status_code == 400


def login(client, email, password=PASSWORD, token=True):
    headers = {}
    if token:
        client.get("/api/v1/auth/csrf/")
        headers["HTTP_X_CSRFTOKEN"] = client.cookies["csrftoken"].value
    return client.post(
        "/api/v1/auth/login/", {"email": email, "password": password}, format="json", **headers
    )


def test_sign_in_and_out_need_a_csrf_token():
    User.objects.create_user("staff@example.com", PASSWORD, is_staff=True)
    User.objects.create_user("buyer@example.com", PASSWORD)

    assert (
        login(APIClient(enforce_csrf_checks=True), "staff@example.com", token=False).status_code
        == 403
    )
    assert login(APIClient(enforce_csrf_checks=True), "buyer@example.com").status_code == 200
    client = APIClient(enforce_csrf_checks=True)
    assert login(client, "staff@example.com").status_code == 200
    assert client.get("/api/v1/auth/me/").json()["email"] == "staff@example.com"
    assert client.post("/api/v1/auth/logout/").status_code == 403
    token = client.cookies["csrftoken"].value
    assert client.post("/api/v1/auth/logout/", HTTP_X_CSRFTOKEN=token).status_code == 204
    assert client.get("/api/v1/auth/me/").status_code == 403


def test_repeated_sign_in_attempts_are_limited():
    client = APIClient()
    codes = [login(client, "nobody@example.com", "wrong").status_code for _ in range(6)]

    assert codes[-1] == 429


def test_the_system_numbers_skus_and_they_cannot_be_changed(staff, make_product):
    product = make_product(variants=[])
    api = staff("Catalogue manager")
    url = f"{ADMIN}products/{product.id}/variants/"
    data = {"sku": "MINE", "condition": "used", "price": "100"}

    first, second = (api.post(url, data, format="json").json() for _ in range(2))

    prefix = f"PHO-{product.id.hex[:6].upper()}-"
    assert [first["sku"], second["sku"]] == [f"{prefix}01", f"{prefix}02"]
    changed = api.patch(f"{ADMIN}variants/{first['id']}/", {"sku": "MINE"}, format="json")
    assert changed.json()["sku"] == first["sku"]
