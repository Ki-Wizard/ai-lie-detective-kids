from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, TypedDict

if TYPE_CHECKING:
    from app.models import AuthoredRound


class AnswerBody(TypedDict):
    round_id: str
    selected_index: int | None
    reason_id: str | None
    checked_source: bool
    elapsed_ms: int


@dataclass(frozen=True, slots=True)
class Game:
    url: str
    rounds: tuple[AuthoredRound, ...]

    def correct_answer(self, position: int) -> AnswerBody:
        item = self.rounds[position]
        reason = next((option.id for option in item.reason_options if option.correct), None)
        return {
            "round_id": item.round_id,
            "selected_index": item.lie_index,
            "reason_id": reason if item.lie_index is not None else None,
            "checked_source": True,
            "elapsed_ms": 2000,
        }
