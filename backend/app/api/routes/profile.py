"""User profile, preferences, degrees, test scores and research records."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select

from app.api.dependencies import DatabaseDep, UserDep
from app.api.routes.common import commit, get_owned
from app.core.database import utcnow
from app.models import (
    CV,
    AcademicDegree,
    AcademicProfile,
    CountryPreference,
    ResearchExperience,
    ResearchProfile,
    ResearchPublication,
    TestScore,
)
from app.schemas.profmat import (
    AcademicDegreeRead,
    AcademicProfileRead,
    CountryPreferenceRead,
    CVRead,
    ProfileCompletenessRead,
    ResearchExperienceRead,
    ResearchProfileRead,
    ResearchPublicationRead,
    TestScoreRead,
)

router = APIRouter(tags=["Profile"])


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AcademicProfileInput(Payload):
    degree_level: str | None = None
    field_of_study: str | None = None
    previous_university: str | None = None
    gpa: str | None = None
    graduation_year: int | None = Field(default=None, ge=1900, le=2100)
    english_test_score: str | None = None


class ResearchProfileInput(Payload):
    research_interests: str | None = None
    publications: str | None = None
    skills: str | None = None
    research_experience: str | None = None
    preferred_degree: str | None = None


class CVInput(Payload):
    file_url: str = Field(min_length=1, max_length=1000)
    version: str | None = Field(default=None, max_length=50)


class PreferenceInput(Payload):
    country_code: str = Field(min_length=2, max_length=10)
    priority: int | None = Field(default=None, ge=1, le=100)


class DegreeInput(Payload):
    degree_level: str = Field(min_length=1, max_length=100)
    field_of_study: str | None = Field(default=None, max_length=200)
    institution: str | None = Field(default=None, max_length=300)
    start_year: int | None = Field(default=None, ge=1900, le=2100)
    end_year: int | None = Field(default=None, ge=1900, le=2100)
    gpa: str | None = Field(default=None, max_length=50)
    is_current: bool = False


class DegreePatch(Payload):
    degree_level: str | None = Field(default=None, min_length=1, max_length=100)
    field_of_study: str | None = Field(default=None, max_length=200)
    institution: str | None = Field(default=None, max_length=300)
    start_year: int | None = Field(default=None, ge=1900, le=2100)
    end_year: int | None = Field(default=None, ge=1900, le=2100)
    gpa: str | None = Field(default=None, max_length=50)
    is_current: bool | None = None


class TestScoreInput(Payload):
    test_type: str = Field(min_length=1, max_length=50)
    score: str | None = Field(default=None, max_length=50)
    test_date: date | None = None
    notes: str | None = None


class TestScorePatch(Payload):
    test_type: str | None = Field(default=None, min_length=1, max_length=50)
    score: str | None = Field(default=None, max_length=50)
    test_date: date | None = None
    notes: str | None = None


class ResearchExperienceInput(Payload):
    title: str = Field(min_length=1, max_length=300)
    organization: str | None = Field(default=None, max_length=300)
    description: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool = False


class ResearchExperiencePatch(Payload):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    organization: str | None = Field(default=None, max_length=300)
    description: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool | None = None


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


def read_academic_profile(user: UserDep, session: DatabaseDep) -> AcademicProfileRead | None:
    return session.scalars(
        select(AcademicProfile).where(AcademicProfile.user_id == user.id)
    ).first()


def save_academic_profile(
    data: AcademicProfileInput, user: UserDep, session: DatabaseDep
) -> AcademicProfileRead:
    profile = session.scalars(
        select(AcademicProfile).where(AcademicProfile.user_id == user.id)
    ).first()
    if profile is None:
        profile = AcademicProfile(user_id=user.id, **data.model_dump())
    else:
        for key, value in data.model_dump().items():
            setattr(profile, key, value)
    return commit(session, profile)


def read_research_profile(user: UserDep, session: DatabaseDep) -> ResearchProfileRead | None:
    return session.scalars(
        select(ResearchProfile).where(ResearchProfile.user_id == user.id)
    ).first()


def save_research_profile(
    data: ResearchProfileInput, user: UserDep, session: DatabaseDep
) -> ResearchProfileRead:
    profile = session.scalars(
        select(ResearchProfile).where(ResearchProfile.user_id == user.id)
    ).first()
    if profile is None:
        profile = ResearchProfile(user_id=user.id, **data.model_dump())
    else:
        for key, value in data.model_dump().items():
            setattr(profile, key, value)
    return commit(session, profile)


def list_cvs(user: UserDep, session: DatabaseDep) -> list[CVRead]:
    return list(session.scalars(select(CV).where(CV.user_id == user.id)))


def add_cv(data: CVInput, user: UserDep, session: DatabaseDep) -> CVRead:
    return commit(session, CV(user_id=user.id, uploaded_at=utcnow(), **data.model_dump()))


def list_preferences(user: UserDep, session: DatabaseDep) -> list[CountryPreferenceRead]:
    return list(
        session.scalars(select(CountryPreference).where(CountryPreference.user_id == user.id))
    )


def add_preference(
    data: PreferenceInput, user: UserDep, session: DatabaseDep
) -> CountryPreferenceRead:
    return commit(session, CountryPreference(user_id=user.id, **data.model_dump()))


def delete_preference(preference_id: UUID, user: UserDep, session: DatabaseDep) -> dict[str, str]:
    preference = session.get(CountryPreference, preference_id)
    if preference is None or preference.user_id != user.id:
        raise HTTPException(status_code=404, detail="Preference not found")
    session.delete(preference)
    session.commit()
    return {"status": "deleted"}


def profile_completeness(user: UserDep, session: DatabaseDep) -> ProfileCompletenessRead:
    academic = session.scalars(
        select(AcademicProfile).where(AcademicProfile.user_id == user.id)
    ).first()
    research = session.scalars(
        select(ResearchProfile).where(ResearchProfile.user_id == user.id)
    ).first()
    cv_count = (
        session.scalar(select(func.count()).select_from(CV).where(CV.user_id == user.id)) or 0
    )
    preference_count = (
        session.scalar(
            select(func.count())
            .select_from(CountryPreference)
            .where(CountryPreference.user_id == user.id)
        )
        or 0
    )
    checks = [
        (
            "academic_profile",
            academic is not None
            and bool(academic.degree_level)
            and bool(academic.field_of_study)
            and academic.graduation_year is not None,
        ),
        ("research_profile", research is not None and bool(research.research_interests)),
        ("skills", research is not None and bool(research.skills)),
        ("publications", research is not None and bool(research.publications)),
        ("cv", cv_count > 0),
        ("country_preferences", preference_count > 0),
    ]
    completed = [name for name, done in checks if done]
    missing = [name for name, done in checks if not done]
    percentage = round(100 * len(completed) / len(checks))
    return ProfileCompletenessRead(
        percentage=percentage,
        completed=completed,
        missing=missing,
    )


def _apply(instance, data) -> None:
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(instance, key, value)


def list_degrees(user: UserDep, session: DatabaseDep) -> list[AcademicDegreeRead]:
    return list(
        session.scalars(
            select(AcademicDegree)
            .where(AcademicDegree.user_id == user.id)
            .order_by(AcademicDegree.start_year, AcademicDegree.degree_level)
        )
    )


def add_degree(data: DegreeInput, user: UserDep, session: DatabaseDep) -> AcademicDegreeRead:
    return commit(session, AcademicDegree(user_id=user.id, **data.model_dump()))


def update_degree(
    degree_id: UUID, data: DegreePatch, user: UserDep, session: DatabaseDep
) -> AcademicDegreeRead:
    degree = get_owned(session, AcademicDegree, degree_id, user.id)
    _apply(degree, data)
    return commit(session, degree)


def delete_degree(degree_id: UUID, user: UserDep, session: DatabaseDep) -> dict[str, str]:
    session.delete(get_owned(session, AcademicDegree, degree_id, user.id))
    session.commit()
    return {"status": "deleted"}


def list_test_scores(user: UserDep, session: DatabaseDep) -> list[TestScoreRead]:
    return list(
        session.scalars(
            select(TestScore)
            .where(TestScore.user_id == user.id)
            .order_by(TestScore.test_type, TestScore.test_date)
        )
    )


def add_test_score(data: TestScoreInput, user: UserDep, session: DatabaseDep) -> TestScoreRead:
    return commit(session, TestScore(user_id=user.id, **data.model_dump()))


def update_test_score(
    score_id: UUID, data: TestScorePatch, user: UserDep, session: DatabaseDep
) -> TestScoreRead:
    score = get_owned(session, TestScore, score_id, user.id)
    _apply(score, data)
    return commit(session, score)


def delete_test_score(score_id: UUID, user: UserDep, session: DatabaseDep) -> dict[str, str]:
    session.delete(get_owned(session, TestScore, score_id, user.id))
    session.commit()
    return {"status": "deleted"}


def list_research_experiences(user: UserDep, session: DatabaseDep) -> list[ResearchExperienceRead]:
    return list(
        session.scalars(
            select(ResearchExperience)
            .where(ResearchExperience.user_id == user.id)
            .order_by(ResearchExperience.start_date.desc(), ResearchExperience.title)
        )
    )


def add_research_experience(
    data: ResearchExperienceInput, user: UserDep, session: DatabaseDep
) -> ResearchExperienceRead:
    return commit(session, ResearchExperience(user_id=user.id, **data.model_dump()))


def update_research_experience(
    experience_id: UUID,
    data: ResearchExperiencePatch,
    user: UserDep,
    session: DatabaseDep,
) -> ResearchExperienceRead:
    experience = get_owned(session, ResearchExperience, experience_id, user.id)
    _apply(experience, data)
    return commit(session, experience)


def delete_research_experience(
    experience_id: UUID, user: UserDep, session: DatabaseDep
) -> dict[str, str]:
    session.delete(get_owned(session, ResearchExperience, experience_id, user.id))
    session.commit()
    return {"status": "deleted"}


def list_publications(user: UserDep, session: DatabaseDep) -> list[ResearchPublicationRead]:
    return list(
        session.scalars(
            select(ResearchPublication)
            .where(ResearchPublication.user_id == user.id)
            .order_by(ResearchPublication.year.desc(), ResearchPublication.title)
        )
    )


def add_publication(
    data: PublicationInput, user: UserDep, session: DatabaseDep
) -> ResearchPublicationRead:
    return commit(session, ResearchPublication(user_id=user.id, **data.model_dump()))


def update_publication(
    publication_id: UUID, data: PublicationPatch, user: UserDep, session: DatabaseDep
) -> ResearchPublicationRead:
    publication = get_owned(session, ResearchPublication, publication_id, user.id)
    _apply(publication, data)
    return commit(session, publication)


def delete_publication(publication_id: UUID, user: UserDep, session: DatabaseDep) -> dict[str, str]:
    session.delete(get_owned(session, ResearchPublication, publication_id, user.id))
    session.commit()
    return {"status": "deleted"}


router.add_api_route(
    "/me/academic-profile",
    read_academic_profile,
    methods=["GET"],
    response_model=AcademicProfileRead | None,
)
router.add_api_route(
    "/me/academic-profile",
    save_academic_profile,
    methods=["PUT"],
    response_model=AcademicProfileRead,
)
router.add_api_route(
    "/me/research-profile",
    read_research_profile,
    methods=["GET"],
    response_model=ResearchProfileRead | None,
)
router.add_api_route(
    "/me/research-profile",
    save_research_profile,
    methods=["PUT"],
    response_model=ResearchProfileRead,
)
router.add_api_route("/me/cvs", list_cvs, methods=["GET"], response_model=list[CVRead])
router.add_api_route(
    "/me/cvs",
    add_cv,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=CVRead,
)
router.add_api_route(
    "/me/preferences",
    list_preferences,
    methods=["GET"],
    response_model=list[CountryPreferenceRead],
)
router.add_api_route(
    "/me/preferences",
    add_preference,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=CountryPreferenceRead,
)
router.add_api_route(
    "/me/preferences/{preference_id}",
    delete_preference,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/me/completeness",
    profile_completeness,
    methods=["GET"],
    response_model=ProfileCompletenessRead,
)
router.add_api_route(
    "/me/degrees", list_degrees, methods=["GET"], response_model=list[AcademicDegreeRead]
)
router.add_api_route(
    "/me/degrees",
    add_degree,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=AcademicDegreeRead,
)
router.add_api_route(
    "/me/degrees/{degree_id}",
    update_degree,
    methods=["PATCH"],
    response_model=AcademicDegreeRead,
)
router.add_api_route(
    "/me/degrees/{degree_id}",
    delete_degree,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/me/test-scores", list_test_scores, methods=["GET"], response_model=list[TestScoreRead]
)
router.add_api_route(
    "/me/test-scores",
    add_test_score,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=TestScoreRead,
)
router.add_api_route(
    "/me/test-scores/{score_id}",
    update_test_score,
    methods=["PATCH"],
    response_model=TestScoreRead,
)
router.add_api_route(
    "/me/test-scores/{score_id}",
    delete_test_score,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/me/research-experiences",
    list_research_experiences,
    methods=["GET"],
    response_model=list[ResearchExperienceRead],
)
router.add_api_route(
    "/me/research-experiences",
    add_research_experience,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ResearchExperienceRead,
)
router.add_api_route(
    "/me/research-experiences/{experience_id}",
    update_research_experience,
    methods=["PATCH"],
    response_model=ResearchExperienceRead,
)
router.add_api_route(
    "/me/research-experiences/{experience_id}",
    delete_research_experience,
    methods=["DELETE"],
    response_model=dict[str, str],
)
router.add_api_route(
    "/me/publications",
    list_publications,
    methods=["GET"],
    response_model=list[ResearchPublicationRead],
)
router.add_api_route(
    "/me/publications",
    add_publication,
    methods=["POST"],
    status_code=status.HTTP_201_CREATED,
    response_model=ResearchPublicationRead,
)
router.add_api_route(
    "/me/publications/{publication_id}",
    update_publication,
    methods=["PATCH"],
    response_model=ResearchPublicationRead,
)
router.add_api_route(
    "/me/publications/{publication_id}",
    delete_publication,
    methods=["DELETE"],
    response_model=dict[str, str],
)
