from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.catalog import RoundCatalog
from app.main import REVIEWED_FILE, create_app, unit_rounds_file
from app.models import LEVELS, UNITS, Level, PlayRound, Unit
from app.sessions import SessionCreated

if TYPE_CHECKING:
    from pathlib import Path

ROUNDS = TypeAdapter(list[PlayRound])
NEW_UNITS = UNITS[1:]


@pytest.mark.parametrize("level", LEVELS)
@pytest.mark.parametrize("unit", NEW_UNITS)
def test_new_unit_catalogs_load_and_match_offline_copy(unit: Unit, level: Level) -> None:
    path = unit_rounds_file(unit, level)
    _ = RoundCatalog.load(path, unit=unit)
    offline = REVIEWED_FILE.parents[2] / "frontend" / "public" / path.name
    assert offline.read_bytes() == path.read_bytes()


@pytest.mark.parametrize("unit", NEW_UNITS)
def test_session_draws_rounds_from_the_chosen_unit(unit: Unit, tmp_path: Path) -> None:
    with TestClient(create_app(session_db=tmp_path / "units.sqlite3")) as client:
        start = client.post(
            "/api/sessions", json={"nickname": "콩이", "level": "low", "unit": unit}
        )
        assert start.status_code == HTTPStatus.CREATED
        sid = SessionCreated.model_validate_json(start.content).session_id
        rounds = ROUNDS.validate_json(
            client.get("/api/rounds", params={"session_id": str(sid)}).content
        )
        query = ROUNDS.validate_json(client.get("/api/rounds", params={"unit": unit}).content)
    assert len(rounds) == len(query) == 5
    assert {item.unit for item in rounds + query} == {unit}
    assert all(item.round_id.startswith(f"{unit}-low-") for item in rounds)
