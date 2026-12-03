"""Administrator CRUD for news, advertisements and home-page content."""

from datetime import date, datetime
from uuid import UUID

from fastapi import APIRouter, Query, status
from pydantic import Field
from sqlalchemy import select

from app.api.dependencies import AdminDep, DatabaseDep
from app.api.routes.admin.common import Payload, apply, commit, get_or_404, page
from app.models import (
    FeaturedOpportunity,
    Funding,
    ImportantInformation,
    News,
    University,
    UniversityAdvertisement,
)
from app.schemas.admin import Page
from app.schemas.profmat import (
    FeaturedOpportunityRead,
    ImportantInformationRead,
    NewsRead,
    UniversityAdvertisementRead,
)

router = APIRouter(tags=["Admin content"])


class NewsInput(Payload):
    title: str = Field(min_length=1, max_length=500)
    content: str | None = None
    source_url: str | None = Field(default=None, max_length=1000)
    category: str | None = Field(default=None, max_length=100)
    published_at: datetime | None = None
    is_published: bool = True


class NewsPatch(Payload):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    content: str | None = None
    source_url: str | None = Field(default=None, max_length=1000)
    category: str | None = Field(default=None, max_length=100)
    published_at: datetime | None = None
    is_published: bool | None = None


class AdvertisementInput(Payload):
    university_id: UUID
    title: str = Field(min_length=1, max_length=500)
    description: str | None = None
    target_url: str | None = Field(default=None, max_length=1000)
    start_date: date | None = None
    end_date: date | None = None
    is_active: bool = True


class AdvertisementPatch(Payload):
    university_id: UUID | None = None
    title: str | None = Field(default=None, min_length=1, max_length=500)
    description: str | None = None
    target_url: str | None = Field(default=None, max_length=1000)
    start_date: date | None = None
    end_date: date | None = None
    is_active: bool | None = None


class InfoInput(Payload):
    title: str = Field(min_length=1, max_length=500)
    content: str | None = None
    category: str | None = Field(default=None, max_length=100)
    published_at: datetime | None = None
    expires_at: datetime | None = None
    is_active: bool = True


class InfoPatch(Payload):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    content: str | None = None
    category: str | None = Field(default=None, max_length=100)
    published_at: datetime | None = None
    expires_at: datetime | None = None
    is_active: bool | None = None


class OpportunityInput(Payload):
    university_id: UUID | None = None
    funding_id: UUID | None = None
    title: str = Field(min_length=1, max_length=500)
    description: str | None = None
    target_url: str | None = Field(default=None, max_length=1000)
    start_date: date | None = None
    end_date: date | None = None
    is_active: bool = True


class OpportunityPatch(Payload):
    university_id: UUID | None = None
    funding_id: UUID | None = None
    title: str | None = Field(default=None, min_length=1, max_length=500)
    description: str | None = None
    target_url: str | None = Field(default=None, max_length=1000)
    start_date: date | None = None
    end_date: date | None = None
    is_active: bool | None = None


def _require_university(session, university_id: UUID) -> University:
    return get_or_404(session, University, university_id, "University")


# --- news --------------------------------------------------------------------
def list_news(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=100),
    is_published: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[NewsRead]:
    stmt = select(News)
    if q:
        stmt = stmt.where(News.title.ilike(f"%{q.strip()}%"))
    if category:
        stmt = stmt.where(News.category == category)
    if is_published is not None:
        stmt = stmt.where(News.is_published.is_(is_published))
    return page(session, stmt.order_by(News.published_at.desc(), News.title), limit, offset)


def create_news(data: NewsInput, _admin: AdminDep, session: DatabaseDep) -> NewsRead:
    return commit(session, News(**data.model_dump()))


def get_news(news_id: UUID, _admin: AdminDep, session: DatabaseDep) -> NewsRead:
    return get_or_404(session, News, news_id, "News")


def update_news(news_id: UUID, data: NewsPatch, _admin: AdminDep, session: DatabaseDep) -> NewsRead:
    news = get_or_404(session, News, news_id, "News")
    apply(news, data)
    return commit(session, news)


def delete_news(news_id: UUID, _admin: AdminDep, session: DatabaseDep) -> dict[str, str]:
    news = get_or_404(session, News, news_id, "News")
    session.delete(news)
    session.commit()
    return {"status": "deleted"}


# --- advertisements ----------------------------------------------------------
def list_advertisements(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    university_id: UUID | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[UniversityAdvertisementRead]:
    stmt = select(UniversityAdvertisement)
    if q:
        stmt = stmt.where(UniversityAdvertisement.title.ilike(f"%{q.strip()}%"))
    if university_id:
        stmt = stmt.where(UniversityAdvertisement.university_id == university_id)
    if is_active is not None:
        stmt = stmt.where(UniversityAdvertisement.is_active.is_(is_active))
    return page(session, stmt.order_by(UniversityAdvertisement.title), limit, offset)


def create_advertisement(
    data: AdvertisementInput, _admin: AdminDep, session: DatabaseDep
) -> UniversityAdvertisementRead:
    _require_university(session, data.university_id)
    advertisement = UniversityAdvertisement(**data.model_dump())
    session.add(advertisement)
    session.commit()
    session.refresh(advertisement)
    return advertisement


def get_advertisement(
    advertisement_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> UniversityAdvertisementRead:
    return get_or_404(session, UniversityAdvertisement, advertisement_id, "Advertisement")


def update_advertisement(
    advertisement_id: UUID,
    data: AdvertisementPatch,
    _admin: AdminDep,
    session: DatabaseDep,
) -> UniversityAdvertisementRead:
    advertisement = get_or_404(session, UniversityAdvertisement, advertisement_id, "Advertisement")
    if data.university_id is not None:
        _require_university(session, data.university_id)
    apply(advertisement, data)
    session.commit()
    session.refresh(advertisement)
    return advertisement


def delete_advertisement(
    advertisement_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> dict[str, str]:
    advertisement = get_or_404(session, UniversityAdvertisement, advertisement_id, "Advertisement")
    session.delete(advertisement)
    session.commit()
    return {"status": "deleted"}


def reset_advertisement_clicks(
    advertisement_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> UniversityAdvertisementRead:
    advertisement = get_or_404(session, UniversityAdvertisement, advertisement_id, "Advertisement")
    advertisement.clicks = 0
    session.commit()
    session.refresh(advertisement)
    return advertisement


# --- important information ---------------------------------------------------
def list_information(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=100),
    is_active: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[ImportantInformationRead]:
    stmt = select(ImportantInformation)
    if q:
        stmt = stmt.where(ImportantInformation.title.ilike(f"%{q.strip()}%"))
    if category:
        stmt = stmt.where(ImportantInformation.category == category)
    if is_active is not None:
        stmt = stmt.where(ImportantInformation.is_active.is_(is_active))
    return page(
        session,
        stmt.order_by(ImportantInformation.published_at.desc(), ImportantInformation.title),
        limit,
        offset,
    )


def create_information(
    data: InfoInput, _admin: AdminDep, session: DatabaseDep
) -> ImportantInformationRead:
    information = ImportantInformation(**data.model_dump())
    session.add(information)
    session.commit()
    session.refresh(information)
    return information


def get_information(
    information_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> ImportantInformationRead:
    return get_or_404(session, ImportantInformation, information_id, "Information")


def update_information(
    information_id: UUID, data: InfoPatch, _admin: AdminDep, session: DatabaseDep
) -> ImportantInformationRead:
    information = get_or_404(session, ImportantInformation, information_id, "Information")
    apply(information, data)
    session.commit()
    session.refresh(information)
    return information


def delete_information(
    information_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> dict[str, str]:
    information = get_or_404(session, ImportantInformation, information_id, "Information")
    session.delete(information)
    session.commit()
    return {"status": "deleted"}


# --- featured opportunities --------------------------------------------------
def list_opportunities(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    university_id: UUID | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[FeaturedOpportunityRead]:
    stmt = select(FeaturedOpportunity)
    if q:
        stmt = stmt.where(FeaturedOpportunity.title.ilike(f"%{q.strip()}%"))
    if university_id:
        stmt = stmt.where(FeaturedOpportunity.university_id == university_id)
    if is_active is not None:
        stmt = stmt.where(FeaturedOpportunity.is_active.is_(is_active))
    return page(session, stmt.order_by(FeaturedOpportunity.title), limit, offset)


def _validate_opportunity_links(session, data: OpportunityInput | OpportunityPatch) -> None:
    if data.university_id is not None:
        _require_university(session, data.university_id)
    if data.funding_id is not None:
        get_or_404(session, Funding, data.funding_id, "Funding")


def create_opportunity(
    data: OpportunityInput, _admin: AdminDep, session: DatabaseDep
) -> FeaturedOpportunityRead:
    _validate_opportunity_links(session, data)
    opportunity = FeaturedOpportunity(**data.model_dump())
    session.add(opportunity)
    session.commit()
    session.refresh(opportunity)
    return opportunity


def get_opportunity(
    opportunity_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> FeaturedOpportunityRead:
    return get_or_404(session, FeaturedOpportunity, opportunity_id, "Opportunity")


def update_opportunity(
    opportunity_id: UUID,
    data: OpportunityPatch,
    _admin: AdminDep,
    session: DatabaseDep,
) -> FeaturedOpportunityRead:
    opportunity = get_or_404(session, FeaturedOpportunity, opportunity_id, "Opportunity")
    _validate_opportunity_links(session, data)
    apply(opportunity, data)
    session.commit()
    session.refresh(opportunity)
    return opportunity


def delete_opportunity(
    opportunity_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> dict[str, str]:
    opportunity = get_or_404(session, FeaturedOpportunity, opportunity_id, "Opportunity")
    session.delete(opportunity)
    session.commit()
    return {"status": "deleted"}


router.add_api_route("/admin/news", list_news, methods=["GET"], response_model=Page[NewsRead])
router.add_api_route(
    "/admin/news",
    create_news,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=NewsRead,
)
router.add_api_route("/admin/news/{news_id}", get_news, methods=["GET"], response_model=NewsRead)
router.add_api_route(
    "/admin/news/{news_id}", update_news, methods=["PATCH"], response_model=NewsRead
)
router.add_api_route(
    "/admin/news/{news_id}",
    delete_news,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/advertisements",
    list_advertisements,
    methods=["GET"],
    response_model=Page[UniversityAdvertisementRead],
)
router.add_api_route(
    "/admin/advertisements",
    create_advertisement,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=UniversityAdvertisementRead,
)
router.add_api_route(
    "/admin/advertisements/{advertisement_id}",
    get_advertisement,
    methods=["GET"],
    response_model=UniversityAdvertisementRead,
)
router.add_api_route(
    "/admin/advertisements/{advertisement_id}",
    update_advertisement,
    methods=["PATCH"],
    response_model=UniversityAdvertisementRead,
)
router.add_api_route(
    "/admin/advertisements/{advertisement_id}",
    delete_advertisement,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/admin/advertisements/{advertisement_id}/reset-clicks",
    reset_advertisement_clicks,
    methods=["POST"],
    response_model=UniversityAdvertisementRead,
)

router.add_api_route(
    "/admin/important-information",
    list_information,
    methods=["GET"],
    response_model=Page[ImportantInformationRead],
)
router.add_api_route(
    "/admin/important-information",
    create_information,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ImportantInformationRead,
)
router.add_api_route(
    "/admin/important-information/{information_id}",
    get_information,
    methods=["GET"],
    response_model=ImportantInformationRead,
)
router.add_api_route(
    "/admin/important-information/{information_id}",
    update_information,
    methods=["PATCH"],
    response_model=ImportantInformationRead,
)
router.add_api_route(
    "/admin/important-information/{information_id}",
    delete_information,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/featured-opportunities",
    list_opportunities,
    methods=["GET"],
    response_model=Page[FeaturedOpportunityRead],
)
router.add_api_route(
    "/admin/featured-opportunities",
    create_opportunity,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=FeaturedOpportunityRead,
)
router.add_api_route(
    "/admin/featured-opportunities/{opportunity_id}",
    get_opportunity,
    methods=["GET"],
    response_model=FeaturedOpportunityRead,
)
router.add_api_route(
    "/admin/featured-opportunities/{opportunity_id}",
    update_opportunity,
    methods=["PATCH"],
    response_model=FeaturedOpportunityRead,
)
router.add_api_route(
    "/admin/featured-opportunities/{opportunity_id}",
    delete_opportunity,
    methods=["DELETE"],
    response_model=dict[str, str],
)
