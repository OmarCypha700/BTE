import pytest
from django.core.management import CommandError, call_command
from django.db import IntegrityError

from apps.catalog.models import Product, ProductVariant

pytestmark = pytest.mark.django_db
URL = "/api/v1/catalog/products/"


def names(response):
    assert response.status_code == 200, response.content
    return [item["name"] for item in response.json()["results"]]


def test_only_visible_products_are_public(client, make_product):
    make_product("Shown")
    make_product("Draft", published=False)
    make_product("Archived", is_archived=True)
    make_product("No variants", variants=[])
    inactive_brand = make_product("Hidden brand", brand="gone")
    inactive_brand.brand.is_active = False
    inactive_brand.brand.save()

    assert names(client.get(URL)) == ["Shown"]
    assert client.get(f"{URL}draft/").status_code == 404
    assert client.get(f"{URL}shown/").status_code == 200


def test_filters_must_all_match_the_same_variant(client, make_product):
    make_product(
        "Mixed",
        variants=[
            {"price": "500.00", "condition": "used", "stock": 0},
            {"price": "2000.00", "condition": "brand_new", "stock": 3},
        ],
    )

    assert names(client.get(URL, {"condition": "brand_new", "max_price": "1000"})) == []
    assert names(client.get(URL, {"condition": "used", "in_stock": "1"})) == []
    body = client.get(URL, {"condition": "brand_new"}).json()
    assert body["results"][0]["price"] == "2000.00"
    assert client.get(URL).json()["results"][0]["price"] == "500.00"


def test_sort_by_price_and_search_by_sku(client, make_product):
    make_product("Dear", variants=[{"price": "900.00"}])
    make_product("Cheap", variants=[{"price": "100.00"}])

    assert names(client.get(URL, {"sort": "price_asc"})) == ["Cheap", "Dear"]
    assert names(client.get(URL, {"sort": "price_desc"})) == ["Dear", "Cheap"]
    assert names(client.get(URL, {"q": "dear-0"})) == ["Dear"]
    assert names(client.get(URL, {"q": "acme cheap"})) == ["Cheap"]


def test_pagination(client, make_product):
    for number in range(13):
        make_product(f"Phone {number}")

    first = client.get(URL).json()
    assert (first["count"], first["pages"], len(first["results"])) == (13, 2, 12)
    assert len(client.get(URL, {"page": 2}).json()["results"]) == 1
    assert client.get(URL, {"page": 3}).status_code == 404


@pytest.mark.parametrize(
    "params",
    [
        {"min_price": "NaN"},
        {"max_price": "Infinity"},
        {"min_price": "-1"},
        {"ram": "a"},
        {"sort": "x"},
    ],
)
def test_bad_filters_give_the_error_shape(client, params):
    response = client.get(URL, params)

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_stock_quantities_are_not_public(client, make_product):
    make_product("Phone", variants=[{"stock": 1}])

    body = client.get(f"{URL}phone/").json()

    assert body["variants"][0]["availability"] == "low_stock"
    assert "quantity_on_hand" not in str(body)


def test_database_rejects_duplicate_sku_and_bad_prices(make_product):
    product = make_product("Phone")
    base = {"product": product, "condition": "used"}

    for bad in (
        {"sku": "phone-0", "price": "1"},
        {"sku": "A", "price": "0"},
        {"sku": "B", "price": "5", "compare_at_price": "5"},
    ):
        with pytest.raises(IntegrityError):
            from django.db import transaction

            with transaction.atomic():
                ProductVariant.objects.create(**base, **bad)


def test_demo_data_is_development_only_and_repeatable(settings):
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("seed_demo")

    settings.DEBUG = True
    call_command("seed_demo")
    call_command("seed_demo")

    assert Product.objects.count() == 7
    assert Product.objects.filter(is_demo=False).count() == 0
