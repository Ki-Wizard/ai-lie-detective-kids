from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

from pydantic import JsonValue, TypeAdapter

from app.models import PlayRound

if TYPE_CHECKING:
    from fastapi.testclient import TestClient


def test_browser_plays_five_rounds_using_only_shared_frontend_contract(
    game_client: TestClient,
) -> None:
    start = game_client.post("/api/sessions", json={"nickname": "민지"})
    assert start.status_code == HTTPStatus.CREATED
    session = TypeAdapter(dict[str, str]).validate_json(start.content)
    assert set(session) == {"session_id"}
    cards = game_client.get("/api/rounds?unit=solar&count=5")
    rounds = TypeAdapter(list[PlayRound]).validate_json(cards.content)
    url = f"/api/sessions/{session['session_id']}/answers"

    total = 0
    for index, item in enumerate(rounds):
        selected = item.lie_index
        reason_id = None
        reason_correct = None
        correct = True
        checked = index == 0 or item.lie_index is None
        if index == 1:
            selected, correct = None, False
        elif index == 4:
            selected = next(s.idx for s in item.sentences if s.idx != item.lie_index)
            correct = False
        elif item.lie_index is not None:
            reason_correct = index == 0
            reason_id = next(o.id for o in item.reason_options if o.correct == reason_correct)
        base = 10 if correct else 0
        check = 5 if checked and correct else 0
        reason = 5 if reason_correct else 0
        points = base + check + reason
        total += points

        response = game_client.post(
            url,
            json={
                "round_id": item.round_id,
                "selected_index": selected,
                "reason_id": reason_id,
                "checked_source": checked,
                "elapsed_ms": 1000 + index,
            },
        )

        assert response.status_code == HTTPStatus.OK
        receipt = TypeAdapter(dict[str, JsonValue]).validate_json(response.content)
        assert receipt == {
            "round_id": item.round_id,
            "is_correct": correct,
            "reason_correct": reason_correct,
            "points": {"base": base, "check": check, "reason": reason},
            "round_score": points,
            "total_score": total,
        }
    assert total == 45
