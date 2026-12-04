"""Administrator CRUD for the professor and university catalog."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import Field
from sqlalchemy import func, or_, select

from app.api.dependencies import AdminDep, DatabaseDep
from app.api.routes.admin.common import Payload, apply, count, get_or_404, page
from app.api.routes.common import commit, professor_detail
from app.core.database import utcnow
from app.models import (
    Country,
    CountryPreference,
    CourseProgram,
    Department,
    Funding,
    Professor,
    ProfessorOutreach,
    ProfessorPublication,
    ProfessorResearchInterest,
    University,
    UniversityApplication,
    VisaInformation,
)
from app.schemas.admin import Page
from app.schemas.profmat import (
    CountryRead,
    CourseProgramRead,
    DepartmentRead,
    FundingRead,
    ProfessorAdminRead,
    ProfessorPublicationRead,
    ProfessorResearchInterestRead,
    UniversityRead,
    VisaInformationRead,
)

router = APIRouter(tags=["Admin catalog"])


class CountryInput(Payload):
    country_code: str = Field(min_length=2, max_length=10)
    name: str = Field(min_length=1, max_length=200)
    study_information: str | None = None
    living_cost: str | None = Field(default=None, max_length=100)


class CountryPatch(Payload):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    study_information: str | None = None
    living_cost: str | None = Field(default=None, max_length=100)


class UniversityInput(Payload):
    name: str = Field(min_length=1, max_length=300)
    country_code: str = Field(min_length=2, max_length=10)
    website: str | None = Field(default=None, max_length=500)
    ranking: str | None = Field(default=None, max_length=100)
    description: str | None = None


class UniversityPatch(Payload):
    name: str | None = Field(default=None, min_length=1, max_length=300)
    country_code: str | None = Field(default=None, min_length=2, max_length=10)
    website: str | None = Field(default=None, max_length=500)
    ranking: str | None = Field(default=None, max_length=100)
    description: str | None = None


class DepartmentInput(Payload):
    university_id: UUID
    name: str = Field(min_length=1, max_length=300)
    description: str | None = None


class DepartmentPatch(Payload):
    university_id: UUID | None = None
    name: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = None


class ProfessorInput(Payload):
    university_id: UUID
    department_id: UUID | None = None
    name: str = Field(min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=60)
    designation: str | None = Field(default=None, max_length=200)
    research_areas: str | None = None
    profile_url: str | None = Field(default=None, max_length=500)


class ProfessorPatch(Payload):
    university_id: UUID | None = None
    department_id: UUID | None = None
    name: str | None = Field(default=None, min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=60)
    designation: str | None = Field(default=None, max_length=200)
    research_areas: str | None = None
    profile_url: str | None = Field(default=None, max_length=500)


class VisibilityInput(Payload):
    is_visible: bool


class ProgramInput(Payload):
    university_id: UUID
    name: str = Field(min_length=1, max_length=300)
    degree_level: str | None = Field(default=None, max_length=100)
    field_of_study: str | None = Field(default=None, max_length=200)
    admission_requirements: str | None = None
    application_deadline: date | None = None
    application_url: str | None = Field(default=None, max_length=500)


class ProgramPatch(Payload):
    university_id: UUID | None = None
    name: str | None = Field(default=None, min_length=1, max_length=300)
    degree_level: str | None = Field(default=None, max_length=100)
    field_of_study: str | None = Field(default=None, max_length=200)
    admission_requirements: str | None = None
    application_deadline: date | None = None
    application_url: str | None = Field(default=None, max_length=500)


class FundingInput(Payload):
    university_id: UUID | None = None
    title: str = Field(min_length=1, max_length=300)
    funding_type: str | None = Field(default=None, max_length=100)
    eligibility: str | None = None
    amount: str | None = Field(default=None, max_length=100)
    deadline: date | None = None
    application_url: str | None = Field(default=None, max_length=500)


class FundingPatch(Payload):
    university_id: UUID | None = None
    title: str | None = Field(default=None, min_length=1, max_length=300)
    funding_type: str | None = Field(default=None, max_length=100)
    eligibility: str | None = None
    amount: str | None = Field(default=None, max_length=100)
    deadline: date | None = None
    application_url: str | None = Field(default=None, max_length=500)


class VisaInput(Payload):
    country_code: str = Field(min_length=2, max_length=10)
    visa_type: str | None = Field(default=None, max_length=100)
    requirements: str | None = None
    processing_time: str | None = Field(default=None, max_length=100)


class VisaPatch(Payload):
    country_code: str | None = Field(default=None, min_length=2, max_length=10)
    visa_type: str | None = Field(default=None, max_length=100)
    requirements: str | None = None
    processing_time: str | None = Field(default=None, max_length=100)


class PublicationInput(Payload):
    title: str = Field(min_length=1, max_length=500)
    venue: str | None = Field(default=None, max_length=300)
    year: int | None = Field(default=None, ge=1900, le=2100)
    url: str | None = Field(default=None, max_length=1000)
    doi: str | None = Field(default=None, max_length=200)
    status: str | None = Field(default=None, max_length=50)


class PublicationPatch(Payload):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    venue: str | None = Field(default=None, max_length=300)
    year: int | None = Field(default=None, ge=1900, le=2100)
    url: str | None = Field(default=None, max_length=1000)
    doi: str | None = Field(default=None, max_length=200)
    status: str | None = Field(default=None, max_length=50)


class ResearchInterestInput(Payload):
    name: str = Field(min_length=1, max_length=200)


def _require_university(session, university_id: UUID) -> University:
    return get_or_404(session, University, university_id, "University")


def _require_department(session, department_id: UUID, university_id: UUID) -> Department:
    department = get_or_404(session, Department, department_id, "Department")
    if department.university_id != university_id:
        raise HTTPException(status_code=422, detail="Department does not belong to university")
    return department


def _professor_read(session, professor: Professor) -> ProfessorAdminRead:
    detail = professor_detail(session, professor)
    return ProfessorAdminRead(
        **detail.model_dump(),
        is_verified=professor.is_verified,
        is_visible=professor.is_visible,
        archived_at=professor.archived_at,
    )


# --- countries ---------------------------------------------------------------
def list_countries(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> Page[CountryRead]:
    stmt = select(Country)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(or_(Country.name.ilike(pattern), Country.country_code.ilike(pattern)))
    return page(session, stmt.order_by(Country.name), limit, offset)


def create_country(data: CountryInput, _admin: AdminDep, session: DatabaseDep) -> CountryRead:
    if session.get(Country, data.country_code) is not None:
        raise HTTPException(status_code=409, detail="Country already exists")
    return commit(session, Country(**data.model_dump()))


def get_country(country_code: str, _admin: AdminDep, session: DatabaseDep) -> CountryRead:
    return get_or_404(session, Country, country_code, "Country")


def update_country(
    country_code: str, data: CountryPatch, _admin: AdminDep, session: DatabaseDep
) -> CountryRead:
    country = get_or_404(session, Country, country_code, "Country")
    apply(country, data)
    return commit(session, country)


def delete_country(country_code: str, _admin: AdminDep, session: DatabaseDep) -> dict[str, str]:
    country = get_or_404(session, Country, country_code, "Country")
    in_use = (
        count(session, University, University.country_code == country_code)
        + count(session, VisaInformation, VisaInformation.country_code == country_code)
        + count(session, CountryPreference, CountryPreference.country_code == country_code)
    )
    if in_use:
        raise HTTPException(status_code=409, detail="Country is in use")
    session.delete(country)
    session.commit()
    return {"status": "deleted"}


# --- universities ------------------------------------------------------------
def list_universities(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    country_code: str | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[UniversityRead]:
    stmt = select(University)
    if q:
        stmt = stmt.where(University.name.ilike(f"%{q.strip()}%"))
    if country_code:
        stmt = stmt.where(University.country_code == country_code)
    return page(session, stmt.order_by(University.name), limit, offset)


def create_university(
    data: UniversityInput, _admin: AdminDep, session: DatabaseDep
) -> UniversityRead:
    get_or_404(session, Country, data.country_code, "Country")
    return commit(session, University(**data.model_dump()))


def get_university(university_id: UUID, _admin: AdminDep, session: DatabaseDep) -> UniversityRead:
    return _require_university(session, university_id)


def update_university(
    university_id: UUID, data: UniversityPatch, _admin: AdminDep, session: DatabaseDep
) -> UniversityRead:
    university = _require_university(session, university_id)
    if data.country_code is not None:
        get_or_404(session, Country, data.country_code, "Country")
    apply(university, data)
    return commit(session, university)


def delete_university(
    university_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> dict[str, str]:
    university = _require_university(session, university_id)
    applications = count(
        session, UniversityApplication, UniversityApplication.university_id == university_id
    )
    outreach = session.scalar(
        select(func.count())
        .select_from(ProfessorOutreach)
        .join(Professor, Professor.id == ProfessorOutreach.professor_id)
        .where(Professor.university_id == university_id)
    )
    if applications or outreach:
        raise HTTPException(status_code=409, detail="University is in use")
    session.delete(university)
    session.commit()
    return {"status": "deleted"}


# --- departments -------------------------------------------------------------
def list_departments(
    _admin: AdminDep,
    session: DatabaseDep,
    university_id: UUID | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> Page[DepartmentRead]:
    stmt = select(Department)
    if university_id:
        stmt = stmt.where(Department.university_id == university_id)
    return page(session, stmt.order_by(Department.name), limit, offset)


def create_department(
    data: DepartmentInput, _admin: AdminDep, session: DatabaseDep
) -> DepartmentRead:
    _require_university(session, data.university_id)
    return commit(session, Department(**data.model_dump()))


def get_department(department_id: UUID, _admin: AdminDep, session: DatabaseDep) -> DepartmentRead:
    return get_or_404(session, Department, department_id, "Department")


def update_department(
    department_id: UUID, data: DepartmentPatch, _admin: AdminDep, session: DatabaseDep
) -> DepartmentRead:
    department = get_or_404(session, Department, department_id, "Department")
    if data.university_id is not None:
        _require_university(session, data.university_id)
    apply(department, data)
    return commit(session, department)


def delete_department(
    department_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> dict[str, str]:
    department = get_or_404(session, Department, department_id, "Department")
    session.delete(department)
    session.commit()
    return {"status": "deleted"}


# --- professors --------------------------------------------------------------
def list_professors(
    _admin: AdminDep,
    session: DatabaseDep,
    q: str | None = Query(default=None, max_length=200),
    university_id: UUID | None = None,
    department_id: UUID | None = None,
    country_code: str | None = None,
    is_verified: bool | None = None,
    is_visible: bool | None = None,
    archived: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[ProfessorAdminRead]:
    stmt = select(Professor).join(University, Professor.university_id == University.id)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Professor.name.ilike(pattern),
                Professor.email.ilike(pattern),
                Professor.research_areas.ilike(pattern),
                University.name.ilike(pattern),
            )
        )
    if university_id:
        stmt = stmt.where(Professor.university_id == university_id)
    if department_id:
        stmt = stmt.where(Professor.department_id == department_id)
    if country_code:
        stmt = stmt.where(University.country_code == country_code)
    if is_verified is not None:
        stmt = stmt.where(Professor.is_verified.is_(is_verified))
    if is_visible is not None:
        stmt = stmt.where(Professor.is_visible.is_(is_visible))
    if archived is not None:
        stmt = (
            stmt.where(Professor.archived_at.isnot(None))
            if archived
            else stmt.where(Professor.archived_at.is_(None))
        )
    rows = page(session, stmt.order_by(Professor.name), limit, offset)
    rows["items"] = [_professor_read(session, professor) for professor in rows["items"]]
    return rows


def create_professor(
    data: ProfessorInput, _admin: AdminDep, session: DatabaseDep
) -> ProfessorAdminRead:
    _require_university(session, data.university_id)
    if data.department_id is not None:
        _require_department(session, data.department_id, data.university_id)
    professor = commit(session, Professor(**data.model_dump()))
    return _professor_read(session, professor)


def get_professor(professor_id: UUID, _admin: AdminDep, session: DatabaseDep) -> ProfessorAdminRead:
    return _professor_read(session, get_or_404(session, Professor, professor_id, "Professor"))


def update_professor(
    professor_id: UUID, data: ProfessorPatch, _admin: AdminDep, session: DatabaseDep
) -> ProfessorAdminRead:
    professor = get_or_404(session, Professor, professor_id, "Professor")
    changes = data.model_dump(exclude_unset=True)
    university_id = changes.get("university_id", professor.university_id)
    if "university_id" in changes:
        _require_university(session, university_id)
    department_id = changes.get("department_id", professor.department_id)
    if department_id is not None and ("department_id" in changes or "university_id" in changes):
        _require_department(session, department_id, university_id)
    apply(professor, data)
    commit(session, professor)
    return _professor_read(session, professor)


def delete_professor(professor_id: UUID, _admin: AdminDep, session: DatabaseDep) -> dict[str, str]:
    professor = get_or_404(session, Professor, professor_id, "Professor")
    outreach = count(session, ProfessorOutreach, ProfessorOutreach.professor_id == professor_id)
    if outreach:
        raise HTTPException(status_code=409, detail="Professor has outreach threads")
    session.delete(professor)
    session.commit()
    return {"status": "deleted"}


def verify_professor(
    professor_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> ProfessorAdminRead:
    professor = get_or_404(session, Professor, professor_id, "Professor")
    professor.is_verified = True
    commit(session, professor)
    return _professor_read(session, professor)


def unverify_professor(
    professor_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> ProfessorAdminRead:
    professor = get_or_404(session, Professor, professor_id, "Professor")
    professor.is_verified = False
    commit(session, professor)
    return _professor_read(session, professor)


def set_professor_visibility(
    professor_id: UUID, data: VisibilityInput, _admin: AdminDep, session: DatabaseDep
) -> ProfessorAdminRead:
    professor = get_or_404(session, Professor, professor_id, "Professor")
    professor.is_visible = data.is_visible
    commit(session, professor)
    return _professor_read(session, professor)


def archive_professor(
    professor_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> ProfessorAdminRead:
    professor = get_or_404(session, Professor, professor_id, "Professor")
    professor.archived_at = utcnow()
    professor.is_visible = False
    commit(session, professor)
    return _professor_read(session, professor)


def restore_professor(
    professor_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> ProfessorAdminRead:
    professor = get_or_404(session, Professor, professor_id, "Professor")
    professor.archived_at = None
    professor.is_visible = True
    commit(session, professor)
    return _professor_read(session, professor)


# --- professor publications and interests ------------------------------------
def list_publications(
    professor_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> list[ProfessorPublicationRead]:
    get_or_404(session, Professor, professor_id, "Professor")
    return list(
        session.scalars(
            select(ProfessorPublication)
            .where(ProfessorPublication.professor_id == professor_id)
            .order_by(ProfessorPublication.year.desc(), ProfessorPublication.title)
        )
    )


def create_publication(
    professor_id: UUID, data: PublicationInput, _admin: AdminDep, session: DatabaseDep
) -> ProfessorPublicationRead:
    get_or_404(session, Professor, professor_id, "Professor")
    return commit(session, ProfessorPublication(professor_id=professor_id, **data.model_dump()))


def update_publication(
    publication_id: UUID, data: PublicationPatch, _admin: AdminDep, session: DatabaseDep
) -> ProfessorPublicationRead:
    publication = get_or_404(session, ProfessorPublication, publication_id, "Publication")
    apply(publication, data)
    return commit(session, publication)


def delete_publication(
    publication_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> dict[str, str]:
    publication = get_or_404(session, ProfessorPublication, publication_id, "Publication")
    session.delete(publication)
    session.commit()
    return {"status": "deleted"}


def list_research_interests(
    professor_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> list[ProfessorResearchInterestRead]:
    get_or_404(session, Professor, professor_id, "Professor")
    return list(
        session.scalars(
            select(ProfessorResearchInterest)
            .where(ProfessorResearchInterest.professor_id == professor_id)
            .order_by(ProfessorResearchInterest.name)
        )
    )


def create_research_interest(
    professor_id: UUID, data: ResearchInterestInput, _admin: AdminDep, session: DatabaseDep
) -> ProfessorResearchInterestRead:
    get_or_404(session, Professor, professor_id, "Professor")
    existing = session.scalars(
        select(ProfessorResearchInterest).where(
            ProfessorResearchInterest.professor_id == professor_id,
            ProfessorResearchInterest.name == data.name,
        )
    ).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Research interest already exists")
    return commit(
        session,
        ProfessorResearchInterest(professor_id=professor_id, name=data.name),
    )


def delete_research_interest(
    interest_id: UUID, _admin: AdminDep, session: DatabaseDep
) -> dict[str, str]:
    interest = get_or_404(session, ProfessorResearchInterest, interest_id, "Research interest")
    session.delete(interest)
    session.commit()
    return {"status": "deleted"}


# --- programs ----------------------------------------------------------------
def list_programs(
    _admin: AdminDep,
    session: DatabaseDep,
    university_id: UUID | None = None,
    q: str | None = Query(default=None, max_length=200),
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[CourseProgramRead]:
    stmt = select(CourseProgram)
    if university_id:
        stmt = stmt.where(CourseProgram.university_id == university_id)
    if q:
        stmt = stmt.where(CourseProgram.name.ilike(f"%{q.strip()}%"))
    return page(session, stmt.order_by(CourseProgram.name), limit, offset)


def create_program(data: ProgramInput, _admin: AdminDep, session: DatabaseDep) -> CourseProgramRead:
    _require_university(session, data.university_id)
    return commit(session, CourseProgram(**data.model_dump()))


def get_program(program_id: UUID, _admin: AdminDep, session: DatabaseDep) -> CourseProgramRead:
    return get_or_404(session, CourseProgram, program_id, "Program")


def update_program(
    program_id: UUID, data: ProgramPatch, _admin: AdminDep, session: DatabaseDep
) -> CourseProgramRead:
    program = get_or_404(session, CourseProgram, program_id, "Program")
    if data.university_id is not None:
        _require_university(session, data.university_id)
    apply(program, data)
    return commit(session, program)


def delete_program(program_id: UUID, _admin: AdminDep, session: DatabaseDep) -> dict[str, str]:
    program = get_or_404(session, CourseProgram, program_id, "Program")
    applications = count(
        session,
        UniversityApplication,
        UniversityApplication.course_program_id == program_id,
    )
    if applications:
        raise HTTPException(status_code=409, detail="Program has applications")
    session.delete(program)
    session.commit()
    return {"status": "deleted"}


# --- funding -----------------------------------------------------------------
def list_funding(
    _admin: AdminDep,
    session: DatabaseDep,
    university_id: UUID | None = None,
    q: str | None = Query(default=None, max_length=200),
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> Page[FundingRead]:
    stmt = select(Funding)
    if university_id:
        stmt = stmt.where(Funding.university_id == university_id)
    if q:
        stmt = stmt.where(Funding.title.ilike(f"%{q.strip()}%"))
    return page(session, stmt.order_by(Funding.title), limit, offset)


def create_funding(data: FundingInput, _admin: AdminDep, session: DatabaseDep) -> FundingRead:
    if data.university_id is not None:
        _require_university(session, data.university_id)
    return commit(session, Funding(**data.model_dump()))


def get_funding(funding_id: UUID, _admin: AdminDep, session: DatabaseDep) -> FundingRead:
    return get_or_404(session, Funding, funding_id, "Funding")


def update_funding(
    funding_id: UUID, data: FundingPatch, _admin: AdminDep, session: DatabaseDep
) -> FundingRead:
    funding = get_or_404(session, Funding, funding_id, "Funding")
    if data.university_id is not None:
        _require_university(session, data.university_id)
    apply(funding, data)
    return commit(session, funding)


def delete_funding(funding_id: UUID, _admin: AdminDep, session: DatabaseDep) -> dict[str, str]:
    funding = get_or_404(session, Funding, funding_id, "Funding")
    session.delete(funding)
    session.commit()
    return {"status": "deleted"}


# --- visas -------------------------------------------------------------------
def list_visas(
    _admin: AdminDep,
    session: DatabaseDep,
    country_code: str | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> Page[VisaInformationRead]:
    stmt = select(VisaInformation)
    if country_code:
        stmt = stmt.where(VisaInformation.country_code == country_code)
    return page(session, stmt.order_by(VisaInformation.visa_type), limit, offset)


def create_visa(data: VisaInput, _admin: AdminDep, session: DatabaseDep) -> VisaInformationRead:
    get_or_404(session, Country, data.country_code, "Country")
    return commit(session, VisaInformation(**data.model_dump()))


def get_visa(visa_id: UUID, _admin: AdminDep, session: DatabaseDep) -> VisaInformationRead:
    return get_or_404(session, VisaInformation, visa_id, "Visa")


def update_visa(
    visa_id: UUID, data: VisaPatch, _admin: AdminDep, session: DatabaseDep
) -> VisaInformationRead:
    visa = get_or_404(session, VisaInformation, visa_id, "Visa")
    if data.country_code is not None:
        get_or_404(session, Country, data.country_code, "Country")
    apply(visa, data)
    visa.last_updated = utcnow()
    return commit(session, visa)


def delete_visa(visa_id: UUID, _admin: AdminDep, session: DatabaseDep) -> dict[str, str]:
    visa = get_or_404(session, VisaInformation, visa_id, "Visa")
    session.delete(visa)
    session.commit()
    return {"status": "deleted"}


router.add_api_route(
    "/admin/countries",
    list_countries,
    methods=["GET"],
    response_model=Page[CountryRead],
)
router.add_api_route(
    "/admin/countries",
    create_country,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=CountryRead,
)
router.add_api_route(
    "/admin/countries/{country_code}",
    get_country,
    methods=["GET"],
    response_model=CountryRead,
)
router.add_api_route(
    "/admin/countries/{country_code}",
    update_country,
    methods=["PATCH"],
    response_model=CountryRead,
)
router.add_api_route(
    "/admin/countries/{country_code}",
    delete_country,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/universities",
    list_universities,
    methods=["GET"],
    response_model=Page[UniversityRead],
)
router.add_api_route(
    "/admin/universities",
    create_university,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=UniversityRead,
)
router.add_api_route(
    "/admin/universities/{university_id}",
    get_university,
    methods=["GET"],
    response_model=UniversityRead,
)
router.add_api_route(
    "/admin/universities/{university_id}",
    update_university,
    methods=["PATCH"],
    response_model=UniversityRead,
)
router.add_api_route(
    "/admin/universities/{university_id}",
    delete_university,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/departments",
    list_departments,
    methods=["GET"],
    response_model=Page[DepartmentRead],
)
router.add_api_route(
    "/admin/departments",
    create_department,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=DepartmentRead,
)
router.add_api_route(
    "/admin/departments/{department_id}",
    get_department,
    methods=["GET"],
    response_model=DepartmentRead,
)
router.add_api_route(
    "/admin/departments/{department_id}",
    update_department,
    methods=["PATCH"],
    response_model=DepartmentRead,
)
router.add_api_route(
    "/admin/departments/{department_id}",
    delete_department,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/professors",
    list_professors,
    methods=["GET"],
    response_model=Page[ProfessorAdminRead],
)
router.add_api_route(
    "/admin/professors",
    create_professor,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}",
    get_professor,
    methods=["GET"],
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}",
    update_professor,
    methods=["PATCH"],
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}",
    delete_professor,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/admin/professors/{professor_id}/verify",
    verify_professor,
    methods=["POST"],
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}/unverify",
    unverify_professor,
    methods=["POST"],
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}/visibility",
    set_professor_visibility,
    methods=["POST"],
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}/archive",
    archive_professor,
    methods=["POST"],
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}/restore",
    restore_professor,
    methods=["POST"],
    response_model=ProfessorAdminRead,
)
router.add_api_route(
    "/admin/professors/{professor_id}/publications",
    list_publications,
    methods=["GET"],
    response_model=list[ProfessorPublicationRead],
)
router.add_api_route(
    "/admin/professors/{professor_id}/publications",
    create_publication,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ProfessorPublicationRead,
)
router.add_api_route(
    "/admin/publications/{publication_id}",
    update_publication,
    methods=["PATCH"],
    response_model=ProfessorPublicationRead,
)
router.add_api_route(
    "/admin/publications/{publication_id}",
    delete_publication,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/admin/professors/{professor_id}/research-interests",
    list_research_interests,
    methods=["GET"],
    response_model=list[ProfessorResearchInterestRead],
)
router.add_api_route(
    "/admin/professors/{professor_id}/research-interests",
    create_research_interest,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ProfessorResearchInterestRead,
)
router.add_api_route(
    "/admin/research-interests/{interest_id}",
    delete_research_interest,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/programs",
    list_programs,
    methods=["GET"],
    response_model=Page[CourseProgramRead],
)
router.add_api_route(
    "/admin/programs",
    create_program,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=CourseProgramRead,
)
router.add_api_route(
    "/admin/programs/{program_id}",
    get_program,
    methods=["GET"],
    response_model=CourseProgramRead,
)
router.add_api_route(
    "/admin/programs/{program_id}",
    update_program,
    methods=["PATCH"],
    response_model=CourseProgramRead,
)
router.add_api_route(
    "/admin/programs/{program_id}",
    delete_program,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/funding", list_funding, methods=["GET"], response_model=Page[FundingRead]
)
router.add_api_route(
    "/admin/funding",
    create_funding,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=FundingRead,
)
router.add_api_route(
    "/admin/funding/{funding_id}", get_funding, methods=["GET"], response_model=FundingRead
)
router.add_api_route(
    "/admin/funding/{funding_id}",
    update_funding,
    methods=["PATCH"],
    response_model=FundingRead,
)
router.add_api_route(
    "/admin/funding/{funding_id}",
    delete_funding,
    methods=["DELETE"],
    response_model=dict[str, str],
)

router.add_api_route(
    "/admin/visas", list_visas, methods=["GET"], response_model=Page[VisaInformationRead]
)
router.add_api_route(
    "/admin/visas",
    create_visa,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=VisaInformationRead,
)
router.add_api_route(
    "/admin/visas/{visa_id}",
    get_visa,
    methods=["GET"],
    response_model=VisaInformationRead,
)
router.add_api_route(
    "/admin/visas/{visa_id}",
    update_visa,
    methods=["PATCH"],
    response_model=VisaInformationRead,
)
router.add_api_route(
    "/admin/visas/{visa_id}",
    delete_visa,
    methods=["DELETE"],
    response_model=dict[str, str],
)
