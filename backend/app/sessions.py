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

from app.models import AuthoredRound, Text

if TYPE_CHECKING:
    from collections.abc import Generator
    from pathlib import Path


class StartSession(BaseModel, frozen=True, extra="forbid"):
    """A nickname starts a game without an account."""

    nickname: Text


class SessionCreated(BaseModel, frozen=True):
    """Handle used to retrieve the same game on later requests."""

    session_id: UUID


class SessionState(BaseModel, frozen=True):
    """Snapshot of the content and its private key when a game begins."""

    nickname: Text
    rounds: tuple[AuthoredRound, ...]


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

    @staticmethod
    def _read(db: sqlite3.Connection, session_id: UUID) -> SessionState:
        rows = _STATE_ROWS.validate_python(
            db.execute("SELECT state FROM sessions WHERE id = ?", (str(session_id),)).fetchall(),
        )
        if not rows:
            raise HTTPException(HTTPStatus.NOT_FOUND, "세션을 찾을 수 없습니다.")
        return rows[0][0]
