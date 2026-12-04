"""Answer submission, grading and receipts."""

from http import HTTPStatus
from typing import Self

from fastapi import HTTPException
from pydantic import BaseModel, StrictBool

from app.models import AuthoredRound, Index, Text


class AnswerInput(BaseModel, frozen=True, extra="forbid"):
    """One verdict. A null index means all statements are true."""

    round_id: Text
    selected_index: Index | None
    checked_source: StrictBool
    reason_id: Text | None = None
    elapsed_ms: Index

    def same_decision(self, other: Self) -> bool:
        """Ignore a retry's timer and any reason attached to an all-true verdict."""
        return (
            self.selected_index == other.selected_index
            and self.checked_source == other.checked_source
            and (self.selected_index is None or self.reason_id == other.reason_id)
        )


class Grade(BaseModel, frozen=True):
    """Points awarded when the submission was accepted."""

    verdict_correct: bool
    source_bonus: int

    @property
    def points(self) -> int:
        """Return the total points for this round."""
        return (10 if self.verdict_correct else 0) + self.source_bonus


class RecordedAnswer(BaseModel, frozen=True):
    """Original submission and its awarded grade."""

    submission: AnswerInput
    grade: Grade


class AnswerResult(BaseModel, frozen=True):
    """Receipt for this round, including the total at the time of submission."""

    round_id: Text
    round_number: int
    grade: Grade
    round_score: int
    total_score: int
    session_complete: bool


def grade_answer(item: AuthoredRound, answer: AnswerInput) -> Grade:
    """Check the selected card against the session's stored key."""
    if answer.selected_index is not None and answer.selected_index >= len(item.sentences):
        raise HTTPException(HTTPStatus.UNPROCESSABLE_ENTITY, "라운드에 없는 문장 번호입니다.")
    correct = answer.selected_index == item.lie_index
    return Grade(
        verdict_correct=correct, source_bonus=5 if correct and answer.checked_source else 0
    )
