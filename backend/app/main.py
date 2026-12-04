"""FastAPI entry point for the solar-system game."""

import os
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from http import HTTPStatus
from pathlib import Path
from random import SystemRandom
from typing import Annotated, Final
from uuid import UUID

from fastapi import FastAPI, Query
from pydantic import BaseModel, Field

from app.answers import AnswerInput, AnswerResult
from app.catalog import SESSION_SIZE, RoundCatalog
from app.models import AuthoredRound, PlayRound, Unit
from app.sessions import SessionCreated, SessionState, SessionStore, StartSession

SAMPLE_FILE: Final = Path(__file__).resolve().parents[1] / "data" / "rounds.sample.json"
DEFAULT_DB: Final = SAMPLE_FILE.with_name("sessions.sqlite3")


class RoundQuery(BaseModel, frozen=True):
    """The unit and game length supported by the first demo."""

    unit: Unit = "solar"
    count: Annotated[int, Field(ge=SESSION_SIZE, le=SESSION_SIZE)] = SESSION_SIZE
    session_id: UUID | None = None


def create_app(rounds_file: Path, session_db: Path = DEFAULT_DB) -> FastAPI:
    """Build the API with the selected catalog and persistent session store."""
    catalog = RoundCatalog.load(rounds_file)
    sessions = SessionStore(session_db)

    @asynccontextmanager
    async def lifespan(_api: FastAPI) -> AsyncGenerator[None, None]:
        sessions.initialize()
        yield

    api = FastAPI(title="AI 거짓말 탐정", version="0.1.0", lifespan=lifespan)

    @api.get("/api/rounds", response_model=list[PlayRound], summary="태양계 한 판 조회")
    def get_rounds(query: Annotated[RoundQuery, Query()]) -> list[AuthoredRound]:
        """한 판의 문장, 근거, 이유 선택지를 난이도순으로 돌려줍니다."""
        if query.session_id is not None:
            return list(sessions.read(query.session_id).rounds)
        return catalog.draw(SystemRandom())

    @api.post("/api/sessions", status_code=HTTPStatus.CREATED, summary="게임 세션 시작")
    def start_session(body: StartSession) -> SessionCreated:
        """다섯 라운드를 배정하고 같은 게임을 이어갈 세션 ID를 반환합니다."""
        state = SessionState(nickname=body.nickname, rounds=tuple(catalog.draw(SystemRandom())))
        return SessionCreated(session_id=sessions.create(state))

    @api.post("/api/sessions/{session_id}/answers", summary="라운드 판정 제출")
    def submit_answer(session_id: UUID, body: AnswerInput) -> AnswerResult:
        """배정 순서대로 채점하고 재시도에는 원래 결과를 돌려줍니다."""
        return sessions.submit(session_id, body)

    return api


app = create_app(
    Path(os.environ.get("ROUNDS_FILE", SAMPLE_FILE)),
    Path(os.environ.get("SESSIONS_DB", DEFAULT_DB)),
)
