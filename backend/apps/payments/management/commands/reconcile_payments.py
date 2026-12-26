from django.core.management.base import BaseCommand, CommandError

from apps.payments import provider
from apps.payments.services import reconcile


class Command(BaseCommand):
    help = "Ask Paystack about unfinished payments. Schedule before release_expired_orders."

    def handle(self, *args, **options):
        if not provider.configured():
            raise CommandError("Payments are not configured.")
        checked, received, unreachable = reconcile()
        self.stdout.write(f"Checked {checked}, received {received}, unreachable {unreachable}.")
