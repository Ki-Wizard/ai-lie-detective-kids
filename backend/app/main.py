"""FastAPI entry point for the solar-system game."""

import os
from collections.abc import AsyncGenerator, Sequence
from contextlib import asynccontextmanager
from http import HTTPStatus
from pathlib import Path
from random import SystemRandom
from typing import Annotated, Final
from uuid import UUID

from fastapi import Cookie, FastAPI, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.answers import AnswerInput, AnswerResult
from app.catalog import SESSION_SIZE, RoundCatalog
from app.models import DEFAULT_GRADE_BAND, GradeBand, PlayRound, Unit
from app.reports import SessionReport
from app.sessions import SessionCreated, SessionState, SessionStore, StartSession

REVIEWED_FILE: Final = Path(__file__).resolve().parents[1] / "data" / "rounds.json"
SAMPLE_FILE: Final = REVIEWED_FILE.with_name("rounds.sample.json")
DEFAULT_DB: Final = REVIEWED_FILE.with_name("sessions.sqlite3")
SESSION_COOKIE: Final = "game_session"


class RoundQuery(BaseModel, frozen=True):
    """The unit and game length supported by the first demo."""

    unit: Unit = "solar"
    count: Annotated[int, Field(ge=SESSION_SIZE, le=SESSION_SIZE)] = SESSION_SIZE
    session_id: UUID | None = None
    grade_band: GradeBand = DEFAULT_GRADE_BAND


def create_app(rounds_file: Path | None = None, session_db: Path = DEFAULT_DB) -> FastAPI:
    """Build the API with the selected catalog and persistent session store."""
    if rounds_file is None:
        rounds_file = Path(os.environ.get("ROUNDS_FILE", REVIEWED_FILE))
    catalog = RoundCatalog.load(rounds_file, reviewed=rounds_file.resolve() == REVIEWED_FILE)
    sessions = SessionStore(session_db)

    @asynccontextmanager
    async def lifespan(_api: FastAPI) -> AsyncGenerator[None, None]:
        sessions.initialize()
        yield

    api = FastAPI(title="AI 거짓말 탐정", version="0.1.0", lifespan=lifespan)
    if frontend_origin := os.getenv("FRONTEND_ORIGIN", "").rstrip("/"):
        api.add_middleware(
            CORSMiddleware,
            allow_origins=[frontend_origin],
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type"],
        )

    @api.get("/api/rounds", response_model=list[PlayRound], summary="태양계 한 판 조회")
    def get_rounds(
        query: Annotated[RoundQuery, Query()],
        response: Response,
        game_session: Annotated[UUID | None, Cookie(alias=SESSION_COOKIE)] = None,
    ) -> Sequence[PlayRound]:
        """한 판의 문장, 근거, 이유 선택지를 난이도순으로 돌려줍니다."""
        response.headers["Cache-Control"] = "private, no-store"
        session_id = query.session_id or game_session
        if session_id is not None:
            return sessions.read(session_id).rounds
        return catalog.draw(SystemRandom(), query.grade_band)

    @api.post("/api/sessions", status_code=HTTPStatus.CREATED, summary="게임 세션 시작")
    def start_session(body: StartSession, response: Response) -> SessionCreated:
        """다섯 라운드를 배정하고 같은 게임을 이어갈 세션 ID를 반환합니다."""
        state = SessionState(
            nickname=body.nickname,
            grade_band=body.grade_band,
            rounds=tuple(catalog.draw(SystemRandom(), body.grade_band)),
        )
        session_id = sessions.create(state)
        response.set_cookie(
            SESSION_COOKIE, str(session_id), path="/api", httponly=True, samesite="lax"
        )
        return SessionCreated(session_id=session_id)

    @api.post("/api/sessions/{session_id}/answers", summary="라운드 판정 제출")
    def submit_answer(session_id: UUID, body: AnswerInput) -> AnswerResult:
        """배정 순서대로 채점하고 재시도에는 원래 결과를 돌려줍니다."""
        return sessions.submit(session_id, body)

    @api.get("/api/sessions/{session_id}/report", summary="부모 리포트 조회")
    def get_report(session_id: UUID, response: Response) -> SessionReport:
        """제출한 판정의 유형별 정답률과 판정 전 교과서 확인 비율을 반환합니다."""
        response.headers["Cache-Control"] = "private, no-store"
        return SessionReport.from_session(sessions.read(session_id))

    return api


app = create_app(session_db=Path(os.environ.get("SESSIONS_DB", DEFAULT_DB)))
