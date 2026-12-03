"""Idempotent demo account with realistic planning data.

Run with ``python -m app.manage seed-demo`` after ``seed``. Re-running updates the
same deterministic rows, so the demo can be reset without duplicating records.
"""

from datetime import UTC, date, datetime
from pathlib import Path
from uuid import NAMESPACE_URL, UUID, uuid5

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import (
    CV,
    AcademicDegree,
    AcademicProfile,
    AIApplicationStrategy,
    AIRecommendation,
    ApplicationDocument,
    ApplicationNote,
    Checklist,
    ChecklistItem,
    CountryPreference,
    CourseProgram,
    Department,
    EmailRecord,
    MatchResult,
    Professor,
    ProfessorOutreach,
    ProfessorOutreachStageHistory,
    ResearchExperience,
    ResearchProfile,
    ResearchPublication,
    SavedProfessor,
    TestScore,
    University,
    UniversityApplication,
    UniversityApplicationStageHistory,
    User,
)
from app.seed import seed_database
from app.services.cv import PARSER_VERSION, parse_cv
from app.services.matching import (
    MAX_MATCHES,
    LocalMatcher,
    MatchProfile,
    ProfessorCandidate,
    UniversityCandidate,
)
from app.services.strategy import generate_strategies

DEMO_EMAIL = "demo@profmat.app"
DEMO_PASSWORD = "profmat-demo-2026"
DEMO_NAME = "Aarav Sharma"

DEMO_CV_FILENAME = "aarav-sharma-cv.txt"
DEMO_CV_TEXT = """\
Aarav Sharma
aarav.sharma@example.com | +977 98123 45678 | Kathmandu, Nepal

Summary
Computer science graduate building medical-imaging models and evaluating them under
distribution shift.

Education
BSc in Computer Science, Tribhuvan University, 2021 - 2025
GPA: 3.8/4.0

Research Interests
machine learning, computer vision, trustworthy AI, multimodal learning

Skills
Python, PyTorch, computer vision, data analysis, scientific writing

Test Scores
IELTS 7.5

Publications
Robust chest X-ray classification under distribution shift. ISBI, 2026.
Multimodal retrieval for clinical notes. arXiv, 2026.

Research Experience
Research Assistant, Medical Imaging Lab, Tribhuvan University, 2023 - 2025.
Built and evaluated chest X-ray classification models under distribution shift.
"""


def _id(kind: str, key: str) -> UUID:
    return uuid5(NAMESPACE_URL, f"profmat:demo:{kind}:{key}")


def _upsert(session: Session, model, pk: UUID, values: dict) -> None:
    instance = session.get(model, pk)
    if instance is None:
        session.add(model(id=pk, **values))
        return
    for field, value in values.items():
        setattr(instance, field, value)


def _user(session: Session, email: str, password: str, full_name: str) -> User:
    user = session.scalars(select(User).where(User.email == email)).first()
    if user is not None:
        user.full_name = full_name
        user.password_hash = hash_password(password)
        user.is_active = True
        return user
    user = User(
        id=_id("user", email),
        email=email,
        password_hash=hash_password(password),
        full_name=full_name,
        email_verified=True,
        role="USER",
        is_active=True,
    )
    session.add(user)
    session.flush()
    return user


def _seed_profile(session: Session, user: User, cv_storage_dir: Path | None = None) -> None:
    _upsert(
        session,
        AcademicProfile,
        _id("academic-profile", user.email),
        {
            "user_id": user.id,
            "degree_level": "BSc",
            "field_of_study": "Computer Science",
            "previous_university": "Tribhuvan University",
            "gpa": "3.8/4.0",
            "graduation_year": 2025,
            "english_test_score": "IELTS 7.5",
        },
    )
    _upsert(
        session,
        ResearchProfile,
        _id("research-profile", user.email),
        {
            "user_id": user.id,
            "research_interests": (
                "machine learning, computer vision, trustworthy AI, multimodal learning"
            ),
            "publications": (
                "Robust chest X-ray classification under distribution shift (ISBI 2026); "
                "Multimodal retrieval for clinical notes (arXiv 2026)"
            ),
            "skills": "Python, PyTorch, computer vision, data analysis, scientific writing",
            "research_experience": (
                "Two years building medical-imaging models and evaluating them under "
                "distribution shift."
            ),
            "preferred_degree": "PhD",
        },
    )

    for country_code, priority in (("US", 1), ("DE", 2), ("GB", 3)):
        existing = session.scalars(
            select(CountryPreference).where(
                CountryPreference.user_id == user.id,
                CountryPreference.country_code == country_code,
            )
        ).first()
        if existing is None:
            session.add(
                CountryPreference(
                    id=_id("preference", f"{user.email}:{country_code}"),
                    user_id=user.id,
                    country_code=country_code,
                    priority=priority,
                )
            )
        else:
            existing.priority = priority

    _upsert(
        session,
        AcademicDegree,
        _id("degree", user.email),
        {
            "user_id": user.id,
            "degree_level": "BSc",
            "field_of_study": "Computer Science",
            "institution": "Tribhuvan University",
            "start_year": 2021,
            "end_year": 2025,
            "gpa": "3.8/4.0",
            "is_current": False,
        },
    )
    _upsert(
        session,
        TestScore,
        _id("test-score", f"{user.email}:toefl"),
        {
            "user_id": user.id,
            "test_type": "TOEFL",
            "score": "110",
            "test_date": date(2026, 10, 1),
            "notes": "Valid until October 2028",
        },
    )
    _upsert(
        session,
        TestScore,
        _id("test-score", f"{user.email}:gre"),
        {
            "user_id": user.id,
            "test_type": "GRE",
            "score": "325 (Q170, V155)",
            "test_date": date(2026, 9, 15),
            "notes": "Quantitative 170",
        },
    )
    _upsert(
        session,
        ResearchExperience,
        _id("experience", f"{user.email}:imaging"),
        {
            "user_id": user.id,
            "title": "Medical imaging research assistant",
            "organization": "Patan Hospital AI Lab",
            "description": (
                "Built and evaluated chest X-ray classifiers; co-authored an ISBI paper."
            ),
            "start_date": date(2024, 6, 1),
            "end_date": date(2025, 5, 31),
            "is_current": False,
        },
    )
    _upsert(
        session,
        ResearchExperience,
        _id("experience", f"{user.email}:vision"),
        {
            "user_id": user.id,
            "title": "Computer vision intern",
            "organization": "Kathmandu AI Collective",
            "description": "Prototyped multimodal retrieval for low-resource clinical notes.",
            "start_date": date(2025, 6, 1),
            "end_date": None,
            "is_current": True,
        },
    )
    _upsert(
        session,
        ResearchPublication,
        _id("publication", f"{user.email}:isbi"),
        {
            "user_id": user.id,
            "title": "Robust chest X-ray classification under distribution shift",
            "venue": "IEEE International Symposium on Biomedical Imaging (ISBI)",
            "year": 2026,
            "url": "https://example.com/papers/robust-cxr",
            "doi": "10.1000/demo.isbi.2026",
            "status": "PUBLISHED",
        },
    )
    _upsert(
        session,
        ResearchPublication,
        _id("publication", f"{user.email}:arxiv"),
        {
            "user_id": user.id,
            "title": "Multimodal retrieval for clinical notes",
            "venue": "arXiv",
            "year": 2026,
            "url": "https://example.com/papers/multimodal-retrieval",
            "doi": None,
            "status": "PREPRINT",
        },
    )
    _upsert(
        session,
        CV,
        _id("cv", user.email),
        {
            "user_id": user.id,
            "file_url": "https://example.com/demo/aarav-sharma-cv.pdf",
            "version": "v3",
        },
    )

    if cv_storage_dir is not None:
        content = DEMO_CV_TEXT.encode("utf-8")
        storage_key = f"{user.id.hex}/demo-cv.txt"
        path = Path(cv_storage_dir) / storage_key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        parsed_id = _id("cv-parsed", user.email)
        _upsert(
            session,
            CV,
            parsed_id,
            {
                "user_id": user.id,
                "file_url": f"/api/v1/me/cvs/{parsed_id}/download",
                "version": "v4",
                "original_filename": DEMO_CV_FILENAME,
                "content_type": "text/plain",
                "size_bytes": len(content),
                "storage_key": storage_key,
                "parse_status": "PARSED",
                "parser_version": PARSER_VERSION,
                "parsed_data": parse_cv(DEMO_CV_TEXT),
                "text_content": DEMO_CV_TEXT,
            },
        )


def _seed_applications(session: Session, user: User) -> None:
    catalog = {
        "stanford-phd-cs": {
            "university": "Stanford University",
            "program": "PhD in Computer Science",
            "stage": "SUBMITTED",
            "deadline": date(2026, 12, 1),
            "application_type": "Direct",
            "application_reference": "STF-2027-0142",
            "submitted_at": datetime(2026, 11, 20, tzinfo=UTC),
            "notes": "Portal submitted; recommenders confirmed. Awaiting interview invites.",
            "documents": (
                ("TRANSCRIPT", "https://example.com/demo/transcript.pdf"),
                ("STATEMENT_OF_PURPOSE", "https://example.com/demo/sop-stanford.pdf"),
            ),
            "checklist": (
                "Stanford PhD application",
                "IN_PROGRESS",
                (
                    ("Upload transcript", "COMPLETED"),
                    ("Request recommendation letters", "COMPLETED"),
                    ("Submit application", "COMPLETED"),
                    ("Prepare interview notes", "TODO"),
                ),
            ),
        },
        "mit-phd-eecs": {
            "university": "Massachusetts Institute of Technology",
            "program": "PhD in Electrical Engineering and Computer Science",
            "stage": "PREPARING_DOCUMENTS",
            "deadline": date(2026, 12, 15),
            "application_type": "Direct",
            "application_reference": None,
            "submitted_at": None,
            "notes": (
                "Tailor the research statement to Prof. Petrova's reinforcement learning group."
            ),
            "documents": (("TRANSCRIPT", "https://example.com/demo/transcript.pdf"),),
            "checklist": (
                "MIT EECS application",
                "OPEN",
                (
                    ("Draft research statement", "TODO"),
                    ("Ask Prof. Petrova about fit", "TODO"),
                    ("Submit application", "TODO"),
                ),
            ),
        },
        "tudelft-msc-cs": {
            "university": "Delft University of Technology",
            "program": "MSc in Computer Science",
            "stage": "SHORTLISTED",
            "deadline": date(2026, 12, 1),
            "application_type": "Direct",
            "application_reference": None,
            "submitted_at": None,
            "notes": "Check NUFFIC diploma verification before submitting.",
            "documents": (("CV", "https://example.com/demo/aarav-sharma-cv.pdf"),),
            "checklist": (
                "TU Delft MSc application",
                "OPEN",
                (
                    ("Arrange NUFFIC verification", "TODO"),
                    ("Upload English test", "COMPLETED"),
                ),
            ),
        },
    }

    for key, values in catalog.items():
        university = session.scalars(
            select(University).where(University.name == values["university"])
        ).first()
        program = session.scalars(
            select(CourseProgram).where(CourseProgram.name == values["program"])
        ).first()
        if university is None or program is None:
            continue
        application_id = _id("application", f"{user.email}:{key}")
        _upsert(
            session,
            UniversityApplication,
            application_id,
            {
                "user_id": user.id,
                "university_id": university.id,
                "course_program_id": program.id,
                "application_type": values["application_type"],
                "stage": values["stage"],
                "deadline": values["deadline"],
                "submitted_at": values["submitted_at"],
                "application_reference": values["application_reference"],
                "decision": None,
                "archived_at": None,
            },
        )
        session.flush()

        history_id = _id("application-history", f"{user.email}:{key}")
        _upsert(
            session,
            UniversityApplicationStageHistory,
            history_id,
            {
                "application_id": application_id,
                "previous_stage": "SAVED",
                "new_stage": values["stage"],
                "notes": "Demo timeline",
            },
        )
        _upsert(
            session,
            ApplicationNote,
            _id("application-note", f"{user.email}:{key}"),
            {
                "university_application_id": application_id,
                "body": values["notes"],
            },
        )
        for index, (document_type, file_url) in enumerate(values["documents"]):
            _upsert(
                session,
                ApplicationDocument,
                _id("application-document", f"{user.email}:{key}:{index}"),
                {
                    "university_application_id": application_id,
                    "document_type": document_type,
                    "file_url": file_url,
                    "status": "UPLOADED",
                },
            )

        title, status, items = values["checklist"]
        checklist_id = _id("checklist", f"{user.email}:{key}")
        _upsert(
            session,
            Checklist,
            checklist_id,
            {
                "user_id": user.id,
                "university_application_id": application_id,
                "professor_outreach_id": None,
                "title": title,
                "checklist_type": "APPLICATION",
                "status": status,
            },
        )
        session.flush()
        for index, (item_title, item_status) in enumerate(items):
            _upsert(
                session,
                ChecklistItem,
                _id("checklist-item", f"{user.email}:{key}:{index}"),
                {
                    "checklist_id": checklist_id,
                    "title": item_title,
                    "description": None,
                    "status": item_status,
                    "due_date": values["deadline"],
                    "completed_at": (
                        datetime(2026, 11, 15, tzinfo=UTC) if item_status == "COMPLETED" else None
                    ),
                    "notes": None,
                },
            )


def _seed_outreach(session: Session, user: User) -> None:
    catalog = {
        "alice-nguyen": {
            "purpose": "Ask about PhD openings in trustworthy multimodal AI",
            "stage": "WAITING_FOR_REPLY",
            "response_status": "PENDING",
            "sent_at": datetime(2026, 11, 18, tzinfo=UTC),
            "emails": (
                (
                    "OUTBOUND",
                    "Prospective PhD student — multimodal AI",
                    "Dear Professor Nguyen, I work on robust medical-imaging models and "
                    "would value your thoughts on trustworthy multimodal evaluation.",
                    None,
                ),
                (
                    "INBOUND",
                    "Re: Prospective PhD student — multimodal AI",
                    None,
                    "Thanks for reaching out. Your ISBI paper is relevant; apply and "
                    "mention our group in your statement.",
                ),
            ),
            "checklist": (
                "Follow up with Prof. Nguyen",
                "OPEN",
                (("Send a 7-day follow-up", "TODO"), ("Prepare research summary", "COMPLETED")),
            ),
        },
        "priya-sharma": {
            "purpose": "Discuss computer vision PhD project",
            "stage": "SENT",
            "response_status": "PENDING",
            "sent_at": datetime(2026, 11, 24, tzinfo=UTC),
            "emails": (
                (
                    "OUTBOUND",
                    "Computer vision PhD project",
                    "Dear Professor Sharma, I am applying for the 2027 intake and would "
                    "like to discuss sensor fusion for autonomous systems.",
                    None,
                ),
            ),
            "checklist": (
                "TU Delft outreach",
                "OPEN",
                (("Share one-page research idea", "TODO"),),
            ),
        },
    }

    for key, values in catalog.items():
        professor = session.scalars(
            select(Professor).where(Professor.name == key.replace("-", " ").title())
        ).first()
        if professor is None:
            continue
        outreach_id = _id("outreach", f"{user.email}:{key}")
        _upsert(
            session,
            ProfessorOutreach,
            outreach_id,
            {
                "user_id": user.id,
                "professor_id": professor.id,
                "funding_id": None,
                "purpose": values["purpose"],
                "stage": values["stage"],
                "planned_send_at": None,
                "sent_at": values["sent_at"],
                "follow_up_at": None,
                "response_status": values["response_status"],
                "outcome": None,
            },
        )
        session.flush()
        _upsert(
            session,
            ProfessorOutreachStageHistory,
            _id("outreach-history", f"{user.email}:{key}"),
            {
                "outreach_id": outreach_id,
                "previous_stage": "RESEARCHING",
                "new_stage": values["stage"],
                "notes": "Demo timeline",
            },
        )
        for index, (direction, subject, body, summary) in enumerate(values["emails"]):
            _upsert(
                session,
                EmailRecord,
                _id("email", f"{user.email}:{key}:{index}"),
                {
                    "outreach_id": outreach_id,
                    "subject": subject,
                    "body": body,
                    "direction": direction,
                    "sent_at": values["sent_at"] if direction == "OUTBOUND" else None,
                    "received_at": (
                        datetime(2026, 11, 20, tzinfo=UTC) if direction == "INBOUND" else None
                    ),
                    "response_summary": summary,
                },
            )
        title, status, items = values["checklist"]
        checklist_id = _id("checklist", f"{user.email}:{key}")
        _upsert(
            session,
            Checklist,
            checklist_id,
            {
                "user_id": user.id,
                "university_application_id": None,
                "professor_outreach_id": outreach_id,
                "title": title,
                "checklist_type": "OUTREACH",
                "status": status,
            },
        )
        session.flush()
        for index, (item_title, item_status) in enumerate(items):
            _upsert(
                session,
                ChecklistItem,
                _id("checklist-item", f"{user.email}:{key}:{index}"),
                {
                    "checklist_id": checklist_id,
                    "title": item_title,
                    "description": None,
                    "status": item_status,
                    "due_date": None,
                    "completed_at": (
                        datetime(2026, 11, 22, tzinfo=UTC) if item_status == "COMPLETED" else None
                    ),
                    "notes": None,
                },
            )


def _seed_saved(session: Session, user: User) -> None:
    for name in ("Alice Nguyen", "Henry Wong", "Priya Sharma"):
        professor = session.scalars(select(Professor).where(Professor.name == name)).first()
        if professor is None:
            continue
        existing = session.scalars(
            select(SavedProfessor).where(
                SavedProfessor.user_id == user.id,
                SavedProfessor.professor_id == professor.id,
            )
        ).first()
        if existing is None:
            session.add(
                SavedProfessor(
                    id=_id("saved-professor", f"{user.email}:{name}"),
                    user_id=user.id,
                    professor_id=professor.id,
                    note=f"Interesting supervisor for {name.split()[0]}'s research group.",
                )
            )


def _match_profile(session: Session, user: User) -> MatchProfile:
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


def _seed_matches(session: Session, user: User) -> None:
    session.execute(
        delete(MatchResult).where(
            MatchResult.user_id == user.id,
            MatchResult.professor_id.is_not(None) | MatchResult.university_id.is_not(None),
        )
    )
    profile = _match_profile(session, user)
    matcher = LocalMatcher()

    professor_rows = session.execute(
        select(Professor, University).join(University, Professor.university_id == University.id)
    ).all()
    professor_candidates = [
        ProfessorCandidate(
            id=professor.id,
            name=professor.name,
            research_areas=professor.research_areas,
            department_name=None,
            university_name=university.name,
            country_code=university.country_code,
        )
        for professor, university in professor_rows
    ]
    professor_names = {candidate.id: candidate.name for candidate in professor_candidates}
    professor_scores = matcher.match_professors(profile, professor_candidates)
    professor_scores.sort(key=lambda item: (-item.score, professor_names[item.id]))
    for scored in professor_scores[:MAX_MATCHES]:
        session.add(
            MatchResult(
                user_id=user.id,
                professor_id=scored.id,
                match_score=scored.score,
                explanation=scored.explanation,
                status="NEW",
                algorithm_version=matcher.algorithm_version,
            )
        )

    universities = list(session.scalars(select(University)))
    departments: dict[UUID, list[str]] = {}
    for university_id, name in session.execute(
        select(Department.university_id, Department.name)
    ).all():
        departments.setdefault(university_id, []).append(name)
    professor_texts: dict[UUID, list[str]] = {}
    for university_id, name, research_areas in session.execute(
        select(Professor.university_id, Professor.name, Professor.research_areas)
    ).all():
        professor_texts.setdefault(university_id, []).append(
            " ".join(part for part in (name, research_areas) if part)
        )
    university_candidates = [
        UniversityCandidate(
            id=university.id,
            name=university.name,
            description=university.description,
            country_code=university.country_code,
            department_names=tuple(departments.get(university.id, ())),
            professor_texts=tuple(professor_texts.get(university.id, ())),
        )
        for university in universities
    ]
    university_names = {candidate.id: candidate.name for candidate in university_candidates}
    university_scores = matcher.match_universities(profile, university_candidates)
    university_scores.sort(key=lambda item: (-item.score, university_names[item.id]))
    for scored in university_scores[:MAX_MATCHES]:
        session.add(
            MatchResult(
                user_id=user.id,
                university_id=scored.id,
                match_score=scored.score,
                explanation=scored.explanation,
                status="NEW",
                algorithm_version=matcher.algorithm_version,
            )
        )


def seed_demo(
    session: Session,
    email: str = DEMO_EMAIL,
    password: str = DEMO_PASSWORD,
    full_name: str = DEMO_NAME,
    cv_storage_dir: Path | None = None,
) -> dict[str, int]:
    """Create or refresh the demo account and return row counts."""
    seed_database(session)
    email = email.strip().lower()
    user = _user(session, email, password, full_name)
    session.flush()

    _seed_profile(session, user, cv_storage_dir)
    _seed_applications(session, user)
    _seed_outreach(session, user)
    _seed_saved(session, user)
    session.flush()
    _seed_matches(session, user)
    session.flush()
    generate_strategies(session, user.id)
    session.commit()

    def count(model, column) -> int:
        return session.scalar(select(func.count()).select_from(model).where(column == user.id)) or 0

    strategies = session.scalars(
        select(AIApplicationStrategy.id).where(AIApplicationStrategy.user_id == user.id)
    ).all()
    recommendation_count = 0
    if strategies:
        recommendation_count = (
            session.scalar(
                select(func.count())
                .select_from(AIRecommendation)
                .where(AIRecommendation.strategy_id.in_(strategies))
            )
            or 0
        )

    return {
        "applications": count(UniversityApplication, UniversityApplication.user_id),
        "outreach": count(ProfessorOutreach, ProfessorOutreach.user_id),
        "checklists": count(Checklist, Checklist.user_id),
        "saved_professors": count(SavedProfessor, SavedProfessor.user_id),
        "matches": count(MatchResult, MatchResult.user_id),
        "strategies": len(strategies),
        "recommendations": recommendation_count,
    }
