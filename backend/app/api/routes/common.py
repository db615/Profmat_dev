"""Common helpers for route modules."""

from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select

from app.models import Checklist, ChecklistItem, Department, Professor, University
from app.schemas.profmat import (
    ChecklistRead,
    ChecklistWithItemsRead,
    DepartmentRead,
    ProfessorDetailRead,
    ProfessorRead,
    UniversityRead,
)


def commit(session, instance):
    session.add(instance)
    session.commit()
    session.refresh(instance)
    return instance


def get_owned(session, model, resource_id: UUID, user_id: UUID):
    instance = session.get(model, resource_id)
    if instance is None or instance.user_id != user_id:
        raise HTTPException(status_code=404, detail=f"{model.__name__} not found")
    return instance


def professor_detail(session, professor: Professor) -> ProfessorDetailRead:
    university = session.get(University, professor.university_id)
    department = (
        session.get(Department, professor.department_id) if professor.department_id else None
    )
    return ProfessorDetailRead(
        **ProfessorRead.model_validate(professor).model_dump(),
        university=UniversityRead.model_validate(university),
        department=DepartmentRead.model_validate(department) if department else None,
    )


def checklist_with_items(session, checklist: Checklist) -> ChecklistWithItemsRead:
    items = list(
        session.scalars(
            select(ChecklistItem)
            .where(ChecklistItem.checklist_id == checklist.id)
            .order_by(ChecklistItem.title)
        )
    )
    return ChecklistWithItemsRead(
        **ChecklistRead.model_validate(checklist).model_dump(), items=items
    )
