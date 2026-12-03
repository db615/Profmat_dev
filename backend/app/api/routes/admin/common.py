"""Shared helpers for administrator routes."""

from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func, select


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


def apply(instance, data: BaseModel) -> None:
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(instance, key, value)


def commit(session, instance):
    session.add(instance)
    session.commit()
    session.refresh(instance)
    return instance


def get_or_404(session, model, resource_id: UUID | str, label: str | None = None):
    instance = session.get(model, resource_id)
    if instance is None:
        raise HTTPException(status_code=404, detail=f"{label or model.__name__} not found")
    return instance


def count(session, model, *conditions) -> int:
    return session.scalar(select(func.count()).select_from(model).where(*conditions)) or 0


def page(session, stmt, limit: int, offset: int) -> dict:
    total = session.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    items = list(session.scalars(stmt.offset(offset).limit(limit)))
    return {"items": items, "total": total, "limit": limit, "offset": offset}
