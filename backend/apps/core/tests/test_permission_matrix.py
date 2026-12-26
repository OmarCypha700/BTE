"""Every staff URL, found from the URL table, refuses the public and customers."""

import uuid

import pytest
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.core.management import call_command
from django.urls import URLPattern, URLResolver, get_resolver
from rest_framework.test import APIClient, APIRequestFactory

from apps.accounts.models import User
from apps.accounts.throttles import LoginIPThrottle

pytestmark = pytest.mark.django_db

METHODS = ["get", "post", "put", "patch", "delete"]


def admin_paths(patterns=None, prefix=""):
    for entry in patterns if patterns is not None else get_resolver().url_patterns:
        route = prefix + str(entry.pattern)
        if isinstance(entry, URLResolver):
            yield from admin_paths(entry.url_patterns, route)
        elif isinstance(entry, URLPattern) and route.startswith("api/v1/admin/"):
            yield route, entry.callback.view_class


def concrete(route):
    values = {"uuid": str(uuid.uuid4()), "int": "1", "slug": "about", "str": "about"}
    parts = []
    for part in route.split("/"):
        if part.startswith("<"):
            part = values[part[1:].split(":")[0]]
        parts.append(part)
    return "/" + "/".join(parts)


PATHS = sorted(admin_paths(), key=lambda item: item[0])


def test_the_url_table_has_staff_routes():
    assert len(PATHS) > 15


@pytest.mark.parametrize("who", ["anonymous", "customer", "staff without a role"])
def test_outsiders_are_refused_everywhere(who):
    cache.clear()
    client = APIClient()
    if who != "anonymous":
        user = User.objects.create_user(
            email="outsider@example.com",
            password="x-Test-passw0rd",
            is_staff=who == "staff without a role",
        )
        client.force_authenticate(user)
    for route, _ in PATHS:
        for method in METHODS:
            status = getattr(client, method)(concrete(route)).status_code
            assert status in {403, 405}, f"{who}: {method.upper()} {route} gave {status}"


@pytest.mark.parametrize("role", ["Store administrator", "Catalogue manager", "Order manager"])
def test_each_role_gets_only_what_its_permissions_name(role):
    call_command("setup_roles", verbosity=0)
    user = User.objects.create_user(
        email="s@example.com", password="x-Test-passw0rd", is_staff=True
    )
    user.groups.add(Group.objects.get(name=role))
    client = APIClient()
    client.force_authenticate(user)
    for route, view in PATHS:
        for method, required in getattr(view, "perms", {}).items():
            if not hasattr(view, method.lower()):
                continue
            status = getattr(client, method.lower())(concrete(route)).status_code
            if user.has_perm(required):
                # Refused further on for a missing record or field, never for the role.
                assert status != 403, f"{role} should be let in: {method} {route}"
            else:
                assert status == 403, f"{role} should be refused: {method} {route} ({status})"


def test_a_forged_forwarded_header_cannot_reset_the_rate_limit(settings):
    """The proxy adds the real address last; anything the visitor sent comes before it."""
    settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "NUM_PROXIES": 1}
    factory = APIRequestFactory()
    throttle = LoginIPThrottle()
    idents = {
        throttle.get_ident(factory.get("/", HTTP_X_FORWARDED_FOR=f"{forged}, 203.0.113.9"))
        for forged in ["10.0.0.1", "10.0.0.2"]
    }
    assert idents == {"203.0.113.9"}
