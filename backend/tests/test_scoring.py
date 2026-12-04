from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING

import pytest

from app.answers import AnswerInput, AnswerResult, grade_answer
from app.catalog import ROUND_FILE
from app.main import SAMPLE_FILE

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from app.models import AuthoredRound
    from tests.game_support import Game


@pytest.fixture
def catalog() -> tuple[AuthoredRound, ...]:
    return ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes())


@pytest.mark.parametrize(("checked", "expected"), [(False, 10), (True, 15)])
@pytest.mark.parametrize("send_reason", [True, False])
def test_all_true_verdict_never_earns_a_reason_bonus(
    catalog: tuple[AuthoredRound, ...],
    *,
    checked: bool,
    expected: int,
    send_reason: bool,
) -> None:
    item = next(item for item in catalog if item.lie_index is None)
    extra_reason = next(
        (option.id for option in item.reason_options if option.correct), "legacy-card"
    )
    answer = AnswerInput(
        round_id=item.round_id,
        selected_index=None,
        reason_id=extra_reason if send_reason else None,
        checked_source=checked,
        elapsed_ms=1500,
    )
    grade = grade_answer(item, answer)
    assert grade.points == expected
    assert grade.reason_bonus == 0
    assert grade.reason_correct is None


@pytest.mark.parametrize(
    ("checked", "right_reason", "points"),
    [(False, False, 10), (True, False, 15), (False, True, 15), (True, True, 20)],
)
def test_correct_lie_verdict_grades_source_and_reason_independently(
    catalog: tuple[AuthoredRound, ...],
    *,
    checked: bool,
    right_reason: bool,
    points: int,
) -> None:
    item = next(item for item in catalog if item.lie_index is not None)
    option = next(option for option in item.reason_options if option.correct == right_reason)
    answer = AnswerInput(
        round_id=item.round_id,
        selected_index=item.lie_index,
        reason_id=option.id,
        checked_source=checked,
        elapsed_ms=1500,
    )

    grade = grade_answer(item, answer)

    assert grade.points == points
    assert grade.reason_correct == right_reason


def test_perfect_game_awards_95_with_frontend_receipts(game_client: TestClient, game: Game) -> None:
    total = 0
    for index, item in enumerate(game.rounds):
        body = game.correct_answer(index)
        if item.lie_index is None:
            body["reason_id"] = "legacy-card"
        response = game_client.post(game.url, json=body)
        assert response.status_code == HTTPStatus.OK
        receipt = AnswerResult.model_validate_json(response.content)
        expected = 15 if item.lie_index is None else 20
        total += expected
        assert receipt.round_score == expected
        assert receipt.total_score == total
        assert receipt.is_correct
        assert receipt.reason_correct is (None if item.lie_index is None else True)
        assert receipt.points.base == 10
        assert receipt.points.check == 5
        assert receipt.points.reason == (0 if item.lie_index is None else 5)
    assert total == 95


@pytest.mark.parametrize("reason", [None, "missing-option"])
def test_correct_lie_selection_requires_a_real_reason_without_consuming_turn(
    game_client: TestClient,
    game: Game,
    reason: str | None,
) -> None:
    index = next(i for i, item in enumerate(game.rounds) if item.lie_index is not None)
    for i in range(index):
        assert game_client.post(game.url, json=game.correct_answer(i)).status_code == HTTPStatus.OK
    body = game.correct_answer(index)
    bad = game_client.post(game.url, json=body | {"reason_id": reason})
    assert bad.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert game_client.post(game.url, json=body).status_code == HTTPStatus.OK


def test_wrong_selection_skips_evidence_with_null_reason(
    game_client: TestClient, game: Game
) -> None:
    item = game.rounds[0]
    wrong = next(s.idx for s in item.sentences if s.idx != item.lie_index)
    body = game.correct_answer(0) | {"selected_index": wrong, "reason_id": None}
    response = game_client.post(game.url, json=body)

    assert response.status_code == HTTPStatus.OK
    result = AnswerResult.model_validate_json(response.content)
    assert result.reason_correct is None
    assert (
        result.points.base == result.points.check == result.points.reason == result.round_score == 0
    )
