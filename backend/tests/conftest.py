from __future__ import annotations

from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from app.main import SAMPLE_FILE, create_app

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path


@pytest.fixture
def game_client(tmp_path: Path) -> Iterator[TestClient]:
    with TestClient(create_app(SAMPLE_FILE, tmp_path / "test.sqlite3")) as client:
        yield client
