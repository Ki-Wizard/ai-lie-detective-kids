"""Answer submission, grading and receipts."""

from http import HTTPStatus
from typing import Annotated, Self

from fastapi import HTTPException
from pydantic import BaseModel, Field, StrictBool

from app.models import AuthoredRound, Index, Text


class AnswerInput(BaseModel, frozen=True, extra="forbid"):
    """One verdict. A null index means all statements are true."""

    round_id: Text
    selected_index: Index | None
    checked_source: StrictBool
    reason_id: Text | None = None
    elapsed_ms: Annotated[int, Field(strict=True, ge=0)]

    def same_decision(self, other: Self, *, reason_graded: bool) -> bool:
        """Ignore a retry's timer and any reason attached to a skipped evidence step."""
        return (
            self.selected_index == other.selected_index
            and self.checked_source == other.checked_source
            and (not reason_graded or self.reason_id == other.reason_id)
        )


class Grade(BaseModel, frozen=True):
    """Points awarded when the submission was accepted."""

    verdict_correct: bool
    source_bonus: int
    reason_correct: bool | None = None
    reason_bonus: int = 0

    @property
    def points(self) -> int:
        """Return the total points for this round."""
        return (10 if self.verdict_correct else 0) + self.source_bonus + self.reason_bonus


class RecordedAnswer(BaseModel, frozen=True):
    """Original submission and its awarded grade."""

    submission: AnswerInput
    grade: Grade


class Points(BaseModel, frozen=True):
    """Score breakdown expected by the frontend."""

    base: int
    check: int
    reason: int


class AnswerResult(BaseModel, frozen=True):
    """Receipt for this round, including the total at the time of submission."""

    round_id: Text
    is_correct: bool
    reason_correct: bool | None
    points: Points
    round_score: int
    total_score: int


def grade_answer(item: AuthoredRound, answer: AnswerInput) -> Grade:
    """Check the selected card against the session's stored key."""
    if answer.selected_index is not None and answer.selected_index >= len(item.sentences):
        raise HTTPException(HTTPStatus.UNPROCESSABLE_ENTITY, "라운드에 없는 문장 번호입니다.")
    correct = answer.selected_index == item.lie_index
    reason_correct = None
    if correct and item.lie_index is not None:
        evidence = next((o for o in item.reason_options if o.id == answer.reason_id), None)
        if evidence is None:
            raise HTTPException(
                HTTPStatus.UNPROCESSABLE_ENTITY, "이 라운드의 증거 카드를 선택하세요."
            )
        reason_correct = evidence.correct
    return Grade(
        verdict_correct=correct,
        source_bonus=5 if correct and answer.checked_source else 0,
        reason_correct=reason_correct,
        reason_bonus=5 if reason_correct else 0,
    )
