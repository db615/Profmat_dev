"""Upload, parse and apply CVs."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse, RedirectResponse, Response
from sqlalchemy import select

from app.api.dependencies import DatabaseDep, SettingsDep, UserDep
from app.api.routes.common import get_owned
from app.api.routes.profile import profile_completeness
from app.core.database import utcnow
from app.models import CV, AcademicProfile, ResearchProfile
from app.schemas.profmat import CVApplyInput, CVApplyRead, CVRead
from app.services.cv import (
    APPLYABLE_FIELDS,
    GENERIC_CONTENT_TYPES,
    PARSER_VERSION,
    SUPPORTED_EXTENSIONS,
    CVStorage,
    CVValidationError,
    applyable_values,
    extension_for,
    extract_text,
    parse_cv,
)

router = APIRouter(tags=["CVs"])

_CONTENT_TYPES = {
    **SUPPORTED_EXTENSIONS,
    "application/zip": "docx",
    "application/x-pdf": "pdf",
}


async def _read_upload(file: UploadFile, limit: int) -> bytes:
    chunks: list[bytes] = []
    total = 0
    try:
        while chunk := await file.read(64 * 1024):
            total += len(chunk)
            if total > limit:
                raise HTTPException(
                    status_code=413,
                    detail=f"CV is larger than the {limit // (1024 * 1024)} MB limit.",
                )
            chunks.append(chunk)
    finally:
        await file.close()
    return b"".join(chunks)


async def upload_cv(
    user: UserDep,
    session: DatabaseDep,
    settings: SettingsDep,
    file: Annotated[UploadFile, File(description="PDF, DOCX or TXT CV")],
    version: Annotated[str | None, Form(max_length=50)] = None,
) -> CVRead:
    filename = (file.filename or "").strip()
    if not filename:
        raise HTTPException(status_code=400, detail="A CV file is required.")
    try:
        extension = extension_for(filename)
    except CVValidationError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if content_type and content_type not in GENERIC_CONTENT_TYPES:
        expected = _CONTENT_TYPES.get(content_type)
        if expected is not None and expected != extension:
            raise HTTPException(
                status_code=400,
                detail="The file type does not match the file extension.",
            )

    content = await _read_upload(file, settings.cv_max_bytes)
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded CV is empty.")

    try:
        text = extract_text(filename, content)
        parsed = parse_cv(text)
    except CVValidationError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    storage = CVStorage(settings.cv_storage_dir)
    storage_key = storage.save(user.id, extension, content)
    cv = CV(
        user_id=user.id,
        file_url="",
        version=(version or "").strip() or None,
        uploaded_at=utcnow(),
        original_filename=filename[:300],
        content_type=content_type or SUPPORTED_EXTENSIONS[extension],
        size_bytes=len(content),
        storage_key=storage_key,
        parse_status="PARSED",
        parser_version=PARSER_VERSION,
        parsed_data=parsed,
        text_content=text,
    )
    session.add(cv)
    try:
        session.flush()
        cv.file_url = f"/api/v1/me/cvs/{cv.id}/download"
        session.commit()
        session.refresh(cv)
    except Exception:
        session.rollback()
        storage.delete(storage_key)
        raise
    return cv


def get_cv(cv_id: UUID, user: UserDep, session: DatabaseDep) -> CVRead:
    return get_owned(session, CV, cv_id, user.id)


def download_cv(
    cv_id: UUID,
    user: UserDep,
    session: DatabaseDep,
    settings: SettingsDep,
) -> Response:
    cv = get_owned(session, CV, cv_id, user.id)
    if cv.storage_key:
        storage = CVStorage(settings.cv_storage_dir)
        try:
            path = storage.path(cv.storage_key)
        except FileNotFoundError as error:
            raise HTTPException(status_code=404, detail="Stored CV file not found.") from error
        return FileResponse(
            path,
            media_type=cv.content_type or "application/octet-stream",
            filename=cv.original_filename or path.name,
        )
    if cv.file_url.startswith(("http://", "https://")):
        return RedirectResponse(cv.file_url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)
    raise HTTPException(status_code=404, detail="CV file not available.")


def delete_cv(
    cv_id: UUID, user: UserDep, session: DatabaseDep, settings: SettingsDep
) -> dict[str, str]:
    cv = get_owned(session, CV, cv_id, user.id)
    storage_key = cv.storage_key
    session.delete(cv)
    session.commit()
    CVStorage(settings.cv_storage_dir).delete(storage_key)
    return {"status": "deleted"}


def apply_cv(
    cv_id: UUID,
    data: CVApplyInput,
    user: UserDep,
    session: DatabaseDep,
) -> CVApplyRead:
    cv = get_owned(session, CV, cv_id, user.id)
    values = applyable_values(cv.parsed_data)
    if not values:
        raise HTTPException(
            status_code=400,
            detail="This CV has no parsed fields to apply. Try uploading a text-based CV.",
        )

    requested = data.fields if data.fields is not None else list(values)
    unknown = sorted(set(requested) - set(APPLYABLE_FIELDS))
    if unknown:
        raise HTTPException(status_code=400, detail=f"Unknown field(s): {', '.join(unknown)}")

    academic = session.scalars(
        select(AcademicProfile).where(AcademicProfile.user_id == user.id)
    ).first()
    research = session.scalars(
        select(ResearchProfile).where(ResearchProfile.user_id == user.id)
    ).first()

    applied: list[str] = []
    skipped: list[str] = []
    for field in requested:
        if field not in values:
            skipped.append(field)
            continue
        value = values[field]
        if field == "full_name":
            target = user
        elif field in {
            "degree_level",
            "field_of_study",
            "previous_university",
            "gpa",
            "graduation_year",
            "english_test_score",
        }:
            if academic is None:
                academic = AcademicProfile(user_id=user.id)
                session.add(academic)
            target = academic
        else:
            if research is None:
                research = ResearchProfile(user_id=user.id)
                session.add(research)
            target = research

        current = getattr(target, field, None)
        if current and not data.overwrite:
            skipped.append(field)
            continue
        if current == value:
            skipped.append(field)
            continue
        setattr(target, field, value)
        applied.append(field)

    if not applied:
        return CVApplyRead(
            cv=cv,
            academic_profile=academic,
            research_profile=research,
            applied=[],
            skipped=skipped,
            completeness=profile_completeness(user, session),
        )

    session.commit()
    if academic is not None:
        session.refresh(academic)
    if research is not None:
        session.refresh(research)
    session.refresh(user)
    return CVApplyRead(
        cv=cv,
        academic_profile=academic,
        research_profile=research,
        applied=applied,
        skipped=skipped,
        completeness=profile_completeness(user, session),
    )


router.add_api_route(
    "/me/cvs/upload",
    upload_cv,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=CVRead,
)
router.add_api_route("/me/cvs/{cv_id}", get_cv, methods=["GET"], response_model=CVRead)
router.add_api_route(
    "/me/cvs/{cv_id}/download",
    download_cv,
    methods=["GET"],
    response_model=None,
    response_class=FileResponse,
)
router.add_api_route(
    "/me/cvs/{cv_id}",
    delete_cv,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/me/cvs/{cv_id}/apply",
    apply_cv,
    methods=["POST"],
    response_model=CVApplyRead,
)
