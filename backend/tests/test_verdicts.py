from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from http import HTTPStatus
from typing import TYPE_CHECKING

from pydantic import JsonValue, TypeAdapter

from app.answers import AnswerResult

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from tests.game_support import Game


def test_wrong_verdict_earns_zero_even_with_source_and_reason(
    game_client: TestClient, game: Game
) -> None:
    item = game.rounds[0]
    wrong_index = next(s.idx for s in item.sentences if s.idx != item.lie_index)
    correct_reason = next((o.id for o in item.reason_options if o.correct), None)
    body = game.correct_answer(0) | {"selected_index": wrong_index, "reason_id": correct_reason}

    response = game_client.post(game.url, json=body)

    assert response.status_code == HTTPStatus.OK
    receipt = TypeAdapter(dict[str, JsonValue]).validate_json(response.content)
    assert receipt["round_score"] == receipt["total_score"] == 0


def test_retry_after_next_round_replays_original_total(game_client: TestClient, game: Game) -> None:
    original_body = game.correct_answer(0)
    first = game_client.post(game.url, json=original_body)
    second = game_client.post(game.url, json=game.correct_answer(1))
    assert second.status_code == HTTPStatus.OK

    retry = game_client.post(game.url, json=original_body | {"elapsed_ms": 4000})

    assert retry.status_code == first.status_code == HTTPStatus.OK
    assert retry.content == first.content
    assert (
        AnswerResult.model_validate_json(second.content).total_score
        > AnswerResult.model_validate_json(retry.content).total_score
    )


def test_changing_an_accepted_answer_returns_conflict(game_client: TestClient, game: Game) -> None:
    body = game.correct_answer(0)
    assert game_client.post(game.url, json=body).status_code == HTTPStatus.OK
    assert (
        game_client.post(game.url, json=body | {"checked_source": False}).status_code
        == HTTPStatus.CONFLICT
    )


def test_only_next_assigned_round_is_accepted(game_client: TestClient, game: Game) -> None:
    assert (
        game_client.post(game.url, json=game.correct_answer(1)).status_code == HTTPStatus.CONFLICT
    )
    unknown = game.correct_answer(0) | {"round_id": "another-game-only"}
    assert game_client.post(game.url, json=unknown).status_code == HTTPStatus.NOT_FOUND
    assert game_client.post(game.url, json=game.correct_answer(0)).status_code == HTTPStatus.OK


def test_invalid_index_does_not_consume_the_round(game_client: TestClient, game: Game) -> None:
    body = game.correct_answer(0)
    bad = game_client.post(game.url, json=body | {"selected_index": len(game.rounds[0].sentences)})
    assert bad.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert game_client.post(game.url, json=body).status_code == HTTPStatus.OK


def test_parallel_duplicate_submissions_award_points_once(
    game_client: TestClient, game: Game
) -> None:
    def post_first() -> AnswerResult:
        response = game_client.post(game.url, json=game.correct_answer(0))
        assert response.status_code == HTTPStatus.OK
        return AnswerResult.model_validate_json(response.content)

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(post_first) for _ in range(2)]
        first, retry = (future.result(timeout=5) for future in futures)

    assert first == retry
    next_result = AnswerResult.model_validate_json(
        game_client.post(game.url, json=game.correct_answer(1)).content
    )
    assert next_result.total_score == first.round_score + next_result.round_score
