from __future__ import annotations

from http import HTTPStatus
from random import Random
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient
from pydantic import JsonValue, TypeAdapter, ValidationError

from app.catalog import ROUND_FILE, RoundCatalog
from app.main import SAMPLE_FILE, create_app
from app.models import AuthoredRound, Difficulty, RoundDataError

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def samples() -> list[AuthoredRound]:
    return TypeAdapter(list[AuthoredRound]).validate_json(SAMPLE_FILE.read_bytes())


def write_catalog(directory: Path, rounds: list[AuthoredRound]) -> Path:
    path = directory / "rounds.json"
    _ = path.write_bytes(TypeAdapter(list[AuthoredRound]).dump_json(rounds))
    return path


@pytest.mark.parametrize("truth_level", ["easy", "normal", "hard"])
def test_draw_includes_exactly_one_true_round_at_any_difficulty(
    tmp_path: Path,
    samples: list[AuthoredRound],
    truth_level: Difficulty,
) -> None:
    truth = next(item for item in samples if item.lie_index is None)
    lie = next(item for item in samples if item.lie_index is not None)
    bank = [
        lie.model_copy(update={"difficulty": level, "round_id": f"{level}-{i}"})
        for level in ("easy", "normal", "hard")
        for i in range(3)
    ]
    bank.extend(
        truth.model_copy(update={"difficulty": truth_level, "round_id": f"truth-{i}"})
        for i in range(2)
    )
    catalog = RoundCatalog.load(write_catalog(tmp_path, bank))

    for seed in range(12):
        drawn = catalog.draw(Random(seed))

        assert [item.difficulty for item in drawn] == ["easy", "easy", "normal", "normal", "hard"]
        assert len({item.round_id for item in drawn}) == 5
        assert sum(item.lie_index is None for item in drawn) == 1


def test_custom_catalog_serves_only_truths_that_can_complete_a_game(
    tmp_path: Path,
    samples: list[AuthoredRound],
) -> None:
    truth = next(item for item in samples if item.lie_index is None)
    easy_lie = next(
        item for item in samples if item.difficulty == "easy" and item.lie_index is not None
    )
    bank = [item for item in samples if item.difficulty != "hard"]
    bank.append(easy_lie.model_copy(update={"round_id": "extra-easy-lie"}))
    bank.append(truth.model_copy(update={"difficulty": "hard", "round_id": "only-hard-round"}))
    api = create_app(write_catalog(tmp_path, bank))

    with TestClient(api) as client:
        response = client.get("/api/rounds")

    assert response.status_code == HTTPStatus.OK
    rounds = TypeAdapter(list[dict[str, JsonValue]]).validate_json(response.content)
    ids = [item["round_id"] for item in rounds]
    assert ids[-1] == "only-hard-round"
    assert truth.round_id not in ids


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


def test_authoring_schema_matches_the_loader() -> None:
    schema_file = SAMPLE_FILE.with_name("rounds.schema.json")
    schema = TypeAdapter(dict[str, JsonValue]).validate_json(schema_file.read_bytes())
    assert schema == {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        **ROUND_FILE.json_schema(),
    }
