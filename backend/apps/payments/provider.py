"""Everything that knows about Paystack. Nothing else calls it.

Request and response fields follow Paystack's published OpenAPI description
(github.com/PaystackOSS/openapi). The webhook signature scheme is not in it: see TDR-049.
"""

import hashlib
import hmac
import json
from http.client import HTTPException
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen

from django.conf import settings

API = "https://api.paystack.co"
TIMEOUT = 10


class ProviderError(Exception):
    """Paystack could not be reached or refused the request."""


def mode():
    """'test', 'live', or '' when payments are off. Live needs an explicit switch."""
    key = settings.PAYSTACK_SECRET_KEY
    if key.startswith("sk_test_"):
        return "test"
    if key.startswith("sk_live_") and settings.PAYSTACK_ALLOW_LIVE:
        return "live"
    return ""


def configured():
    return bool(mode())


def to_minor(amount):
    """Cedis to pesewas, exactly."""
    pesewas = amount * 100
    if pesewas != pesewas.to_integral_value():
        raise ValueError(f"Not a whole number of pesewas: {amount}")
    return int(pesewas)


def _call(path, body=None):
    request = Request(
        API + path,
        data=None if body is None else json.dumps(body).encode(),
        headers={
            "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "storefront-server/1.0",
        },
        method="GET" if body is None else "POST",
    )
    try:
        with urlopen(request, timeout=TIMEOUT) as response:
            payload = json.load(response)
    except HTTPError as error:
        # The status only: the body can repeat what was sent.
        raise ProviderError(f"Paystack answered {error.code}.") from None
    # OSError covers timeouts and dropped connections, including while reading.
    except (OSError, HTTPException, ValueError) as error:
        raise ProviderError(f"Paystack could not be reached ({type(error).__name__}).") from None
    if not (isinstance(payload, dict) and payload.get("status") and payload.get("data")):
        raise ProviderError("Paystack did not return a result.")
    return payload["data"]


def initialize(*, email, amount, reference, callback_url):
    """Start a transaction and return the page to send the customer to."""
    data = _call(
        "/transaction/initialize",
        {
            "email": email,
            "amount": to_minor(amount),
            "currency": "GHS",
            "reference": reference,
            "callback_url": callback_url,
        },
    )
    url = data.get("authorization_url", "")
    if not url.startswith("https://"):
        raise ProviderError("Paystack did not return a payment page.")
    return url


def verify(reference):
    return _call(f"/transaction/verify/{quote(reference, safe='')}")


def _digest(secret, message):
    return hmac.new(secret.encode(), message, hashlib.sha512).hexdigest().encode()


def valid_signature(body, headers):
    """Either of Paystack's two schemes. No timestamp limit: replaying only re-verifies."""
    legacy = headers.get("x-paystack-signature", "")
    if legacy and hmac.compare_digest(_digest(settings.PAYSTACK_SECRET_KEY, body), legacy.encode()):
        return True
    secret = settings.PAYSTACK_WEBHOOK_SECRET
    parts = [item.partition("=") for item in headers.get("paystack-signature", "").split(",")]
    sent_at = next((value for key, _, value in parts if key.strip() == "t"), "")
    if not (secret and sent_at):
        return False
    expected = _digest(secret, sent_at.encode() + b"." + body)
    return any(
        hmac.compare_digest(expected, value.rpartition(":")[2].encode())
        for key, _, value in parts
        if key.strip() == "v1"
    )
