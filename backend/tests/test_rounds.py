from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient
from pydantic import JsonValue, TypeAdapter

from app.catalog import ROUND_FILE
from app.main import REVIEWED_FILE, SAMPLE_FILE, app, create_app
from app.models import PlayRound

if TYPE_CHECKING:
    from pathlib import Path


def test_offline_demo_ships_the_same_content_as_the_api() -> None:
    offline_file = REVIEWED_FILE.parents[2] / "frontend" / "public" / "rounds.json"
    json_value = TypeAdapter(JsonValue)
    assert json_value.validate_json(offline_file.read_bytes()) == json_value.validate_json(
        REVIEWED_FILE.read_bytes()
    )


@pytest.mark.parametrize(
    "override", [None, SAMPLE_FILE], ids=["default-delivery", "sample-override"]
)
def test_session_uses_the_configured_catalog(
    override: Path | None, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    if override is None:
        monkeypatch.delenv("ROUNDS_FILE", raising=False)
    else:
        monkeypatch.setenv("ROUNDS_FILE", str(override))
    expected = {
        r.round_id for r in ROUND_FILE.validate_json((override or REVIEWED_FILE).read_bytes())
    }

    with TestClient(create_app(session_db=tmp_path / "sessions.sqlite3")) as client:
        created = client.post("/api/sessions", json={"nickname": "별이"})
        assert created.status_code == HTTPStatus.CREATED
        response = client.get("/api/rounds")

    assert response.status_code == HTTPStatus.OK
    dealt = TypeAdapter(list[PlayRound]).validate_json(response.content)
    assert len(dealt) == 5
    assert all(r.round_id in expected for r in dealt)


def test_rounds_are_dealt_in_difficulty_order() -> None:
    with TestClient(app) as client:
        response = client.get("/api/rounds", params={"unit": "solar", "count": 5})

    assert response.status_code == HTTPStatus.OK
    rounds = TypeAdapter(list[dict[str, JsonValue]]).validate_json(response.content)
    assert [item["difficulty"] for item in rounds] == ["easy", "easy", "normal", "normal", "hard"]
    assert len({str(item["round_id"]) for item in rounds}) == 5


def test_play_response_carries_the_full_frontend_round_and_reveal_contract() -> None:
    with TestClient(app) as client:
        response = client.get("/api/rounds")

    assert response.status_code == HTTPStatus.OK
    rounds = TypeAdapter(list[dict[str, JsonValue]]).validate_json(response.content)
    for item in rounds:
        assert set(item) == {
            "round_id",
            "unit",
            "difficulty",
            "sentences",
            "source_refs",
            "reason_options",
            "lie_index",
            "lie_type",
            "correct_text",
            "explanation",
        }
        options = TypeAdapter(list[dict[str, JsonValue]]).validate_python(item["reason_options"])
        if item["lie_index"] is None:
            assert item["difficulty"] == "normal"
            assert item["lie_type"] is None
            assert item["correct_text"] is None
            assert options == []
        else:
            assert len(options) == 3
            assert all(set(option) == {"id", "text", "correct"} for option in options)
            assert sum(option["correct"] is True for option in options) == 1
        sentences = TypeAdapter(list[dict[str, JsonValue]]).validate_python(item["sentences"])
        assert 3 <= len(sentences) <= 4
        assert [sentence["idx"] for sentence in sentences] == list(range(len(sentences)))
        assert all(set(sentence) == {"idx", "text"} for sentence in sentences)
        assert item["source_refs"]
    assert sum(item["lie_index"] is None for item in rounds) == 1


@pytest.mark.parametrize("query", ["unit=moon", "count=4", "count=6", "count=five"])
def test_unsupported_requests_return_validation_error(query: str) -> None:
    with TestClient(app) as client:
        response = client.get(f"/api/rounds?{query}")

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
