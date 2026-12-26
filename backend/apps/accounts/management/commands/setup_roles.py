from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand

CATALOGUE = [
    *(
        f"catalog.{action}_{model}"
        for model in ("category", "brand", "product", "productvariant", "productimage")
        for action in ("view", "add", "change")
    ),
    "catalog.delete_productimage",
    "catalog.publish_product",
    "inventory.view_inventoryitem",
    "inventory.change_inventoryitem",
]

ORDERS = ["orders.view_order", "orders.process_order", "orders.cancel_order"]

DELIVERY = [f"orders.{action}_deliverymethod" for action in ("view", "add", "change")]

CONTENT = [
    "content.view_storesetting",
    "content.change_storesetting",
    "content.view_contentpage",
    "content.change_contentpage",
    *(f"content.{action}_homepagebanner" for action in ("view", "add", "change", "delete")),
]

ROLES = {
    "Store administrator": [*CATALOGUE, *ORDERS, *DELIVERY, *CONTENT, "orders.view_revenue"],
    "Catalogue manager": CATALOGUE,
    "Order manager": ["catalog.view_product", "inventory.view_inventoryitem", *ORDERS],
}


def setup_roles():
    for name, codes in ROLES.items():
        permissions = []
        for code in codes:
            app, codename = code.split(".")
            permissions.append(
                Permission.objects.get(content_type__app_label=app, codename=codename)
            )
        group, _ = Group.objects.get_or_create(name=name)
        group.permissions.set(permissions)


class Command(BaseCommand):
    help = "Create or reset the staff role groups. Safe to run again."

    def handle(self, *args, **options):
        setup_roles()
        self.stdout.write(f"Roles ready: {', '.join(ROLES)}")
