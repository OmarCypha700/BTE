from unittest import mock

import pytest
from django.db import OperationalError


@pytest.mark.django_db
def test_health_reports_connected_database(client):
    response = client.get("/api/v1/health/")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_health_hides_database_error_details(client):
    with mock.patch("apps.core.views.connection") as connection:
        connection.cursor.side_effect = OperationalError("password authentication failed")
        response = client.get("/api/v1/health/")

    assert response.status_code == 503
    assert response.json() == {"status": "error", "database": "unavailable"}
