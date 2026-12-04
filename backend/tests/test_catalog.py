from __future__ import annotations

from http import HTTPStatus
from random import Random
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient
from pydantic import JsonValue, TypeAdapter, ValidationError

from app.catalog import ROUND_FILE, RoundCatalog
from app.main import SAMPLE_FILE, create_app
from app.models import AuthoredRound, PlayRound, RoundDataError

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def samples() -> list[AuthoredRound]:
    return TypeAdapter(list[AuthoredRound]).validate_json(SAMPLE_FILE.read_bytes())


def write_catalog(directory: Path, rounds: list[AuthoredRound]) -> Path:
    path = directory / "rounds.json"
    _ = path.write_bytes(TypeAdapter(list[AuthoredRound]).dump_json(rounds))
    return path


def test_draw_places_exactly_one_true_round_in_either_normal_slot(
    tmp_path: Path,
    samples: list[AuthoredRound],
) -> None:
    truth = next(item for item in samples if item.lie_index is None)
    bank = [
        item.model_copy(update={"round_id": f"{item.round_id}-{i}"})
        for item in samples
        if item.lie_index is not None
        for i in range(3)
    ]
    bank.extend(truth.model_copy(update={"round_id": f"truth-{i}"}) for i in range(2))
    catalog = RoundCatalog.load(write_catalog(tmp_path, bank))

    observed_slots: set[int] = set()
    for seed in range(12):
        drawn = catalog.draw(Random(seed))

        assert [item.difficulty for item in drawn] == ["easy", "easy", "normal", "normal", "hard"]
        assert len({item.round_id for item in drawn}) == 5
        assert sum(item.lie_index is None for item in drawn) == 1
        observed_slots.add(next(i for i, item in enumerate(drawn) if item.lie_index is None))
    assert observed_slots == {2, 3}


def test_custom_catalog_serves_its_own_ids_and_reveal_keys(
    tmp_path: Path,
    samples: list[AuthoredRound],
) -> None:
    bank = [item.model_copy(update={"round_id": f"custom-{i}"}) for i, item in enumerate(samples)]
    api = create_app(write_catalog(tmp_path, bank))

    with TestClient(api) as client:
        response = client.get("/api/rounds")

    assert response.status_code == HTTPStatus.OK
    rounds = TypeAdapter(list[PlayRound]).validate_json(response.content)
    assert {item.round_id: item.model_dump() for item in rounds} == {
        item.round_id: PlayRound.model_validate(item.model_dump()).model_dump() for item in bank
    }


def test_duplicate_round_ids_fail_before_serving(
    tmp_path: Path, samples: list[AuthoredRound]
) -> None:
    path = write_catalog(tmp_path, [*samples, samples[0]])

    with pytest.raises(RoundDataError, match="round_id"):
        _ = create_app(path)


def test_catalog_that_cannot_fill_five_slots_fails_before_serving(
    tmp_path: Path,
    samples: list[AuthoredRound],
) -> None:
    path = write_catalog(tmp_path, [item for item in samples if item.difficulty != "hard"])

    with pytest.raises(RoundDataError, match="2 easy, 2 normal and 1 hard"):
        _ = create_app(path)


@pytest.fixture
def reviewed_bank(samples: list[AuthoredRound]) -> list[AuthoredRound]:
    return [
        item.model_copy(update={"round_id": f"{item.round_id}-{i}"})
        for item in samples
        for i in range(3)
    ]


def test_reviewed_catalog_keeps_the_five_round_draw(
    tmp_path: Path, reviewed_bank: list[AuthoredRound]
) -> None:
    catalog = RoundCatalog.load(write_catalog(tmp_path, reviewed_bank), reviewed=True)
    assert {level: len(group) for level, group in catalog.lies.items()} == {
        "easy": 6,
        "normal": 3,
        "hard": 3,
    }
    assert len(catalog.truths) == 3
    drawn = catalog.draw(Random(1))
    assert [r.difficulty for r in drawn] == ["easy", "easy", "normal", "normal", "hard"]
    assert sum(r.lie_index is None for r in drawn) == 1


def test_full_catalog_rejects_former_five_four_three_split(
    tmp_path: Path, reviewed_bank: list[AuthoredRound]
) -> None:
    i = next(i for i, item in enumerate(reviewed_bank) if item.difficulty == "easy")
    reviewed_bank[i] = reviewed_bank[i].model_copy(update={"difficulty": "normal"})
    with pytest.raises(RoundDataError, match=r"got.*'easy': 5, 'normal': 4"):
        _ = create_app(write_catalog(tmp_path, reviewed_bank))


def test_true_rounds_are_a_separate_quota(
    tmp_path: Path, reviewed_bank: list[AuthoredRound]
) -> None:
    i = next(i for i, item in enumerate(reviewed_bank) if item.lie_index is None)
    normal_lie = next(
        item for item in reviewed_bank if item.difficulty == "normal" and item.lie_index is not None
    )
    reviewed_bank[i] = normal_lie.model_copy(update={"round_id": "extra-normal-lie"})
    with pytest.raises(RoundDataError, match="2 all-true normal"):
        _ = RoundCatalog.load(write_catalog(tmp_path, reviewed_bank))


@pytest.mark.parametrize("size", [5, 14, 16])
def test_reviewed_file_requires_exactly_fifteen(
    tmp_path: Path, reviewed_bank: list[AuthoredRound], size: int
) -> None:
    extended = [*reviewed_bank, reviewed_bank[0].model_copy(update={"round_id": "extra"})]
    with pytest.raises(RoundDataError, match="needs 15 rounds"):
        _ = RoundCatalog.load(write_catalog(tmp_path, extended[:size]), reviewed=True)


def test_api_requires_a_full_catalog_at_the_delivery_path(
    tmp_path: Path, samples: list[AuthoredRound], monkeypatch: pytest.MonkeyPatch
) -> None:
    path = write_catalog(tmp_path, samples)
    monkeypatch.setattr("app.main.REVIEWED_FILE", path.resolve())

    with pytest.raises(RoundDataError, match="needs 15 rounds"):
        _ = create_app(path)


@pytest.mark.parametrize(
    ("patch", "field"),
    [
        ({"lie_index": None}, "lie_index"),
        ({"lie_index": 4}, "displayed card"),
        ({"correct_text": None}, "correction"),
    ],
)
def test_bad_answer_keys_fail_validation(
    samples: list[AuthoredRound],
    patch: dict[str, JsonValue],
    field: str,
) -> None:
    lie = next(item for item in samples if item.lie_index is not None)
    record = lie.model_dump() | patch

    with pytest.raises(ValidationError, match=field):
        _ = AuthoredRound.model_validate(record)


def test_all_true_round_uses_explanation_and_null_correction(samples: list[AuthoredRound]) -> None:
    truth = next(item for item in samples if item.lie_index is None)
    record = truth.model_dump() | {"correct_text": "replacement"}

    with pytest.raises(ValidationError, match="correct_text"):
        _ = AuthoredRound.model_validate(record)


@pytest.mark.parametrize(
    "change",
    [
        {"difficulty": "easy"},
        {"difficulty": "hard"},
        {"reason_options": [{"id": "a", "text": "x", "correct": True}]},
    ],
)
def test_new_all_true_content_requires_normal_difficulty_and_empty_evidence(
    samples: list[AuthoredRound],
    change: dict[str, JsonValue],
) -> None:
    truth = next(item for item in samples if item.lie_index is None)
    with pytest.raises(ValidationError, match="all-true"):
        _ = AuthoredRound.model_validate(truth.model_dump() | change)


def test_authoring_schema_matches_the_loader() -> None:
    schema_file = SAMPLE_FILE.with_name("rounds.schema.json")
    schema = TypeAdapter(dict[str, JsonValue]).validate_json(schema_file.read_bytes())
    assert schema == {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        **ROUND_FILE.json_schema(),
    }
