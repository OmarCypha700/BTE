from django.db import migrations

CATEGORIES = [("phones", "Phones"), ("laptops", "Laptops"), ("tablets", "Tablets")]


def add_categories(apps, schema_editor):
    Category = apps.get_model("catalog", "Category")
    for order, (slug, name) in enumerate(CATEGORIES):
        Category.objects.get_or_create(slug=slug, defaults={"name": name, "sort_order": order})


class Migration(migrations.Migration):
    dependencies = [("catalog", "0001_initial")]
    operations = [migrations.RunPython(add_categories, migrations.RunPython.noop)]
