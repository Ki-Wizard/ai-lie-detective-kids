from __future__ import annotations

import json
import sqlite3
from contextlib import closing
from http import HTTPStatus
from typing import TYPE_CHECKING
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.catalog import ROUND_FILE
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


def test_existing_session_with_older_truth_card_format_can_resume(tmp_path: Path) -> None:
    database = tmp_path / "sessions.sqlite3"
    rounds = list(ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes()))
    truth = next(item for item in rounds if item.lie_index is None)
    lie = next(item for item in rounds if item.lie_index is not None)
    original = [item.model_dump(mode="json") for item in rounds]
    original[rounds.index(truth)].update(
        difficulty="easy", reason_options=lie.model_dump(mode="json")["reason_options"]
    )
    sid = uuid4()
    with TestClient(create_app(SAMPLE_FILE, database)) as client:
        with closing(sqlite3.connect(database)) as db, db:
            _ = db.execute(
                "INSERT INTO sessions (id, state) VALUES (?, ?)",
                (str(sid), json.dumps({"nickname": "달", "rounds": original})),
            )
        response = client.get("/api/rounds", params={"session_id": str(sid)})
    assert response.status_code == HTTPStatus.OK
    loaded = TypeAdapter(list[PlayRound]).validate_json(response.content)
    restored = next(item for item in loaded if item.round_id == truth.round_id)
    assert restored.difficulty == "easy"
    assert restored.reason_options == lie.reason_options


def test_vite_proxy_flow_binds_plain_rounds_url_to_created_session(tmp_path: Path) -> None:
    database = tmp_path / "sessions.sqlite3"
    with TestClient(create_app(SAMPLE_FILE, database)) as first:
        response = first.post("/api/sessions", json={"nickname": "민지"})
        sid = SessionCreated.model_validate_json(response.content).session_id
        expected = first.get("/api/rounds", params={"session_id": str(sid)})
        cookie = response.cookies["game_session"]
        assert cookie == str(sid)
        assert "HttpOnly" in response.headers["set-cookie"]
    changed = tmp_path / "different.json"
    _ = changed.write_text(
        SAMPLE_FILE.read_text(encoding="utf-8").replace("sample-solar-", "new-"), encoding="utf-8"
    )
    with TestClient(create_app(changed, database), cookies={"game_session": cookie}) as second:
        actual = second.get("/api/rounds?unit=solar&count=5")

    assert actual.status_code == HTTPStatus.OK
    assert actual.content == expected.content
    assert "no-store" in actual.headers["cache-control"]
