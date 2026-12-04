"""FastAPI entry point for the solar-system game."""

import os
from pathlib import Path
from random import SystemRandom
from typing import Annotated, Final

from fastapi import FastAPI, Query
from pydantic import BaseModel, Field

from app.catalog import SESSION_SIZE, RoundCatalog
from app.models import AuthoredRound, PlayRound, Unit

SAMPLE_FILE: Final = Path(__file__).resolve().parents[1] / "data" / "rounds.sample.json"


class RoundQuery(BaseModel, frozen=True):
    """The unit and game length supported by the first demo."""

    unit: Unit = "solar"
    count: Annotated[int, Field(ge=SESSION_SIZE, le=SESSION_SIZE)] = SESSION_SIZE


def create_app(rounds_file: Path) -> FastAPI:
    """Load the selected catalog once for this app instance."""
    catalog = RoundCatalog.load(rounds_file)
    api = FastAPI(title="AI 거짓말 탐정", version="0.1.0")

    @api.get("/api/rounds", response_model=list[PlayRound], summary="태양계 한 판 조회")
    def get_rounds(_query: Annotated[RoundQuery, Query()]) -> list[AuthoredRound]:
        """한 판의 문장, 근거, 이유 선택지를 난이도순으로 돌려줍니다."""
        return catalog.draw(SystemRandom())

    return api


app = create_app(Path(os.environ.get("ROUNDS_FILE", SAMPLE_FILE)))
