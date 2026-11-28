"""Checklists for outreach and university applications."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from app.api.dependencies import DatabaseDep, UserDep
from app.api.routes.common import checklist_with_items, commit, get_owned
from app.core.database import utcnow
from app.models import Checklist, ChecklistItem, ProfessorOutreach, UniversityApplication
from app.schemas.profmat import ChecklistItemRead, ChecklistWithItemsRead

router = APIRouter(tags=["Checklists"])


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ChecklistInput(Payload):
    professor_outreach_id: UUID | None = None
    university_application_id: UUID | None = None
    title: str = Field(max_length=300)
    checklist_type: str = Field(max_length=100)
    status: str = Field(default="OPEN", max_length=50)


class ChecklistPatch(Payload):
    title: str | None = Field(default=None, max_length=300)
    checklist_type: str | None = Field(default=None, max_length=100)
    status: str | None = Field(default=None, max_length=50)


class ChecklistItemInput(Payload):
    title: str = Field(max_length=300)
    description: str | None = None
    due_date: date | None = None
    notes: str | None = None


class ChecklistItemPatch(Payload):
    title: str | None = Field(default=None, max_length=300)
    description: str | None = None
    status: str | None = Field(default=None, max_length=50)
    due_date: date | None = None
    notes: str | None = None


def list_checklists(user: UserDep, session: DatabaseDep) -> list[ChecklistWithItemsRead]:
    checklists = session.scalars(
        select(Checklist).where(Checklist.user_id == user.id).order_by(Checklist.title)
    )
    return [checklist_with_items(session, checklist) for checklist in checklists]


def create_checklist(
    data: ChecklistInput, user: UserDep, session: DatabaseDep
) -> ChecklistWithItemsRead:
    if bool(data.professor_outreach_id) == bool(data.university_application_id):
        raise HTTPException(
            status_code=422,
            detail="Exactly one of professor_outreach_id or university_application_id is required",
        )
    if data.university_application_id:
        get_owned(session, UniversityApplication, data.university_application_id, user.id)
    if data.professor_outreach_id:
        get_owned(session, ProfessorOutreach, data.professor_outreach_id, user.id)
    checklist = commit(session, Checklist(user_id=user.id, **data.model_dump()))
    return checklist_with_items(session, checklist)


def get_checklist(
    checklist_id: UUID, user: UserDep, session: DatabaseDep
) -> ChecklistWithItemsRead:
    return checklist_with_items(session, get_owned(session, Checklist, checklist_id, user.id))


def update_checklist(
    checklist_id: UUID, data: ChecklistPatch, user: UserDep, session: DatabaseDep
) -> ChecklistWithItemsRead:
    checklist = get_owned(session, Checklist, checklist_id, user.id)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(checklist, key, value)
    checklist = commit(session, checklist)
    return checklist_with_items(session, checklist)


def delete_checklist(checklist_id: UUID, user: UserDep, session: DatabaseDep) -> dict[str, str]:
    session.delete(get_owned(session, Checklist, checklist_id, user.id))
    session.commit()
    return {"status": "deleted"}


def list_checklist_items(
    checklist_id: UUID, user: UserDep, session: DatabaseDep
) -> list[ChecklistItemRead]:
    get_owned(session, Checklist, checklist_id, user.id)
    return list(
        session.scalars(
            select(ChecklistItem)
            .where(ChecklistItem.checklist_id == checklist_id)
            .order_by(ChecklistItem.title)
        )
    )


def add_checklist_item(
    checklist_id: UUID, data: ChecklistItemInput, user: UserDep, session: DatabaseDep
) -> ChecklistItemRead:
    get_owned(session, Checklist, checklist_id, user.id)
    return commit(
        session, ChecklistItem(checklist_id=checklist_id, status="TODO", **data.model_dump())
    )


def _require_item(session, checklist_id: UUID, item_id: UUID) -> ChecklistItem:
    item = session.get(ChecklistItem, item_id)
    if item is None or item.checklist_id != checklist_id:
        raise HTTPException(status_code=404, detail="Checklist item not found")
    return item


def update_checklist_item(
    checklist_id: UUID,
    item_id: UUID,
    data: ChecklistItemPatch,
    user: UserDep,
    session: DatabaseDep,
) -> ChecklistItemRead:
    get_owned(session, Checklist, checklist_id, user.id)
    item = _require_item(session, checklist_id, item_id)
    updates = data.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(item, key, value)
    if "status" in updates:
        item.completed_at = utcnow() if updates["status"] == "COMPLETED" else None
    return commit(session, item)


def complete_checklist_item(
    checklist_id: UUID, item_id: UUID, user: UserDep, session: DatabaseDep
) -> ChecklistItemRead:
    get_owned(session, Checklist, checklist_id, user.id)
    item = _require_item(session, checklist_id, item_id)
    item.status, item.completed_at = "COMPLETED", utcnow()
    return commit(session, item)


def delete_checklist_item(
    checklist_id: UUID, item_id: UUID, user: UserDep, session: DatabaseDep
) -> dict[str, str]:
    get_owned(session, Checklist, checklist_id, user.id)
    session.delete(_require_item(session, checklist_id, item_id))
    session.commit()
    return {"status": "deleted"}


router.add_api_route(
    "/checklists", list_checklists, methods=["GET"], response_model=list[ChecklistWithItemsRead]
)
router.add_api_route(
    "/checklists",
    create_checklist,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ChecklistWithItemsRead,
)
router.add_api_route(
    "/checklists/{checklist_id}",
    get_checklist,
    methods=["GET"],
    response_model=ChecklistWithItemsRead,
)
router.add_api_route(
    "/checklists/{checklist_id}",
    update_checklist,
    methods=["PATCH"],
    response_model=ChecklistWithItemsRead,
)
router.add_api_route(
    "/checklists/{checklist_id}",
    delete_checklist,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/checklists/{checklist_id}/items",
    list_checklist_items,
    methods=["GET"],
    response_model=list[ChecklistItemRead],
)
router.add_api_route(
    "/checklists/{checklist_id}/items",
    add_checklist_item,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ChecklistItemRead,
)
router.add_api_route(
    "/checklists/{checklist_id}/items/{item_id}",
    update_checklist_item,
    methods=["PATCH"],
    response_model=ChecklistItemRead,
)
router.add_api_route(
    "/checklists/{checklist_id}/items/{item_id}",
    delete_checklist_item,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/checklists/{checklist_id}/items/{item_id}/complete",
    complete_checklist_item,
    methods=["PATCH"],
    response_model=ChecklistItemRead,
)
