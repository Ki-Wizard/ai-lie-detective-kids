from http import HTTPStatus

import pytest
from fastapi.testclient import TestClient
from pydantic import JsonValue, TypeAdapter

from app.main import app


def test_rounds_are_dealt_in_difficulty_order() -> None:
    with TestClient(app) as client:
        response = client.get("/api/rounds", params={"unit": "solar", "count": 5})

    assert response.status_code == HTTPStatus.OK
    rounds = TypeAdapter(list[dict[str, JsonValue]]).validate_json(response.content)
    assert [item["difficulty"] for item in rounds] == ["easy", "easy", "normal", "normal", "hard"]
    assert len({str(item["round_id"]) for item in rounds}) == 5


def test_play_response_hides_answer_keys_in_every_round() -> None:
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
        }
        options = TypeAdapter(list[dict[str, JsonValue]]).validate_python(item["reason_options"])
        assert len(options) == 3
        assert all(set(option) == {"id", "text"} for option in options)
        sentences = TypeAdapter(list[dict[str, JsonValue]]).validate_python(item["sentences"])
        assert 3 <= len(sentences) <= 4
        assert [sentence["idx"] for sentence in sentences] == list(range(len(sentences)))
        assert all(set(sentence) == {"idx", "text"} for sentence in sentences)
        assert item["source_refs"]


@pytest.mark.parametrize("query", ["unit=moon", "count=4", "count=6", "count=five"])
def test_unsupported_requests_return_validation_error(query: str) -> None:
    with TestClient(app) as client:
        response = client.get(f"/api/rounds?{query}")

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
