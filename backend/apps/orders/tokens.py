"""A guest's proof that an order is theirs."""

from django.conf import settings
from django.core import signing

SALT = "orders.guest-access"
MAX_AGE = 30 * 24 * 3600


def access_token(order):
    return signing.dumps(str(order.pk), salt=SALT)


def order_id_from(token):
    """The order the token was issued for, or None."""
    try:
        return signing.loads(token, salt=SALT, max_age=MAX_AGE)
    except signing.BadSignature:
        return None


def order_link(order):
    # After "#" so the token is not sent to any server when the link is opened.
    return f"{settings.SITE_URL}/order/{order.reference}#t={access_token(order)}"
