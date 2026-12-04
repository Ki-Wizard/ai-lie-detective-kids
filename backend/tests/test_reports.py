from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import JsonValue, TypeAdapter

from app.catalog import ROUND_FILE
from app.main import SAMPLE_FILE, create_app
from app.models import PlayRound
from app.sessions import SessionCreated

if TYPE_CHECKING:
    from pathlib import Path

    from tests.game_support import Game


def test_new_session_reports_unattempted_types_and_undefined_rates(
    game_client: TestClient, game: Game
) -> None:
    response = game_client.get(game.url.removesuffix("answers") + "report")
    assert response.status_code == HTTPStatus.OK
    assert "no-store" in response.headers["Cache-Control"]
    assert TypeAdapter(dict[str, JsonValue]).validate_json(response.content) == {
        "nickname": "별이",
        "total_rounds": 5,
        "answered_rounds": 0,
        "correct_rounds": 0,
        "source_checked_rounds": 0,
        "source_checked_correct_rounds": 0,
        "source_check_rate": None,
        "by_type": {
            kind: {"attempts": 0, "correct": 0, "accuracy": None}
            for kind in ("L1", "L2", "L3", "L4")
        },
    }


def test_report_uses_stored_verdicts_even_when_a_lie_type_repeats(tmp_path: Path) -> None:
    sample = ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes())
    number_lie = next(item for item in sample if item.lie_type == "L1")
    bank = tuple(
        number_lie.model_copy(update={"round_id": item.round_id}) if item.lie_type == "L2" else item
        for item in sample
    )
    catalog = tmp_path / "two-number-lies.json"
    _ = catalog.write_bytes(ROUND_FILE.dump_json(bank))
    db = tmp_path / "game.sqlite3"
    with TestClient(create_app(catalog, db)) as client:
        start = client.post("/api/sessions", json={"nickname": "별이"})
        sid = SessionCreated.model_validate_json(start.content).session_id
        url = f"/api/sessions/{sid}"
        drawn = client.get("/api/rounds")
        rounds = TypeAdapter(tuple[PlayRound, ...]).validate_json(drawn.content)
        for index, item in enumerate(rounds):
            reason = next((o.id for o in item.reason_options if o.correct == (index != 1)), None)
            body = {
                "round_id": item.round_id,
                "selected_index": None if index == 0 else item.lie_index,
                "reason_id": reason if index else None,
                "checked_source": index == 0 or item.lie_index is None,
                "elapsed_ms": 1000,
            }
            assert client.post(f"{url}/answers", json=body).status_code == HTTPStatus.OK
            if index == 0:
                assert (
                    client.post(f"{url}/answers", json=body | {"elapsed_ms": 1500}).status_code
                    == HTTPStatus.OK
                )
                partial = client.get(f"{url}/report")
                raw = TypeAdapter(dict[str, JsonValue]).validate_json(partial.content)
                assert (raw["answered_rounds"], raw["source_check_rate"]) == (1, 1.0)
                types = TypeAdapter(dict[str, JsonValue]).validate_python(raw["by_type"])
                assert types["L1"] == {"attempts": 1, "correct": 0, "accuracy": 0.0}
        finished = client.get(f"{url}/report")

    with TestClient(create_app(SAMPLE_FILE, db)) as restarted:
        restored = restarted.get(f"{url}/report")
    assert finished.content == restored.content
    assert TypeAdapter(dict[str, JsonValue]).validate_json(restored.content) == {
        "nickname": "별이",
        "total_rounds": 5,
        "answered_rounds": 5,
        "correct_rounds": 4,
        "source_checked_rounds": 2,
        "source_checked_correct_rounds": 1,
        "source_check_rate": 0.4,
        "by_type": {
            "L1": {"attempts": 2, "correct": 1, "accuracy": 0.5},
            "L2": {"attempts": 0, "correct": 0, "accuracy": None},
            "L3": {"attempts": 1, "correct": 1, "accuracy": 1.0},
            "L4": {"attempts": 1, "correct": 1, "accuracy": 1.0},
        },
    }


def test_unknown_report_session_is_not_found(game_client: TestClient) -> None:
    assert game_client.get(f"/api/sessions/{uuid4()}/report").status_code == HTTPStatus.NOT_FOUND
