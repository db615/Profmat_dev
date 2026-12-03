"""Schemas used by administrator endpoints."""

from pydantic import BaseModel


class Page[T](BaseModel):
    """A single page of rows plus the total row count."""

    items: list[T]
    total: int
    limit: int
    offset: int


class AdminSummaryRead(BaseModel):
    users: int
    active_users: int
    admins: int
    countries: int
    universities: int
    departments: int
    professors: int
    visible_professors: int
    programs: int
    funding: int
    news: int
    advertisements: int
    applications: int
    outreach: int
