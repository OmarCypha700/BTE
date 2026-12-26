"""The one place that speaks HTTP: what it sends and how it fails."""

import io
import json
from decimal import Decimal
from http.client import IncompleteRead, RemoteDisconnected
from urllib.error import HTTPError, URLError

import pytest

from apps.payments import provider


def answer(monkeypatch, result):
    sent = []

    def fake(request, timeout):
        sent.append((request, timeout))
        if isinstance(result, Exception):
            raise result
        return io.BytesIO(result)

    monkeypatch.setattr(provider, "urlopen", fake)
    return sent


def start():
    return provider.initialize(
        email="buyer@example.com",
        amount=Decimal("1225.50"),
        reference="ORD-A-B",
        callback_url="http://localhost:3000/order/ORD-A",
    )


def test_the_request_is_in_whole_pesewas_and_cedis(monkeypatch):
    reply = {"status": True, "data": {"authorization_url": "https://checkout.example/x"}}
    sent = answer(monkeypatch, json.dumps(reply).encode())

    assert start() == "https://checkout.example/x"
    [(request, timeout)] = sent
    body = json.loads(request.data)
    assert (body["amount"], body["currency"], timeout) == (122550, "GHS", provider.TIMEOUT)


@pytest.mark.parametrize(
    "failure",
    [
        TimeoutError(),
        ConnectionResetError(),
        RemoteDisconnected(),
        IncompleteRead(b""),
        URLError("no route"),
        HTTPError("https://api.paystack.co", 400, "Bad Request", {}, None),
        b"<html>not json</html>",
        b'{"status": false, "message": "no"}',
    ],
)
def test_every_failure_is_a_provider_error(monkeypatch, failure):
    answer(monkeypatch, failure)

    with pytest.raises(provider.ProviderError):
        provider.verify("ORD-A-B")
