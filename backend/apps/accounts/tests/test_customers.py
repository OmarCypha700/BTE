import re
import uuid

import pytest
from django.urls import get_resolver
from rest_framework.test import APIClient

from apps.accounts.models import Address, User
from apps.orders.models import Order
from apps.orders.tests.conftest import checkout, method, variant_with  # noqa: F401

pytestmark = pytest.mark.django_db

PASSWORD = "customer-test-Passw0rd"
ADDRESS = {
    "full_name": "Ama Test",
    "phone": "024 123 4567",
    "address_line": "1 Test Street",
    "area": "Osu",
    "city": "Accra",
    "region": "Greater Accra",
}


def customer(email="ama@example.com"):
    user = User.objects.create_user(email, PASSWORD, first_name="Ama")
    client = APIClient()
    client.force_login(user)
    return user, client


def csrf_client():
    client = APIClient(enforce_csrf_checks=True)
    client.get("/api/v1/auth/csrf/")
    client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    return client


def register(client, **changes):
    body = {"full_name": "Ama Test", "email": "Ama@Example.com", "password": PASSWORD, **changes}
    return client.post("/api/v1/auth/register/", body, format="json")


def test_registering_signs_in_a_customer_and_ignores_role_fields():
    client = csrf_client()

    response = register(client, is_staff=True, is_superuser=True)

    assert response.status_code == 201
    user = User.objects.get()
    assert (user.email, user.is_staff, user.is_superuser) == ("ama@example.com", False, False)
    assert client.get("/api/v1/auth/me/").json()["full_name"] == "Ama Test"


def test_registering_refuses_a_missing_token_a_weak_password_and_a_used_email():
    assert register(APIClient(enforce_csrf_checks=True)).status_code == 403
    assert register(csrf_client(), password="12345678").status_code == 400
    assert register(csrf_client()).status_code == 201
    assert register(csrf_client()).json()["error"]["code"] == "ACCOUNT_EXISTS"


def staff_routes():
    def walk(patterns, prefix=""):
        for item in patterns:
            route = prefix + str(item.pattern)
            if hasattr(item, "url_patterns"):
                yield from walk(item.url_patterns, route)
            elif route.startswith("api/v1/admin/"):
                yield "/" + re.sub(r"<(uuid):\w+>", str(uuid.uuid4()), route).replace(
                    "<slug:slug>", "about"
                )

    return list(walk(get_resolver().url_patterns))


def test_a_customer_is_refused_by_every_staff_endpoint():
    _, client = customer()
    routes = staff_routes()
    assert len(routes) > 15

    for url in routes:
        for send in (client.get, client.post, client.patch, client.put, client.delete):
            assert send(url).status_code in (403, 405), url


def test_addresses_are_private_and_keep_one_default():
    _, ama = customer()
    _, kofi = customer("kofi@example.com")
    url = "/api/v1/account/addresses/"

    first = ama.post(url, {**ADDRESS, "is_default": True}, format="json").json()
    second = ama.post(url, {**ADDRESS, "is_default": True}, format="json").json()

    assert first["phone"] == "+233241234567"
    assert [a["id"] for a in ama.get(url).json() if a["is_default"]] == [second["id"]]
    assert kofi.get(url).json() == []
    for send in (kofi.get, kofi.patch, kofi.delete):
        assert send(f"{url}{first['id']}/").status_code == 404
    assert APIClient().get(url).status_code == 403
    assert Address.objects.count() == 2


def test_an_owner_can_move_the_default_and_delete():
    _, client = customer()
    url = "/api/v1/account/addresses/"
    first = client.post(url, {**ADDRESS, "is_default": True}, format="json").json()
    second = client.post(url, ADDRESS, format="json").json()

    changed = client.patch(f"{url}{second['id']}/", {"is_default": True}, format="json")

    assert changed.status_code == 200
    assert [a["id"] for a in client.get(url).json() if a["is_default"]] == [second["id"]]
    assert client.delete(f"{url}{first['id']}/").status_code == 204
    assert [a["id"] for a in client.get(url).json()] == [second["id"]]


def test_only_ten_addresses_can_be_saved():
    _, client = customer()
    url = "/api/v1/account/addresses/"
    codes = [client.post(url, ADDRESS, format="json").status_code for _ in range(11)]

    assert codes == [201] * 10 + [400]


def test_orders_belong_only_to_the_customer_who_was_signed_in(checkout, variant_with):  # noqa: F811
    ama, ama_client = customer()
    _, kofi_client = customer("kofi@example.com")
    variant = variant_with()

    def place(client, phone):
        data = checkout((variant, 1), phone=phone)
        data["email"] = "ama@example.com"
        return client.post(
            "/api/v1/checkout/", data, format="json", headers={"Idempotency-Key": str(uuid.uuid4())}
        )

    mine = place(ama_client, "0240000001")
    guest = place(APIClient(enforce_csrf_checks=True), "0240000002")

    assert (mine.status_code, guest.status_code) == (201, 201), (mine.json(), guest.json())
    assert Order.objects.get(reference=guest.json()["order"]["reference"]).customer is None
    [listed] = ama_client.get("/api/v1/account/orders/").json()["results"]
    assert listed["reference"] == mine.json()["order"]["reference"]
    opened = APIClient().get(
        f"/api/v1/orders/{listed['reference']}/",
        headers={"X-Order-Token": listed["access_token"]},
    )
    assert opened.status_code == 200
    assert kofi_client.get("/api/v1/account/orders/").json()["results"] == []


def test_a_signed_in_checkout_needs_the_csrf_token():
    user = User.objects.create_user("ama@example.com", PASSWORD)
    client = APIClient(enforce_csrf_checks=True)
    client.force_login(user)

    response = client.post("/api/v1/checkout/", {}, format="json")

    assert response.status_code == 403


def reset_link(mailoutbox):
    return re.search(r"#uid=([\w-]+)&token=([\w-]+)", mailoutbox[-1].body).groups()


def test_a_reset_link_works_once_and_ends_old_sessions(mailoutbox):
    _, old_session = customer()
    client = csrf_client()

    known = client.post("/api/v1/auth/password-reset/", {"email": "AMA@example.com"})
    unknown = client.post("/api/v1/auth/password-reset/", {"email": "nobody@example.com"})

    assert (known.status_code, unknown.status_code, len(mailoutbox)) == (204, 204, 1)
    uid, token = reset_link(mailoutbox)
    body = {"uid": uid, "token": token, "password": "another-test-Passw0rd"}
    url = "/api/v1/auth/password-reset/confirm/"
    assert client.post(url, body, format="json").status_code == 204
    assert client.post(url, body, format="json").json()["error"]["code"] == "RESET_LINK_INVALID"
    assert old_session.get("/api/v1/auth/me/").status_code == 403
    assert User.objects.get().check_password("another-test-Passw0rd")


@pytest.mark.parametrize("uid", ["x", "bm90LWEtdXVpZA"])
def test_a_broken_reset_link_is_refused(uid):
    response = csrf_client().post(
        "/api/v1/auth/password-reset/confirm/",
        {"uid": uid, "token": "a-b", "password": PASSWORD},
        format="json",
    )

    assert response.status_code == 400


def test_staff_get_no_reset_link_and_reset_is_off_without_email(mailoutbox, settings):
    User.objects.create_user("staff@example.com", PASSWORD, is_staff=True)
    client = csrf_client()
    url = "/api/v1/auth/password-reset/"

    assert client.post(url, {"email": "staff@example.com"}).status_code == 204
    assert not mailoutbox
    settings.EMAIL_BACKEND = "django.core.mail.backends.dummy.EmailBackend"
    assert client.post(url, {"email": "a@example.com"}).status_code == 409
    assert client.get("/api/v1/auth/session/").json() == {"user": None, "password_reset": False}


def test_changing_the_password_needs_the_old_one_and_ends_other_sessions():
    user, here = customer()
    there = APIClient()
    there.force_login(user)
    url = "/api/v1/auth/password/"
    body = {"current_password": "wrong", "password": "another-test-Passw0rd"}

    assert here.post(url, body, format="json").status_code == 400
    body["current_password"] = PASSWORD
    assert here.post(url, body, format="json").status_code == 204
    assert here.get("/api/v1/auth/me/").status_code == 200
    assert there.get("/api/v1/auth/me/").status_code == 403


def test_the_profile_cannot_change_email_or_status():
    user, client = customer()

    response = client.patch(
        "/api/v1/account/profile/",
        {"full_name": "Ama Mensah", "email": "other@example.com", "is_staff": True},
        format="json",
    )

    assert response.status_code == 200
    user.refresh_from_db()
    assert (user.first_name, user.email, user.is_staff) == ("Ama Mensah", "ama@example.com", False)
