"""Professor outreach, email records, history and checklists."""

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from app.api.dependencies import DatabaseDep, UserDep
from app.api.routes.common import checklist_with_items, commit, get_owned
from app.core.database import utcnow
from app.models import (
    Checklist,
    EmailRecord,
    Professor,
    ProfessorOutreach,
    ProfessorOutreachStageHistory,
)
from app.schemas.profmat import (
    ChecklistWithItemsRead,
    EmailRecordRead,
    ProfessorOutreachRead,
    ProfessorOutreachStageHistoryRead,
)

router = APIRouter(tags=["Outreach"])


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class OutreachInput(Payload):
    professor_id: UUID
    funding_id: UUID | None = None
    purpose: str = Field(max_length=2000)
    stage: str = Field(default="RESEARCHING", max_length=100)
    planned_send_at: datetime | None = None
    response_status: str = Field(default="PENDING", max_length=50)
    outcome: str | None = Field(default=None, max_length=100)


class OutreachPatch(Payload):
    funding_id: UUID | None = None
    purpose: str | None = Field(default=None, max_length=2000)
    stage: str | None = Field(default=None, max_length=100)
    planned_send_at: datetime | None = None
    follow_up_at: datetime | None = None
    response_status: str | None = Field(default=None, max_length=50)
    outcome: str | None = Field(default=None, max_length=100)


class StageInput(Payload):
    stage: str = Field(max_length=100)
    notes: str | None = None


class EmailInput(Payload):
    subject: str | None = Field(default=None, max_length=500)
    body: str | None = None
    direction: str = Field(max_length=20)
    response_summary: str | None = None


class EmailPatch(Payload):
    subject: str | None = Field(default=None, max_length=500)
    body: str | None = None
    direction: str | None = Field(default=None, max_length=20)
    response_summary: str | None = None


def list_outreach(user: UserDep, session: DatabaseDep) -> list[ProfessorOutreachRead]:
    return list(
        session.scalars(select(ProfessorOutreach).where(ProfessorOutreach.user_id == user.id))
    )


def create_outreach(
    data: OutreachInput, user: UserDep, session: DatabaseDep
) -> ProfessorOutreachRead:
    if session.get(Professor, data.professor_id) is None:
        raise HTTPException(status_code=404, detail="Professor not found")
    return commit(session, ProfessorOutreach(user_id=user.id, **data.model_dump()))


def get_outreach(outreach_id: UUID, user: UserDep, session: DatabaseDep) -> ProfessorOutreachRead:
    return get_owned(session, ProfessorOutreach, outreach_id, user.id)


def update_outreach(
    outreach_id: UUID, data: OutreachPatch, user: UserDep, session: DatabaseDep
) -> ProfessorOutreachRead:
    outreach = get_owned(session, ProfessorOutreach, outreach_id, user.id)
    updates = data.model_dump(exclude_unset=True)
    new_stage = updates.get("stage")
    if new_stage is not None and new_stage != outreach.stage:
        session.add(
            ProfessorOutreachStageHistory(
                outreach_id=outreach.id,
                previous_stage=outreach.stage,
                new_stage=new_stage,
            )
        )
    for key, value in updates.items():
        setattr(outreach, key, value)
    return commit(session, outreach)


def update_outreach_stage(
    outreach_id: UUID, data: StageInput, user: UserDep, session: DatabaseDep
) -> ProfessorOutreachRead:
    outreach = get_owned(session, ProfessorOutreach, outreach_id, user.id)
    old = outreach.stage
    outreach.stage = data.stage
    session.add(
        ProfessorOutreachStageHistory(
            outreach_id=outreach.id,
            previous_stage=old,
            new_stage=data.stage,
            notes=data.notes,
        )
    )
    return commit(session, outreach)


def delete_outreach(outreach_id: UUID, user: UserDep, session: DatabaseDep) -> dict[str, str]:
    outreach = get_owned(session, ProfessorOutreach, outreach_id, user.id)
    session.delete(outreach)
    session.commit()
    return {"status": "deleted"}


def outreach_history(
    outreach_id: UUID, user: UserDep, session: DatabaseDep
) -> list[ProfessorOutreachStageHistoryRead]:
    get_owned(session, ProfessorOutreach, outreach_id, user.id)
    return list(
        session.scalars(
            select(ProfessorOutreachStageHistory)
            .where(ProfessorOutreachStageHistory.outreach_id == outreach_id)
            .order_by(ProfessorOutreachStageHistory.changed_at)
        )
    )


def list_emails(outreach_id: UUID, user: UserDep, session: DatabaseDep) -> list[EmailRecordRead]:
    get_owned(session, ProfessorOutreach, outreach_id, user.id)
    return list(
        session.scalars(
            select(EmailRecord)
            .where(EmailRecord.outreach_id == outreach_id)
            .order_by(EmailRecord.sent_at, EmailRecord.received_at, EmailRecord.id)
        )
    )


def add_email(
    outreach_id: UUID, data: EmailInput, user: UserDep, session: DatabaseDep
) -> EmailRecordRead:
    get_owned(session, ProfessorOutreach, outreach_id, user.id)
    email = EmailRecord(outreach_id=outreach_id, **data.model_dump())
    if data.direction.upper() == "OUTBOUND":
        email.sent_at = utcnow()
    elif data.direction.upper() == "INBOUND":
        email.received_at = utcnow()
    return commit(session, email)


def _require_email(session, outreach_id: UUID, email_id: UUID) -> EmailRecord:
    email = session.get(EmailRecord, email_id)
    if email is None or email.outreach_id != outreach_id:
        raise HTTPException(status_code=404, detail="Email record not found")
    return email


def update_email(
    outreach_id: UUID, email_id: UUID, data: EmailPatch, user: UserDep, session: DatabaseDep
) -> EmailRecordRead:
    get_owned(session, ProfessorOutreach, outreach_id, user.id)
    email = _require_email(session, outreach_id, email_id)
    updates = data.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(email, key, value)
    direction = (updates.get("direction") or email.direction or "").upper()
    if direction == "OUTBOUND" and email.sent_at is None:
        email.sent_at = utcnow()
    if direction == "INBOUND" and email.received_at is None:
        email.received_at = utcnow()
    return commit(session, email)


def delete_email(
    outreach_id: UUID, email_id: UUID, user: UserDep, session: DatabaseDep
) -> dict[str, str]:
    get_owned(session, ProfessorOutreach, outreach_id, user.id)
    session.delete(_require_email(session, outreach_id, email_id))
    session.commit()
    return {"status": "deleted"}


def outreach_checklist(
    outreach_id: UUID, user: UserDep, session: DatabaseDep
) -> list[ChecklistWithItemsRead]:
    get_owned(session, ProfessorOutreach, outreach_id, user.id)
    checklists = session.scalars(
        select(Checklist)
        .where(
            Checklist.professor_outreach_id == outreach_id,
            Checklist.user_id == user.id,
        )
        .order_by(Checklist.title)
    )
    return [checklist_with_items(session, checklist) for checklist in checklists]


router.add_api_route(
    "/outreach", list_outreach, methods=["GET"], response_model=list[ProfessorOutreachRead]
)
router.add_api_route(
    "/outreach",
    create_outreach,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ProfessorOutreachRead,
)
router.add_api_route(
    "/outreach/{outreach_id}",
    get_outreach,
    methods=["GET"],
    response_model=ProfessorOutreachRead,
)
router.add_api_route(
    "/outreach/{outreach_id}",
    update_outreach,
    methods=["PATCH"],
    response_model=ProfessorOutreachRead,
)
router.add_api_route(
    "/outreach/{outreach_id}",
    delete_outreach,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/outreach/{outreach_id}/stage",
    update_outreach_stage,
    methods=["PATCH"],
    response_model=ProfessorOutreachRead,
)
router.add_api_route(
    "/outreach/{outreach_id}/history",
    outreach_history,
    methods=["GET"],
    response_model=list[ProfessorOutreachStageHistoryRead],
)
router.add_api_route(
    "/outreach/{outreach_id}/emails",
    list_emails,
    methods=["GET"],
    response_model=list[EmailRecordRead],
)
router.add_api_route(
    "/outreach/{outreach_id}/emails",
    add_email,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=EmailRecordRead,
)
router.add_api_route(
    "/outreach/{outreach_id}/emails/{email_id}",
    update_email,
    methods=["PATCH"],
    response_model=EmailRecordRead,
)
router.add_api_route(
    "/outreach/{outreach_id}/emails/{email_id}",
    delete_email,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/outreach/{outreach_id}/checklist",
    outreach_checklist,
    methods=["GET"],
    response_model=list[ChecklistWithItemsRead],
)
