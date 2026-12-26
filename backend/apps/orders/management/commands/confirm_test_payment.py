from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.core.errors import ApiProblem
from apps.orders.models import Order
from apps.orders.services import mark_paid


class Command(BaseCommand):
    help = "Development only: mark an order paid, to try fulfilment before payments exist."

    def add_arguments(self, parser):
        parser.add_argument("reference")

    def handle(self, *args, reference, **options):
        if not settings.DEBUG:
            raise CommandError("This command only runs with DEBUG on.")
        order = Order.objects.filter(reference=reference).first()
        if order is None:
            raise CommandError("No order has that reference.")
        try:
            mark_paid(order.pk, note="Test payment (development command).")
        except ApiProblem as problem:
            raise CommandError(problem.message) from None
        self.stdout.write(f"{reference} is now confirmed.")
