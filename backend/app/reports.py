"""Parent report for the verdicts already submitted in one game."""

from __future__ import annotations

from collections import Counter
from typing import TYPE_CHECKING, Final, Self

from pydantic import BaseModel, computed_field

from app.models import LieType

if TYPE_CHECKING:
    from app.sessions import SessionState

LIE_TYPES: Final[tuple[LieType, ...]] = ("L1", "L2", "L3", "L4")


class TypeResult(BaseModel, frozen=True):
    """Verdicts for one lie type, regardless of evidence-card points."""

    attempts: int
    correct: int

    @computed_field
    @property
    def accuracy(self) -> float | None:
        """Fraction of correct verdicts, or null until this type has been attempted."""
        return self.correct / self.attempts if self.attempts else None


class SessionReport(BaseModel, frozen=True):
    """Aggregate only accepted answers against the rounds originally assigned."""

    nickname: str
    total_rounds: int
    answered_rounds: int
    correct_rounds: int
    source_checked_rounds: int
    source_checked_correct_rounds: int
    by_type: dict[LieType, TypeResult]

    @computed_field
    @property
    def source_check_rate(self) -> float | None:
        """Fraction of submitted rounds in which the player opened the textbook."""
        return self.source_checked_rounds / self.answered_rounds if self.answered_rounds else None

    @classmethod
    def from_session(cls, state: SessionState) -> Self:
        """Count each stored verdict once, including wrong answers in textbook usage."""
        attempts: Counter[LieType] = Counter()
        correct: Counter[LieType] = Counter()
        for item, answer in zip(state.rounds, state.answers, strict=False):
            if item.lie_type is not None:
                attempts[item.lie_type] += 1
                correct[item.lie_type] += int(answer.grade.verdict_correct)
        return cls(
            nickname=state.nickname,
            total_rounds=len(state.rounds),
            answered_rounds=len(state.answers),
            correct_rounds=sum(answer.grade.verdict_correct for answer in state.answers),
            source_checked_rounds=sum(answer.submission.checked_source for answer in state.answers),
            source_checked_correct_rounds=sum(
                answer.grade.verdict_correct
                for answer in state.answers
                if answer.submission.checked_source
            ),
            by_type={
                kind: TypeResult(attempts=attempts[kind], correct=correct[kind])
                for kind in LIE_TYPES
            },
        )
