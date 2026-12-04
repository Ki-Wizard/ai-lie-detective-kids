"""SQLite storage for a player's assigned rounds."""

from __future__ import annotations

import sqlite3
from contextlib import closing, contextmanager
from dataclasses import dataclass
from http import HTTPStatus
from typing import TYPE_CHECKING, Final
from uuid import UUID, uuid4

from fastapi import HTTPException
from pydantic import BaseModel, Json, TypeAdapter

from app.answers import AnswerInput, AnswerResult, Points, RecordedAnswer, grade_answer
from app.models import DEFAULT_GRADE_BAND, GradeBand, PlayRound, Text

if TYPE_CHECKING:
    from collections.abc import Generator
    from pathlib import Path


class StartSession(BaseModel, frozen=True, extra="forbid"):
    """A nickname starts a game without an account."""

    nickname: Text
    grade_band: GradeBand = DEFAULT_GRADE_BAND


class SessionCreated(BaseModel, frozen=True):
    """Handle used to retrieve the same game on later requests."""

    session_id: UUID


class SessionState(BaseModel, frozen=True):
    """Keep the assigned answer keys and scores stable for this game."""

    nickname: Text
    grade_band: GradeBand = DEFAULT_GRADE_BAND
    rounds: tuple[PlayRound, ...]
    answers: tuple[RecordedAnswer, ...] = ()

    def submit(self, body: AnswerInput) -> tuple[SessionState, AnswerResult]:
        """Accept only the next round, or replay the original receipt for a retry."""
        index = next(
            (i for i, item in enumerate(self.rounds) if item.round_id == body.round_id), None
        )
        if index is None:
            raise HTTPException(HTTPStatus.NOT_FOUND, "이 세션에 배정되지 않은 라운드입니다.")
        if index > len(self.answers):
            raise HTTPException(HTTPStatus.CONFLICT, "앞 라운드의 판정을 먼저 제출하세요.")

        if index == len(self.answers):
            grade = grade_answer(self.rounds[index], body)
            answers = (*self.answers, RecordedAnswer(submission=body, grade=grade))
            updated = self.model_copy(update={"answers": answers})
        else:
            previous = self.answers[index]
            if not previous.submission.same_decision(
                body, reason_graded=previous.grade.reason_correct is not None
            ):
                raise HTTPException(HTTPStatus.CONFLICT, "이미 제출한 판정입니다.")
            grade = previous.grade
            updated = self

        number = index + 1
        return updated, AnswerResult(
            round_id=body.round_id,
            is_correct=grade.verdict_correct,
            reason_correct=grade.reason_correct,
            points=Points(
                base=10 if grade.verdict_correct else 0,
                check=grade.source_bonus,
                reason=grade.reason_bonus,
            ),
            round_score=grade.points,
            total_score=sum(result.grade.points for result in updated.answers[:number]),
        )


_STATE_ROWS: Final = TypeAdapter(list[tuple[Json[SessionState]]])


@dataclass(frozen=True, slots=True)
class SessionStore:
    """Use a separate, short-lived SQLite connection per operation."""

    path: Path

    @contextmanager
    def _connection(self) -> Generator[sqlite3.Connection, None, None]:
        with closing(sqlite3.connect(self.path)) as db, db:
            yield db

    def initialize(self) -> None:
        """Create the database before accepting requests."""
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connection() as db:
            _ = db.execute(
                "CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, state TEXT NOT NULL)"
            )

    def create(self, state: SessionState) -> UUID:
        """Save the complete draw atomically before returning its ID."""
        session_id = uuid4()
        with self._connection() as db:
            _ = db.execute(
                "INSERT INTO sessions (id, state) VALUES (?, ?)",
                (str(session_id), state.model_dump_json()),
            )
        return session_id

    def read(self, session_id: UUID) -> SessionState:
        """Retrieve the original content even after the catalog has changed."""
        with self._connection() as db:
            return self._read(db, session_id)

    def submit(self, session_id: UUID, body: AnswerInput) -> AnswerResult:
        """Serialize concurrent submissions across connections and server workers."""
        with self._connection() as db:
            _ = db.execute("BEGIN IMMEDIATE")
            state = self._read(db, session_id)
            updated, receipt = state.submit(body)
            if updated is not state:
                _ = db.execute(
                    "UPDATE sessions SET state = ? WHERE id = ?",
                    (updated.model_dump_json(), str(session_id)),
                )
        return receipt

    @staticmethod
    def _read(db: sqlite3.Connection, session_id: UUID) -> SessionState:
        rows = _STATE_ROWS.validate_python(
            db.execute("SELECT state FROM sessions WHERE id = ?", (str(session_id),)).fetchall(),
        )
        if not rows:
            raise HTTPException(HTTPStatus.NOT_FOUND, "세션을 찾을 수 없습니다.")
        return rows[0][0]
