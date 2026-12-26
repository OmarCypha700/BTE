import pytest
from django.db import IntegrityError


def test_database_rejects_a_variant_without_a_known_condition(make_product):
    with pytest.raises(IntegrityError):
        make_product(variants=[{"condition": ""}])
