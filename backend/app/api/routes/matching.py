"""Professor and university matching.

Scoring is delegated to :mod:`app.services.matching`. ``LocalMatcher`` is the
default deterministic keyword scorer; setting ``RESUME_MATCHER_URL`` switches
to the external resume matcher without changing any route. Results are persisted
as ``MatchResult`` rows with exactly one target foreign key and an explicit
``algorithm_version``.
"""

from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import delete, select

from app.api.dependencies import DatabaseDep, SettingsDep, UserDep
from app.api.routes.common import professor_detail
from app.core.database import utcnow
from app.models import (
    AcademicProfile,
    CountryPreference,
    Department,
    MatchResult,
    Professor,
    ResearchProfile,
    University,
)
from app.schemas.profmat import (
    MatchResultRead,
    ProfessorMatchDetailsRead,
    ProfessorMatchRead,
    UniversityMatchRead,
)
from app.services.matching import (
    MAX_MATCHES,
    MatcherClient,
    MatcherError,
    MatchProfile,
    ProfessorCandidate,
    UniversityCandidate,
    build_matcher,
)

router = APIRouter(tags=["Matching"])


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class MatchGenerateInput(Payload):
    pass


def _profile(session, user) -> MatchProfile:
    research = session.scalars(
        select(ResearchProfile).where(ResearchProfile.user_id == user.id)
    ).first()
    academic = session.scalars(
        select(AcademicProfile).where(AcademicProfile.user_id == user.id)
    ).first()
    preferred = frozenset(
        session.scalars(
            select(CountryPreference.country_code).where(CountryPreference.user_id == user.id)
        )
    )
    return MatchProfile(
        research_interests=research.research_interests if research else None,
        skills=research.skills if research else None,
        field_of_study=academic.field_of_study if academic else None,
        preferred_degree=research.preferred_degree if research else None,
        preferred_countries=preferred,
    )


def _professor_candidates(session) -> list[ProfessorCandidate]:
    rows = session.execute(
        select(Professor, University, Department)
        .join(University, Professor.university_id == University.id)
        .outerjoin(Department, Professor.department_id == Department.id)
    ).all()
    return [
        ProfessorCandidate(
            id=professor.id,
            name=professor.name,
            research_areas=professor.research_areas,
            department_name=department.name if department else None,
            university_name=university.name,
            country_code=university.country_code,
        )
        for professor, university, department in rows
    ]


def _professor_candidate(session, professor: Professor) -> ProfessorCandidate:
    university = session.get(University, professor.university_id)
    department = (
        session.get(Department, professor.department_id) if professor.department_id else None
    )
    return ProfessorCandidate(
        id=professor.id,
        name=professor.name,
        research_areas=professor.research_areas,
        department_name=department.name if department else None,
        university_name=university.name if university else "",
        country_code=university.country_code if university else "",
    )


def _university_candidates(session) -> list[UniversityCandidate]:
    universities = list(session.scalars(select(University).order_by(University.name)))
    departments: dict[UUID, list[str]] = {}
    for university_id, name in session.execute(
        select(Department.university_id, Department.name)
    ).all():
        departments.setdefault(university_id, []).append(name)
    professors: dict[UUID, list[str]] = {}
    for university_id, name, research_areas in session.execute(
        select(Professor.university_id, Professor.name, Professor.research_areas)
    ).all():
        professors.setdefault(university_id, []).append(
            " ".join(part for part in (name, research_areas) if part)
        )
    return [
        UniversityCandidate(
            id=university.id,
            name=university.name,
            description=university.description,
            country_code=university.country_code,
            department_names=tuple(departments.get(university.id, ())),
            professor_texts=tuple(professors.get(university.id, ())),
        )
        for university in universities
    ]


def _run_matcher(call) -> list:
    try:
        return call()
    except MatcherError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _replace_professor_matches(session, user, matcher: MatcherClient) -> list[MatchResult]:
    profile = _profile(session, user)
    candidates = _professor_candidates(session)
    scored = _run_matcher(lambda: matcher.match_professors(profile, candidates))
    names = {candidate.id: candidate.name for candidate in candidates}
    scored = [match for match in scored if match.id in names]
    scored.sort(key=lambda item: (-item.score, names[item.id]))

    session.execute(
        delete(MatchResult).where(
            MatchResult.user_id == user.id, MatchResult.professor_id.is_not(None)
        )
    )
    created = [
        MatchResult(
            user_id=user.id,
            professor_id=match.id,
            match_score=match.score,
            explanation=match.explanation,
            status="NEW",
            algorithm_version=matcher.algorithm_version,
            generated_at=utcnow(),
        )
        for match in scored[:MAX_MATCHES]
    ]
    if created:
        session.add_all(created)
    session.commit()
    for match in created:
        session.refresh(match)
    return created


def _replace_university_matches(session, user, matcher: MatcherClient) -> list[MatchResult]:
    profile = _profile(session, user)
    candidates = _university_candidates(session)
    scored = _run_matcher(lambda: matcher.match_universities(profile, candidates))
    names = {candidate.id: candidate.name for candidate in candidates}
    scored = [match for match in scored if match.id in names]
    scored.sort(key=lambda item: (-item.score, names[item.id]))

    session.execute(
        delete(MatchResult).where(
            MatchResult.user_id == user.id, MatchResult.university_id.is_not(None)
        )
    )
    created = [
        MatchResult(
            user_id=user.id,
            university_id=match.id,
            match_score=match.score,
            explanation=match.explanation,
            status="NEW",
            algorithm_version=matcher.algorithm_version,
            generated_at=utcnow(),
        )
        for match in scored[:MAX_MATCHES]
    ]
    if created:
        session.add_all(created)
    session.commit()
    for match in created:
        session.refresh(match)
    return created


def _professor_match_reads(session, rows: list[MatchResult]) -> list[ProfessorMatchRead]:
    professor_ids = {row.professor_id for row in rows if row.professor_id}
    professors = {
        professor.id: professor
        for professor in session.scalars(select(Professor).where(Professor.id.in_(professor_ids)))
    }
    details = {
        professor_id: professor_detail(session, professor)
        for professor_id, professor in professors.items()
    }
    return [
        ProfessorMatchRead(
            id=row.id,
            professor_id=row.professor_id,
            professor=details[row.professor_id],
            match_score=row.match_score,
            explanation=row.explanation,
            status=row.status,
            algorithm_version=row.algorithm_version,
            generated_at=row.generated_at,
        )
        for row in rows
        if row.professor_id in details
    ]


def _university_match_reads(session, rows: list[MatchResult]) -> list[UniversityMatchRead]:
    university_ids = {row.university_id for row in rows if row.university_id}
    universities = {
        university.id: university
        for university in session.scalars(
            select(University).where(University.id.in_(university_ids))
        )
    }
    return [
        UniversityMatchRead(
            id=row.id,
            university_id=row.university_id,
            university=universities[row.university_id],
            match_score=row.match_score,
            explanation=row.explanation,
            status=row.status,
            algorithm_version=row.algorithm_version,
            generated_at=row.generated_at,
        )
        for row in rows
        if row.university_id in universities
    ]


def list_matches(user: UserDep, session: DatabaseDep) -> list[MatchResultRead]:
    return list(
        session.scalars(
            select(MatchResult)
            .where(MatchResult.user_id == user.id)
            .order_by(MatchResult.match_score.desc(), MatchResult.generated_at.desc())
        )
    )


def generate_matches(
    data: MatchGenerateInput, user: UserDep, session: DatabaseDep, settings: SettingsDep
) -> list[MatchResultRead]:
    """Legacy single-call endpoint; now backed by the shared local matcher."""
    return _replace_professor_matches(session, user, build_matcher(settings.resume_matcher_url))


def list_professor_matches(user: UserDep, session: DatabaseDep) -> list[ProfessorMatchRead]:
    rows = list(
        session.scalars(
            select(MatchResult)
            .join(Professor, MatchResult.professor_id == Professor.id)
            .where(MatchResult.user_id == user.id, MatchResult.professor_id.is_not(None))
            .order_by(MatchResult.match_score.desc(), Professor.name)
        )
    )
    return _professor_match_reads(session, rows)


def generate_professor_matches(
    user: UserDep, session: DatabaseDep, settings: SettingsDep
) -> list[ProfessorMatchRead]:
    rows = _replace_professor_matches(session, user, build_matcher(settings.resume_matcher_url))
    return _professor_match_reads(session, rows)


def refresh_professor_matches(
    user: UserDep, session: DatabaseDep, settings: SettingsDep
) -> list[ProfessorMatchRead]:
    return generate_professor_matches(user, session, settings)


def list_university_matches(user: UserDep, session: DatabaseDep) -> list[UniversityMatchRead]:
    rows = list(
        session.scalars(
            select(MatchResult)
            .join(University, MatchResult.university_id == University.id)
            .where(MatchResult.user_id == user.id, MatchResult.university_id.is_not(None))
            .order_by(MatchResult.match_score.desc(), University.name)
        )
    )
    return _university_match_reads(session, rows)


def generate_university_matches(
    user: UserDep, session: DatabaseDep, settings: SettingsDep
) -> list[UniversityMatchRead]:
    rows = _replace_university_matches(session, user, build_matcher(settings.resume_matcher_url))
    return _university_match_reads(session, rows)


def refresh_university_matches(
    user: UserDep, session: DatabaseDep, settings: SettingsDep
) -> list[UniversityMatchRead]:
    return generate_university_matches(user, session, settings)


def professor_match_details(
    professor_id: UUID, user: UserDep, session: DatabaseDep, settings: SettingsDep
) -> ProfessorMatchDetailsRead:
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    persisted = session.scalars(
        select(MatchResult)
        .where(
            MatchResult.user_id == user.id,
            MatchResult.professor_id == professor_id,
        )
        .order_by(MatchResult.generated_at.desc())
    ).first()
    if persisted is not None:
        return ProfessorMatchDetailsRead(
            professor=professor_detail(session, professor),
            matched=True,
            match_score=persisted.match_score,
            explanation=persisted.explanation,
            status=persisted.status,
            algorithm_version=persisted.algorithm_version or "unknown",
            generated_at=persisted.generated_at,
        )

    matcher = build_matcher(settings.resume_matcher_url)
    profile = _profile(session, user)
    candidate = _professor_candidate(session, professor)
    scored = _run_matcher(lambda: matcher.match_professors(profile, [candidate]))[0]
    return ProfessorMatchDetailsRead(
        professor=professor_detail(session, professor),
        matched=False,
        match_score=scored.score,
        explanation=scored.explanation,
        algorithm_version=matcher.algorithm_version,
    )


router.add_api_route(
    "/matches", list_matches, methods=["GET"], response_model=list[MatchResultRead]
)
router.add_api_route(
    "/matches/generate",
    generate_matches,
    methods=["POST"],
    status_code=201,
    response_model=list[MatchResultRead],
)
router.add_api_route(
    "/me/matches/professors",
    list_professor_matches,
    methods=["GET"],
    response_model=list[ProfessorMatchRead],
)
router.add_api_route(
    "/me/matches/professors",
    generate_professor_matches,
    methods=["POST"],
    response_model=list[ProfessorMatchRead],
)
router.add_api_route(
    "/me/matches/professors/refresh",
    refresh_professor_matches,
    methods=["POST"],
    response_model=list[ProfessorMatchRead],
)
router.add_api_route(
    "/me/matches/universities",
    list_university_matches,
    methods=["GET"],
    response_model=list[UniversityMatchRead],
)
router.add_api_route(
    "/me/matches/universities",
    generate_university_matches,
    methods=["POST"],
    response_model=list[UniversityMatchRead],
)
router.add_api_route(
    "/me/matches/universities/refresh",
    refresh_university_matches,
    methods=["POST"],
    response_model=list[UniversityMatchRead],
)
router.add_api_route(
    "/professors/{professor_id}/match-details",
    professor_match_details,
    methods=["GET"],
    response_model=ProfessorMatchDetailsRead,
)
