"""Saved professors for the current user."""

from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from app.api.dependencies import DatabaseDep, UserDep
from app.api.routes.common import commit, get_owned, professor_detail
from app.models import Professor, SavedProfessor
from app.schemas.profmat import SavedProfessorRead

router = APIRouter(tags=["Saved professors"])


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SavedProfessorInput(Payload):
    professor_id: UUID
    note: str | None = Field(default=None, max_length=2000)


def _read(session, saved: SavedProfessor) -> SavedProfessorRead:
    professor = session.get(Professor, saved.professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")
    return SavedProfessorRead(
        id=saved.id,
        professor_id=saved.professor_id,
        professor=professor_detail(session, professor),
        note=saved.note,
        created_at=saved.created_at,
    )


def list_saved(user: UserDep, session: DatabaseDep) -> list[SavedProfessorRead]:
    rows = session.scalars(
        select(SavedProfessor)
        .where(SavedProfessor.user_id == user.id)
        .order_by(SavedProfessor.created_at.desc())
    )
    return [_read(session, row) for row in rows]


def save_professor(
    data: SavedProfessorInput, user: UserDep, session: DatabaseDep
) -> SavedProfessorRead:
    if session.get(Professor, data.professor_id) is None:
        raise HTTPException(status_code=404, detail="Professor not found")
    saved = session.scalars(
        select(SavedProfessor).where(
            SavedProfessor.user_id == user.id,
            SavedProfessor.professor_id == data.professor_id,
        )
    ).first()
    if saved is None:
        saved = commit(
            session,
            SavedProfessor(
                user_id=user.id,
                professor_id=data.professor_id,
                note=data.note,
            ),
        )
    elif data.note is not None:
        saved.note = data.note
        saved = commit(session, saved)
    return _read(session, saved)


def delete_saved(saved_id: UUID, user: UserDep, session: DatabaseDep) -> dict[str, str]:
    session.delete(get_owned(session, SavedProfessor, saved_id, user.id))
    session.commit()
    return {"status": "deleted"}


router.add_api_route(
    "/me/saved-professors",
    list_saved,
    methods=["GET"],
    response_model=list[SavedProfessorRead],
)
router.add_api_route(
    "/me/saved-professors",
    save_professor,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=SavedProfessorRead,
)
router.add_api_route(
    "/me/saved-professors/{saved_id}",
    delete_saved,
    methods=["DELETE"],
    response_model=dict[str, str],
)
