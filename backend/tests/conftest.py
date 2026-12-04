from __future__ import annotations

from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.catalog import ROUND_FILE
from app.main import SAMPLE_FILE, create_app
from app.models import PlayRound
from app.sessions import SessionCreated
from tests.game_support import Game

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path


@pytest.fixture
def game_client(tmp_path: Path) -> Iterator[TestClient]:
    with TestClient(create_app(SAMPLE_FILE, tmp_path / "test.sqlite3")) as client:
        yield client


@pytest.fixture
def game(game_client: TestClient) -> Game:
    start = game_client.post("/api/sessions", json={"nickname": "별이"})
    sid = SessionCreated.model_validate_json(start.content).session_id
    response = game_client.get("/api/rounds", params={"session_id": str(sid)})
    public = TypeAdapter(list[PlayRound]).validate_json(response.content)
    keys = {item.round_id: item for item in ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes())}
    return Game(f"/api/sessions/{sid}/answers", tuple(keys[item.round_id] for item in public))
