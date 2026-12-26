from django.core.management.base import BaseCommand

from apps.orders.services import release_expired


class Command(BaseCommand):
    help = "Cancel unpaid orders whose stock hold has ended. Schedule this every few minutes."

    def handle(self, *args, **options):
        self.stdout.write(f"Orders cancelled: {release_expired()}")
