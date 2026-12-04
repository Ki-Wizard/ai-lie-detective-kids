"""Content-file and pre-verdict round schemas."""

from typing import Annotated, ClassVar, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StringConstraints, model_validator

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Index = Annotated[int, Field(strict=True, ge=0)]
Difficulty = Literal["easy", "normal", "hard"]
Unit = Literal["solar"]
LieType = Literal["L1", "L2", "L3", "L4"]


class RoundDataError(ValueError):
    """A round or catalog cannot satisfy the game rules."""


class Sentence(BaseModel, frozen=True):
    """A numbered statement spoken by the robot."""

    idx: Index
    text: Text


class ReasonOption(BaseModel, frozen=True):
    """One choice shown after the player makes a verdict."""

    id: Text
    text: Text


class KeyedReason(ReasonOption, frozen=True):
    """A reason option in the authored content file."""

    correct: StrictBool


class RoundContent(BaseModel, frozen=True):
    """Clues shared by the server and the player."""

    round_id: Text
    unit: Unit
    difficulty: Difficulty
    sentences: Annotated[tuple[Sentence, ...], Field(min_length=3, max_length=4)]
    source_refs: Annotated[tuple[Text, ...], Field(min_length=1)]


class PlayRound(RoundContent, frozen=True):
    """Fields available before the answer reveal."""

    reason_options: Annotated[tuple[ReasonOption, ...], Field(min_length=3, max_length=3)]


class AuthoredRound(RoundContent, frozen=True):
    """A complete record supplied by the content pipeline."""

    model_config: ClassVar[ConfigDict] = ConfigDict(
        json_schema_extra={
            "if": {"properties": {"lie_index": {"type": "null"}}},
            "then": {
                "properties": {"lie_type": {"type": "null"}, "correct_text": {"type": "null"}}
            },
            "else": {
                "properties": {"lie_type": {"type": "string"}, "correct_text": {"type": "string"}}
            },
        }
    )
    lie_index: Index | None
    lie_type: LieType | None
    correct_text: Text | None
    explanation: Text
    reason_options: Annotated[tuple[KeyedReason, ...], Field(min_length=3, max_length=3)]

    @model_validator(mode="after")
    def check_answer_key(self) -> Self:
        """Keep the answer key consistent with the displayed cards."""
        if [item.idx for item in self.sentences] != list(range(len(self.sentences))):
            msg = f"{self.round_id}: sentence indices must be contiguous and start at zero"
            raise RoundDataError(msg)
        if (self.lie_index is None) != (self.lie_type is None):
            msg = f"{self.round_id}: lie_index and lie_type must both be set or both be null"
            raise RoundDataError(msg)
        if self.lie_index is None and self.correct_text is not None:
            msg = f"{self.round_id}: correct_text must be null for an all-true round"
            raise RoundDataError(msg)
        if self.lie_index is not None and (
            self.lie_index >= len(self.sentences) or self.correct_text is None
        ):
            msg = f"{self.round_id}: a lie must identify a displayed card and have a correction"
            raise RoundDataError(msg)
        if len({option.id for option in self.reason_options}) != len(self.reason_options):
            msg = f"{self.round_id}: reason option IDs must be unique"
            raise RoundDataError(msg)
        if sum(option.correct for option in self.reason_options) != 1:
            msg = f"{self.round_id}: exactly one reason must be correct"
            raise RoundDataError(msg)
        return self
