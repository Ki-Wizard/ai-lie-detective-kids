from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.main import LOW_FILE, REVIEWED_FILE, create_app
from app.models import PlayRound
from app.sessions import SessionCreated

if TYPE_CHECKING:
    from pathlib import Path

ROUNDS = TypeAdapter(list[PlayRound])


def _play(client: TestClient, body: dict[str, str]) -> list[PlayRound]:
    start = client.post("/api/sessions", json=body)
    assert start.status_code == HTTPStatus.CREATED
    sid = SessionCreated.model_validate_json(start.content).session_id
    return ROUNDS.validate_json(client.get("/api/rounds", params={"session_id": str(sid)}).content)


def test_low_level_session_draws_only_lower_grade_rounds(tmp_path: Path) -> None:
    with TestClient(create_app(REVIEWED_FILE, tmp_path / "low.sqlite3", LOW_FILE)) as client:
        low = _play(client, {"nickname": "콩이", "level": "low"})
        high = _play(client, {"nickname": "별이"})
    assert len(low) == len(high) == 5
    assert all(item.round_id.startswith("solar-low-") for item in low)
    assert not any(item.round_id.startswith("solar-low-") for item in high)


def test_rounds_without_session_follow_the_level_query(tmp_path: Path) -> None:
    with TestClient(create_app(REVIEWED_FILE, tmp_path / "q.sqlite3", LOW_FILE)) as client:
        response = client.get("/api/rounds", params={"level": "low"})
        unknown = client.post("/api/sessions", json={"nickname": "콩이", "level": "middle"})
    assert all(
        item.round_id.startswith("solar-low-") for item in ROUNDS.validate_json(response.content)
    )
    assert unknown.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
