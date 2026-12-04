"""Check the player-facing textbook panel against the content team's source text."""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING, Final

from app.models import RoundDataError

if TYPE_CHECKING:
    from collections.abc import Mapping

    from app.models import AuthoredRound, Unit

SOURCE_FILE: Final = Path(__file__).resolve().parents[1] / "data" / "source.txt"
MAX_SENTENCE_LENGTH: Final = 45
MAX_REASON_LENGTH: Final = 24
MAX_REASON_LENGTH_GAP: Final = 5
FIRST_HARD_LIE_INDEX: Final = 2


def source_file(unit: Unit = "solar") -> Path:
    """Solar keeps the original file name; other units use source.<unit>.txt."""
    return SOURCE_FILE if unit == "solar" else SOURCE_FILE.with_name(f"source.{unit}.txt")


def read_sources(unit: Unit = "solar") -> Mapping[str, str]:
    """Read textbook facts in panel order, preserving the original wording."""
    path = source_file(unit)
    facts: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            source_id, _, fact = line.partition(" ")
            if not fact or source_id in facts:
                msg = f"{path.name}: invalid or duplicate source line {source_id}"
                raise RoundDataError(msg)
            facts[source_id] = fact
    return facts


def check_sources(item: AuthoredRound, facts: Mapping[str, str]) -> None:
    """Validate source-linked submissions while accepting older text-only catalogs."""
    if not item.source_ref_ids and all(s.source_ids is None for s in item.sentences):
        return

    required = set(item.source_ref_ids)
    for sentence in item.sentences:
        if sentence.source_ids is None:
            msg = f"{item.round_id}: sentence {sentence.idx} needs source_ids"
            raise RoundDataError(msg)
        required.update(sentence.source_ids)

    unknown = required.difference(facts)
    if unknown:
        msg = f"{item.round_id}: unknown source IDs {', '.join(sorted(unknown))}"
        raise RoundDataError(msg)
    panel = set(item.source_refs)
    missing = sorted(source_id for source_id in required if facts[source_id] not in panel)
    if missing:
        msg = f"{item.round_id}: source_refs missing evidence for {', '.join(missing)}"
        raise RoundDataError(msg)
    if item.source_refs != tuple(fact for fact in facts.values() if fact in panel):
        msg = f"{item.round_id}: source_refs must be exact, unique source lines in textbook order"
        raise RoundDataError(msg)

    _check_card_text(item)


def _check_card_text(item: AuthoredRound) -> None:
    if any(len(s.text) > MAX_SENTENCE_LENGTH for s in item.sentences):
        msg = f"{item.round_id}: a sentence exceeds {MAX_SENTENCE_LENGTH} characters"
        raise RoundDataError(msg)
    if item.lie_index is None:
        if item.source_ref_ids or not item.explanation.startswith("이번엔 전부 사실이었어"):
            msg = f"{item.round_id}: check the all-true opening and remove any correction IDs"
            raise RoundDataError(msg)
        return
    if item.difficulty == "hard" and item.lie_index < FIRST_HARD_LIE_INDEX:
        msg = f"{item.round_id}: a hard lie must be at index {FIRST_HARD_LIE_INDEX} or later"
        raise RoundDataError(msg)
    if any(
        len(card.text) > MAX_REASON_LENGTH or not card.text.endswith("라서")
        for card in item.reason_options
    ):
        msg = (
            f"{item.round_id}: evidence cards must end in 라서 and fit in {MAX_REASON_LENGTH} chars"
        )
        raise RoundDataError(msg)
    lengths = [len(card.text) for card in item.reason_options]
    if max(lengths) - min(lengths) > MAX_REASON_LENGTH_GAP:
        msg = (
            f"{item.round_id}: evidence card lengths must differ by at most {MAX_REASON_LENGTH_GAP}"
        )
        raise RoundDataError(msg)
