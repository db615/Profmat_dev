"""Administrator user management and overview counters."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from pydantic import Field
from sqlalchemy import delete, or_, select

from app.api.dependencies import AdminDep, DatabaseDep
from app.api.routes.admin.common import Payload, apply, count, get_or_404, page
from app.models import (
    Country,
    CourseProgram,
    Department,
    Funding,
    News,
    Professor,
    ProfessorOutreach,
    RefreshSession,
    University,
    UniversityAdvertisement,
    UniversityApplication,
    User,
)
from app.schemas.admin import AdminSummaryRead, Page
from app.schemas.auth import UserRead

router = APIRouter(tags=["Admin users"])


class UserPatch(Payload):
    full_name: str | None = Field(default=None, max_length=200)
    role: Literal["USER", "ADMIN"] | None = None
    is_active: bool | None = None


def _admin_count(session) -> int:
    return count(session, User, User.role == "ADMIN")


def _revoke_sessions(session, user_id: UUID) -> None:
    session.execute(delete(RefreshSession).where(RefreshSession.user_id == user_id))


def list_users(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    role: Literal["USER", "ADMIN"] | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[UserRead]:
    stmt = select(User)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(pattern), User.full_name.ilike(pattern)))
    if role:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
    return page(session, stmt.order_by(User.created_at, User.id), limit, offset)


def get_user(user_id: UUID, _admin: AdminDep, session: DatabaseDep) -> UserRead:
    return get_or_404(session, User, user_id, "User")


def update_user(user_id: UUID, data: UserPatch, admin: AdminDep, session: DatabaseDep) -> UserRead:
    user = get_or_404(session, User, user_id, "User")
    changes = data.model_dump(exclude_unset=True)
    if changes.get("role") is None:
        changes.pop("role", None)
    if changes.get("is_active") is None:
        changes.pop("is_active", None)
    if not changes:
        raise HTTPException(status_code=400, detail="No changes supplied")

    demoting = changes.get("role") == "USER"
    deactivating = changes.get("is_active") is False
    if user.id == admin.id and (demoting or deactivating):
        raise HTTPException(status_code=400, detail="You cannot demote or deactivate yourself")
    if user.role == "ADMIN" and (demoting or deactivating) and _admin_count(session) <= 1:
        raise HTTPException(status_code=400, detail="At least one administrator is required")

    apply(user, data)
    if deactivating:
        _revoke_sessions(session, user.id)
    session.commit()
    session.refresh(user)
    return user


def delete_user(user_id: UUID, admin: AdminDep, session: DatabaseDep) -> dict[str, str]:
    user = get_or_404(session, User, user_id, "User")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    if user.role == "ADMIN" and _admin_count(session) <= 1:
        raise HTTPException(status_code=400, detail="At least one administrator is required")
    _revoke_sessions(session, user.id)
    session.delete(user)
    session.commit()
    return {"status": "deleted"}


def summary(_admin: AdminDep, session: DatabaseDep) -> AdminSummaryRead:
    return AdminSummaryRead(
        users=count(session, User),
        active_users=count(session, User, User.is_active.is_(True)),
        admins=count(session, User, User.role == "ADMIN"),
        countries=count(session, Country),
        universities=count(session, University),
        departments=count(session, Department),
        professors=count(session, Professor),
        visible_professors=count(
            session, Professor, Professor.is_visible.is_(True), Professor.archived_at.is_(None)
        ),
        programs=count(session, CourseProgram),
        funding=count(session, Funding),
        news=count(session, News),
        advertisements=count(session, UniversityAdvertisement),
        applications=count(session, UniversityApplication),
        outreach=count(session, ProfessorOutreach),
    )


router.add_api_route("/admin/users", list_users, methods=["GET"], response_model=Page[UserRead])
router.add_api_route("/admin/users/{user_id}", get_user, methods=["GET"], response_model=UserRead)
router.add_api_route(
    "/admin/users/{user_id}", update_user, methods=["PATCH"], response_model=UserRead
)
router.add_api_route(
    "/admin/users/{user_id}",
    delete_user,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route("/admin/summary", summary, methods=["GET"], response_model=AdminSummaryRead)
