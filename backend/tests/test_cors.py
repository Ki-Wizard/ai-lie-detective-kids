from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

from fastapi.testclient import TestClient

from app.main import create_app

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def test_only_the_configured_frontend_can_read_cross_origin_responses(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    origin = "https://game.example.test"
    monkeypatch.setenv("FRONTEND_ORIGIN", origin + "/")
    headers = {
        "Origin": origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    }
    with TestClient(create_app(session_db=tmp_path / "sessions.sqlite3")) as client:
        preflight = client.options("/api/sessions", headers=headers)
        assert preflight.status_code == HTTPStatus.OK
        assert preflight.headers["access-control-allow-origin"] == origin

        response = client.post(
            "/api/sessions", json={"nickname": "별이"}, headers={"Origin": origin}
        )
        assert response.status_code == HTTPStatus.CREATED
        assert response.headers["access-control-allow-origin"] == origin

        other = client.options("/api/sessions", headers={**headers, "Origin": "https://other.test"})
        assert other.status_code == HTTPStatus.BAD_REQUEST
        assert "access-control-allow-origin" not in other.headers
