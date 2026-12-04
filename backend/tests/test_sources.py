from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

from app.catalog import ROUND_FILE, RoundCatalog
from app.main import SAMPLE_FILE
from app.models import AuthoredRound, RoundDataError
from app.sources import check_sources, read_sources

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def mixed_lie() -> AuthoredRound:
    return next(r for r in ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes()) if r.lie_type == "L3")


def test_sample_has_textbook_ids_on_every_sentence() -> None:
    facts = read_sources()
    assert len(facts) == 40
    for item in ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes()):
        assert all(s.source_ids for s in item.sentences)
        check_sources(item, facts)


def test_loader_rejects_unknown_source_id_with_round_id(tmp_path: Path) -> None:
    bad = tmp_path / "rounds.json"
    _ = bad.write_bytes(SAMPLE_FILE.read_bytes().replace(b'"A04"', b'"A99"'))
    with pytest.raises(RoundDataError, match=r"sample-solar-001.*A99"):
        _ = RoundCatalog.load(bad)


def test_old_catalog_with_plain_panel_text_still_loads(tmp_path: Path) -> None:
    items = ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes())
    path = tmp_path / "older.json"
    _ = path.write_bytes(
        ROUND_FILE.dump_json(
            items,
            exclude={"__all__": {"source_ref_ids": True, "sentences": {"__all__": {"source_ids"}}}},
        ).replace("이산화 탄소".encode(), "이산화탄소".encode())
    )
    assert RoundCatalog.load(path).truths


def test_a_mixture_of_linked_and_unlinked_sentences_is_rejected(mixed_lie: AuthoredRound) -> None:
    first, *rest = mixed_lie.sentences
    changed = mixed_lie.model_copy(
        update={"sentences": (first.model_copy(update={"source_ids": None}), *rest)}
    )
    with pytest.raises(RoundDataError, match="sentence 0 needs source_ids"):
        check_sources(changed, read_sources())


def test_correction_evidence_is_required_even_if_only_used_for_reveal(
    mixed_lie: AuthoredRound,
) -> None:
    facts = read_sources()
    panel = tuple(line for line in mixed_lie.source_refs if line != facts["A08"])
    with pytest.raises(RoundDataError, match="missing evidence for A08"):
        check_sources(mixed_lie.model_copy(update={"source_refs": panel}), facts)


def test_panel_can_include_correction_text_after_authoring_ids_are_removed(
    mixed_lie: AuthoredRound,
) -> None:
    check_sources(mixed_lie.model_copy(update={"source_ref_ids": ()}), read_sources())


@pytest.mark.parametrize(
    "extra", ["원문과 다른 문구", " 달은 지구의 위성이다.", "달은 지구의 위성이다. "]
)
def test_panel_must_match_textbook_lines_exactly(mixed_lie: AuthoredRound, extra: str) -> None:
    item = AuthoredRound.model_validate(
        mixed_lie.model_dump() | {"source_refs": (*mixed_lie.source_refs, extra)}
    )
    with pytest.raises(RoundDataError, match="exact, unique source lines"):
        check_sources(item, read_sources())


def test_panel_rejects_duplicate_or_unordered_evidence(mixed_lie: AuthoredRound) -> None:
    panel = mixed_lie.source_refs
    for changed in ((*panel, panel[-1]), tuple(reversed(panel))):
        with pytest.raises(RoundDataError, match="textbook order"):
            check_sources(mixed_lie.model_copy(update={"source_refs": changed}), read_sources())


def test_content_limits_apply_to_source_linked_rounds(mixed_lie: AuthoredRound) -> None:
    facts = read_sources()
    with pytest.raises(RoundDataError, match="hard lie"):
        check_sources(mixed_lie.model_copy(update={"difficulty": "hard"}), facts)
    first, *others = mixed_lie.sentences
    long_sentence = first.model_copy(update={"text": "가" * 46})
    with pytest.raises(RoundDataError, match="45 characters"):
        check_sources(
            mixed_lie.model_copy(update={"sentences": (long_sentence, *others)}),
            facts,
        )
    card, *remaining = mixed_lie.reason_options
    for text in ("교과서를 읽어서", "가" * 23 + "라서"):
        cards = (card.model_copy(update={"text": text}), *remaining)
        with pytest.raises(RoundDataError, match="evidence cards"):
            check_sources(mixed_lie.model_copy(update={"reason_options": cards}), facts)
    cards = (card.model_copy(update={"text": "별이라서"}), *remaining)
    with pytest.raises(RoundDataError, match="lengths must differ"):
        check_sources(mixed_lie.model_copy(update={"reason_options": cards}), facts)


def test_all_true_linked_round_has_neutral_opening_and_no_correction_ids() -> None:
    truth = next(
        r for r in ROUND_FILE.validate_json(SAMPLE_FILE.read_bytes()) if r.lie_index is None
    )
    facts = read_sources()
    for item in (
        truth.model_copy(update={"explanation": "모두 잘했어!"}),
        truth.model_copy(update={"source_ref_ids": ("C04",)}),
    ):
        with pytest.raises(RoundDataError, match="all-true"):
            check_sources(item, facts)
