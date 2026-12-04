"""Load a content catalog and draw one playable set of five rounds."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Final, Self

from pydantic import TypeAdapter

from app.models import DEFAULT_GRADE_BAND, AuthoredRound, Difficulty, GradeBand, RoundDataError
from app.sources import check_sources, read_sources

if TYPE_CHECKING:
    from collections.abc import Mapping
    from pathlib import Path
    from random import Random

MINIMUM_LIES: Final[Mapping[Difficulty, int]] = {"easy": 2, "normal": 1, "hard": 1}
SESSION_SIZE: Final = sum(MINIMUM_LIES.values()) + 1
HARD_ROUNDS_BY_GRADE: Final[Mapping[GradeBand, int]] = {"lower": 0, "middle": 1, "upper": 2}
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
    def load(cls, path: Path, *, reviewed: bool = False) -> Self:
        """Reject inconsistent or unplayable catalogs before serving requests."""
        rounds = ROUND_FILE.validate_json(path.read_bytes())
        if len({item.round_id for item in rounds}) != len(rounds):
            msg = f"{path.name}: round_id values must be unique"
            raise RoundDataError(msg)
        facts = read_sources()
        for item in rounds:
            check_sources(item, facts)

        lies: dict[Difficulty, tuple[AuthoredRound, ...]] = {
            level: tuple(
                item for item in rounds if item.difficulty == level and item.lie_index is not None
            )
            for level in MINIMUM_LIES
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
        if not truths or any(len(lies[level]) < count for level, count in MINIMUM_LIES.items()):
            msg = (
                f"{path.name}: need 2 easy, 2 normal and 1 hard round, "
                "with exactly one all-true normal round"
            )
            raise RoundDataError(msg)
        return cls(lies=lies, truths=truths)

    def draw(self, rng: Random, grade_band: GradeBand = DEFAULT_GRADE_BAND) -> list[AuthoredRound]:
        """Keep one true and one false normal round, then fill the grade's easy/hard mix."""
        normal = [rng.choice(self.lies["normal"]), rng.choice(self.truths)]
        rng.shuffle(normal)
        easy, hard = self.lies["easy"], self.lies["hard"]
        remaining = SESSION_SIZE - len(normal)
        # The five-round integration sample has fewer choices than the reviewed catalog.
        hard_count = min(len(hard), max(HARD_ROUNDS_BY_GRADE[grade_band], remaining - len(easy)))
        return [*rng.sample(easy, remaining - hard_count), *normal, *rng.sample(hard, hard_count)]
