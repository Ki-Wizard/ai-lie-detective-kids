"""Load a content catalog and draw one playable set of five rounds."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Final, Self

from pydantic import TypeAdapter

from app.models import AuthoredRound, Difficulty, RoundDataError, Unit
from app.sources import check_sources, read_sources

if TYPE_CHECKING:
    from collections.abc import Mapping
    from pathlib import Path
    from random import Random

SLOTS: Final[tuple[tuple[Difficulty, int], ...]] = (("easy", 2), ("normal", 2), ("hard", 1))
SESSION_SIZE: Final = sum(count for _, count in SLOTS)
ROUND_FILE: Final = TypeAdapter(tuple[AuthoredRound, ...])
REVIEWED_LIES: Final[Mapping[Difficulty, int]] = {"easy": 6, "normal": 3, "hard": 3}
REVIEWED_TRUTHS: Final = 3
REVIEWED_SIZE: Final = sum(REVIEWED_LIES.values()) + REVIEWED_TRUTHS


@dataclass(frozen=True, slots=True)
class RoundCatalog:
    """False rounds by difficulty and true rounds that can complete a whole game."""

    lies: Mapping[Difficulty, tuple[AuthoredRound, ...]]
    truths: tuple[AuthoredRound, ...]

    @classmethod
    def load(cls, path: Path, *, reviewed: bool = False, unit: Unit = "solar") -> Self:
        """Reject inconsistent or unplayable catalogs before serving requests."""
        rounds = ROUND_FILE.validate_json(path.read_bytes())
        if len({item.round_id for item in rounds}) != len(rounds):
            msg = f"{path.name}: round_id values must be unique"
            raise RoundDataError(msg)
        if any(item.unit != unit for item in rounds):
            msg = f"{path.name}: every round must belong to unit {unit}"
            raise RoundDataError(msg)
        facts = read_sources(unit)
        for item in rounds:
            check_sources(item, facts)

        lies: dict[Difficulty, tuple[AuthoredRound, ...]] = {
            level: tuple(
                item for item in rounds if item.difficulty == level and item.lie_index is not None
            )
            for level, _ in SLOTS
        }
        truths = tuple(item for item in rounds if item.lie_index is None)
        if reviewed or len(rounds) == REVIEWED_SIZE:
            actual = {level: len(group) for level, group in lies.items()}
            if actual != REVIEWED_LIES or len(truths) != REVIEWED_TRUTHS:
                msg = (
                    f"{path.name}: reviewed catalog needs {REVIEWED_SIZE} rounds. "
                    f"Expected lie counts {REVIEWED_LIES} and {REVIEWED_TRUTHS} all-true normal, "
                    f"got {actual} and {len(truths)} all-true normal"
                )
                raise RoundDataError(msg)
        if not truths or any(
            len(lies[level]) < count - int(level == "normal") for level, count in SLOTS
        ):
            msg = (
                f"{path.name}: need 2 easy, 2 normal and 1 hard round, "
                "with exactly one all-true normal round"
            )
            raise RoundDataError(msg)
        return cls(lies=lies, truths=truths)

    def draw(self, rng: Random) -> list[AuthoredRound]:
        """Choose the all-true round first, then fill each difficulty without replacement."""
        truth = rng.choice(self.truths)
        rounds: list[AuthoredRound] = []
        for level, count in SLOTS:
            if level == truth.difficulty:
                group = rng.sample(self.lies[level], count - 1)
                group.insert(rng.randrange(count), truth)
            else:
                group = rng.sample(self.lies[level], count)
            rounds.extend(group)
        return rounds
