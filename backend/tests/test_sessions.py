from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.main import SAMPLE_FILE, create_app
from app.models import PlayRound
from app.sessions import SessionCreated

if TYPE_CHECKING:
    from pathlib import Path


def test_start_returns_a_session_id(game_client: TestClient) -> None:
    response = game_client.post("/api/sessions", json={"nickname": "별이"})

    assert response.status_code == HTTPStatus.CREATED
    assert SessionCreated.model_validate_json(response.content).session_id.version == 4


def test_session_keeps_original_deal_after_restart_and_new_catalog(tmp_path: Path) -> None:
    database = tmp_path / "sessions.sqlite3"
    with TestClient(create_app(SAMPLE_FILE, database)) as first:
        start = first.post("/api/sessions", json={"nickname": "달"})
        session_id = SessionCreated.model_validate_json(start.content).session_id
        url = f"/api/rounds?session_id={session_id}"
        original = first.get(url)
    changed = tmp_path / "changed.json"
    _ = changed.write_text(
        SAMPLE_FILE.read_text(encoding="utf-8").replace("sample-solar-", "new-"), encoding="utf-8"
    )

    with TestClient(create_app(changed, database)) as second:
        same_game = second.get(url)
        fresh_draw = second.get("/api/rounds")

    assert original.status_code == same_game.status_code == HTTPStatus.OK
    assert same_game.content == original.content
    old_ids = {
        item.round_id for item in TypeAdapter(list[PlayRound]).validate_json(original.content)
    }
    new_ids = {
        item.round_id for item in TypeAdapter(list[PlayRound]).validate_json(fresh_draw.content)
    }
    assert old_ids.isdisjoint(new_ids)


def test_unknown_session_has_no_fallback_draw(game_client: TestClient) -> None:
    assert game_client.get(f"/api/rounds?session_id={uuid4()}").status_code == HTTPStatus.NOT_FOUND


def test_blank_nickname_is_rejected(game_client: TestClient) -> None:
    response = game_client.post("/api/sessions", json={"nickname": "   "})
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
