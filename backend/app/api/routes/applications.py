"""University applications, notes, documents, history and checklists."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from app.api.dependencies import DatabaseDep, UserDep
from app.api.routes.common import checklist_with_items, commit, get_owned
from app.core.database import utcnow
from app.models import (
    ApplicationDocument,
    ApplicationNote,
    Checklist,
    CourseProgram,
    UniversityApplication,
    UniversityApplicationStageHistory,
)
from app.schemas.profmat import (
    ApplicationDocumentRead,
    ApplicationNoteRead,
    ChecklistWithItemsRead,
    UniversityApplicationRead,
    UniversityApplicationStageHistoryRead,
)

router = APIRouter(tags=["Applications"])


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ApplicationInput(Payload):
    university_id: UUID
    course_program_id: UUID
    application_type: str | None = Field(default=None, max_length=100)
    stage: str = Field(default="SAVED", max_length=100)
    deadline: date | None = None
    application_reference: str | None = Field(default=None, max_length=200)


class ApplicationPatch(Payload):
    application_type: str | None = Field(default=None, max_length=100)
    stage: str | None = Field(default=None, max_length=100)
    deadline: date | None = None
    application_reference: str | None = Field(default=None, max_length=200)
    decision: str | None = Field(default=None, max_length=100)


class StageInput(Payload):
    stage: str = Field(max_length=100)
    notes: str | None = None


class DocumentInput(Payload):
    document_type: str = Field(max_length=100)
    file_url: str = Field(min_length=1, max_length=1000)
    status: str = Field(default="UPLOADED", max_length=50)


class NoteInput(Payload):
    body: str = Field(min_length=1, max_length=10000)


def list_applications(user: UserDep, session: DatabaseDep) -> list[UniversityApplicationRead]:
    return list(
        session.scalars(
            select(UniversityApplication)
            .where(UniversityApplication.user_id == user.id)
            .order_by(UniversityApplication.deadline, UniversityApplication.id)
        )
    )


def create_application(
    data: ApplicationInput, user: UserDep, session: DatabaseDep
) -> UniversityApplicationRead:
    program = session.get(CourseProgram, data.course_program_id)
    if program is None or program.university_id != data.university_id:
        raise HTTPException(
            status_code=422, detail="Program must belong to the selected university"
        )
    return commit(session, UniversityApplication(user_id=user.id, **data.model_dump()))


def get_application(
    application_id: UUID, user: UserDep, session: DatabaseDep
) -> UniversityApplicationRead:
    return get_owned(session, UniversityApplication, application_id, user.id)


def update_application(
    application_id: UUID, data: ApplicationPatch, user: UserDep, session: DatabaseDep
) -> UniversityApplicationRead:
    application = get_owned(session, UniversityApplication, application_id, user.id)
    updates = data.model_dump(exclude_unset=True)
    new_stage = updates.get("stage")
    if new_stage is not None and new_stage != application.stage:
        session.add(
            UniversityApplicationStageHistory(
                application_id=application.id,
                previous_stage=application.stage,
                new_stage=new_stage,
            )
        )
        if new_stage.upper() == "SUBMITTED" and application.submitted_at is None:
            application.submitted_at = utcnow()
    for key, value in updates.items():
        setattr(application, key, value)
    return commit(session, application)


def update_application_stage(
    application_id: UUID, data: StageInput, user: UserDep, session: DatabaseDep
) -> UniversityApplicationRead:
    application = get_owned(session, UniversityApplication, application_id, user.id)
    old = application.stage
    application.stage = data.stage
    if data.stage.upper() == "SUBMITTED" and application.submitted_at is None:
        application.submitted_at = utcnow()
    session.add(
        UniversityApplicationStageHistory(
            application_id=application.id,
            previous_stage=old,
            new_stage=data.stage,
            notes=data.notes,
        )
    )
    return commit(session, application)


def archive_application(
    application_id: UUID, user: UserDep, session: DatabaseDep
) -> UniversityApplicationRead:
    application = get_owned(session, UniversityApplication, application_id, user.id)
    if application.archived_at is None:
        old = application.stage
        application.archived_at = utcnow()
        application.stage = "ARCHIVED"
        session.add(
            UniversityApplicationStageHistory(
                application_id=application.id,
                previous_stage=old,
                new_stage="ARCHIVED",
                notes="Application archived",
            )
        )
    return commit(session, application)


def application_history(
    application_id: UUID, user: UserDep, session: DatabaseDep
) -> list[UniversityApplicationStageHistoryRead]:
    get_owned(session, UniversityApplication, application_id, user.id)
    return list(
        session.scalars(
            select(UniversityApplicationStageHistory)
            .where(UniversityApplicationStageHistory.application_id == application_id)
            .order_by(UniversityApplicationStageHistory.changed_at)
        )
    )


def list_notes(
    application_id: UUID, user: UserDep, session: DatabaseDep
) -> list[ApplicationNoteRead]:
    get_owned(session, UniversityApplication, application_id, user.id)
    return list(
        session.scalars(
            select(ApplicationNote)
            .where(ApplicationNote.university_application_id == application_id)
            .order_by(ApplicationNote.created_at)
        )
    )


def add_note(
    application_id: UUID, data: NoteInput, user: UserDep, session: DatabaseDep
) -> ApplicationNoteRead:
    get_owned(session, UniversityApplication, application_id, user.id)
    return commit(
        session,
        ApplicationNote(university_application_id=application_id, body=data.body),
    )


def _require_note(session, application_id: UUID, note_id: UUID) -> ApplicationNote:
    note = session.get(ApplicationNote, note_id)
    if note is None or note.university_application_id != application_id:
        raise HTTPException(status_code=404, detail="Application note not found")
    return note


def update_note(
    application_id: UUID, note_id: UUID, data: NoteInput, user: UserDep, session: DatabaseDep
) -> ApplicationNoteRead:
    get_owned(session, UniversityApplication, application_id, user.id)
    note = _require_note(session, application_id, note_id)
    note.body = data.body
    note.updated_at = utcnow()
    return commit(session, note)


def delete_note(
    application_id: UUID, note_id: UUID, user: UserDep, session: DatabaseDep
) -> dict[str, str]:
    get_owned(session, UniversityApplication, application_id, user.id)
    session.delete(_require_note(session, application_id, note_id))
    session.commit()
    return {"status": "deleted"}


def application_checklist(
    application_id: UUID, user: UserDep, session: DatabaseDep
) -> list[ChecklistWithItemsRead]:
    get_owned(session, UniversityApplication, application_id, user.id)
    checklists = session.scalars(
        select(Checklist)
        .where(
            Checklist.university_application_id == application_id,
            Checklist.user_id == user.id,
        )
        .order_by(Checklist.title)
    )
    return [checklist_with_items(session, checklist) for checklist in checklists]


def list_documents(
    application_id: UUID, user: UserDep, session: DatabaseDep
) -> list[ApplicationDocumentRead]:
    get_owned(session, UniversityApplication, application_id, user.id)
    return list(
        session.scalars(
            select(ApplicationDocument)
            .where(ApplicationDocument.university_application_id == application_id)
            .order_by(ApplicationDocument.uploaded_at)
        )
    )


def add_document(
    application_id: UUID, data: DocumentInput, user: UserDep, session: DatabaseDep
) -> ApplicationDocumentRead:
    get_owned(session, UniversityApplication, application_id, user.id)
    return commit(
        session,
        ApplicationDocument(university_application_id=application_id, **data.model_dump()),
    )


def _require_document(session, application_id: UUID, document_id: UUID) -> ApplicationDocument:
    document = session.get(ApplicationDocument, document_id)
    if document is None or document.university_application_id != application_id:
        raise HTTPException(status_code=404, detail="Application document not found")
    return document


def get_document(
    application_id: UUID, document_id: UUID, user: UserDep, session: DatabaseDep
) -> ApplicationDocumentRead:
    get_owned(session, UniversityApplication, application_id, user.id)
    return _require_document(session, application_id, document_id)


def delete_document(
    application_id: UUID, document_id: UUID, user: UserDep, session: DatabaseDep
) -> dict[str, str]:
    get_owned(session, UniversityApplication, application_id, user.id)
    session.delete(_require_document(session, application_id, document_id))
    session.commit()
    return {"status": "deleted"}


router.add_api_route(
    "/applications",
    list_applications,
    methods=["GET"],
    response_model=list[UniversityApplicationRead],
)
router.add_api_route(
    "/applications",
    create_application,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=UniversityApplicationRead,
)
router.add_api_route(
    "/applications/{application_id}",
    get_application,
    methods=["GET"],
    response_model=UniversityApplicationRead,
)
router.add_api_route(
    "/applications/{application_id}",
    update_application,
    methods=["PATCH"],
    response_model=UniversityApplicationRead,
)
router.add_api_route(
    "/applications/{application_id}/stage",
    update_application_stage,
    methods=["PATCH"],
    response_model=UniversityApplicationRead,
)
router.add_api_route(
    "/applications/{application_id}/archive",
    archive_application,
    methods=["POST"],
    response_model=UniversityApplicationRead,
)
router.add_api_route(
    "/applications/{application_id}/history",
    application_history,
    methods=["GET"],
    response_model=list[UniversityApplicationStageHistoryRead],
)
router.add_api_route(
    "/applications/{application_id}/notes",
    list_notes,
    methods=["GET"],
    response_model=list[ApplicationNoteRead],
)
router.add_api_route(
    "/applications/{application_id}/notes",
    add_note,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ApplicationNoteRead,
)
router.add_api_route(
    "/applications/{application_id}/notes/{note_id}",
    update_note,
    methods=["PATCH"],
    response_model=ApplicationNoteRead,
)
router.add_api_route(
    "/applications/{application_id}/notes/{note_id}",
    delete_note,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/applications/{application_id}/checklist",
    application_checklist,
    methods=["GET"],
    response_model=list[ChecklistWithItemsRead],
)
router.add_api_route(
    "/applications/{application_id}/documents",
    list_documents,
    methods=["GET"],
    response_model=list[ApplicationDocumentRead],
)
router.add_api_route(
    "/applications/{application_id}/documents",
    add_document,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ApplicationDocumentRead,
)
router.add_api_route(
    "/applications/{application_id}/documents/{document_id}",
    get_document,
    methods=["GET"],
    response_model=ApplicationDocumentRead,
)
router.add_api_route(
    "/applications/{application_id}/documents/{document_id}",
    delete_document,
    methods=["DELETE"],
    response_model=dict[str, str],
)
