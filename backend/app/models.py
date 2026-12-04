"""Round format shared by the content pipeline, game API and static frontend."""

from typing import Annotated, ClassVar, Final, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StringConstraints, model_validator

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Index = Annotated[int, Field(strict=True, ge=0)]
Difficulty = Literal["easy", "normal", "hard"]
# 태양계, 동물의 생활, 식물의 한살이, 물의 변신, 우리 몸
Unit = Literal["solar", "animal", "plant", "water", "body"]
# 저학년(1~3학년)과 고학년(4~6학년). 같은 단원을 수준별 문제 묶음으로 나눈다.
Level = Literal["low", "high"]
UNITS: Final[tuple[Unit, ...]] = ("solar", "animal", "plant", "water", "body")
LEVELS: Final[tuple[Level, ...]] = ("low", "high")
LieType = Literal["L1", "L2", "L3", "L4"]
EVIDENCE_COUNT: Final = 3
SourceId = Annotated[str, StringConstraints(pattern=r"^[A-E][0-9]{2}$")]
SourceLine = Annotated[str, StringConstraints(min_length=1, pattern=r"\S")]


class RoundDataError(ValueError):
    """A round or catalog cannot satisfy the game rules."""


class Sentence(BaseModel, frozen=True):
    """A numbered statement spoken by the robot."""

    idx: Index
    text: Text


class AuthoredSentence(Sentence, frozen=True):
    """Optional textbook references used when importing a round."""

    source_ids: Annotated[tuple[SourceId, ...], Field(min_length=1)] | None = None


class KeyedReason(BaseModel, frozen=True):
    """An evidence card used by the interactive and offline game."""

    id: Text
    text: Text
    correct: StrictBool


class PlayRound(BaseModel, frozen=True):
    """Snapshot served to the player for verdict, evidence and answer reveal."""

    round_id: Text
    unit: Unit
    difficulty: Difficulty
    sentences: Annotated[tuple[Sentence, ...], Field(min_length=3, max_length=4)]
    source_refs: Annotated[tuple[Text, ...], Field(min_length=1)]
    lie_index: Index | None
    lie_type: LieType | None
    correct_text: Text | None
    explanation: Text
    reason_options: Annotated[tuple[KeyedReason, ...], Field(max_length=EVIDENCE_COUNT)]


class AuthoredRound(PlayRound, frozen=True):
    """Validate new content on import, separately from already assigned games."""

    sentences: Annotated[tuple[AuthoredSentence, ...], Field(min_length=3, max_length=4)]
    source_refs: Annotated[tuple[SourceLine, ...], Field(min_length=1)]
    source_ref_ids: Annotated[tuple[SourceId, ...], Field(max_length=2)] = ()

    model_config: ClassVar[ConfigDict] = ConfigDict(
        json_schema_extra={
            "if": {"properties": {"lie_index": {"type": "null"}}},
            "then": {
                "properties": {
                    "lie_type": {"type": "null"},
                    "correct_text": {"type": "null"},
                    "difficulty": {"const": "normal"},
                    "reason_options": {"maxItems": 0},
                }
            },
            "else": {
                "properties": {
                    "lie_type": {"type": "string"},
                    "correct_text": {"type": "string"},
                    "reason_options": {
                        "minItems": EVIDENCE_COUNT,
                        "contains": {"properties": {"correct": {"const": True}}},
                        "minContains": 1,
                        "maxContains": 1,
                    },
                }
            },
        }
    )

    @model_validator(mode="after")
    def check_answer_key(self) -> Self:
        """Keep the answer key consistent with the displayed cards."""
        if [item.idx for item in self.sentences] != list(range(len(self.sentences))):
            msg = f"{self.round_id}: sentence indices must be contiguous and start at zero"
            raise RoundDataError(msg)
        if (self.lie_index is None) != (self.lie_type is None):
            msg = f"{self.round_id}: lie_index and lie_type must both be set or both be null"
            raise RoundDataError(msg)
        if self.lie_index is None:
            if self.correct_text is not None or self.difficulty != "normal" or self.reason_options:
                msg = (
                    f"{self.round_id}: an all-true round needs normal difficulty, "
                    "null correct_text and no reason_options"
                )
                raise RoundDataError(msg)
            return self
        if self.lie_index >= len(self.sentences) or self.correct_text is None:
            msg = f"{self.round_id}: a lie must identify a displayed card and have a correction"
            raise RoundDataError(msg)
        if len({option.id for option in self.reason_options}) != len(self.reason_options):
            msg = f"{self.round_id}: reason option IDs must be unique"
            raise RoundDataError(msg)
        if (
            len(self.reason_options) != EVIDENCE_COUNT
            or sum(option.correct for option in self.reason_options) != 1
        ):
            msg = f"{self.round_id}: provide three evidence cards with exactly one correct reason"
            raise RoundDataError(msg)
        return self
