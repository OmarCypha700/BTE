"""Stock codes, made by the system so staff never type or clash them."""

from .models import ProductVariant


def next_sku(product):
    """Category, product and variant number, such as PHO-7F3A9C-01.

    The middle part comes from the product's id, so its variants group together and renaming
    the product changes nothing. Call inside a transaction holding a lock on the product.
    """
    prefix = f"{product.category.slug[:3]}-{product.id.hex[:6]}-".upper()
    same = ProductVariant.objects.filter(sku__istartswith=prefix)
    taken = set(same.values_list("sku", flat=True))
    number = 1
    while f"{prefix}{number:02d}" in taken:
        number += 1
    return f"{prefix}{number:02d}"
