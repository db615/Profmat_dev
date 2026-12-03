"""Deterministic local application-strategy engine.

This module is the seam for an external LLM. Routes only ever read persisted
``AIApplicationStrategy`` / ``AIRecommendation`` rows, so swapping ``local-strategy-v1``
for a hosted model later does not change the API. The local implementation uses
profile signals plus the user's own applications and outreach, which keeps the demo
useful without any third-party service.
"""

from __future__ import annotations

import re
from datetime import date

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import (
    AcademicProfile,
    AIApplicationStrategy,
    AIRecommendation,
    CourseProgram,
    Professor,
    ProfessorOutreach,
    ResearchProfile,
    University,
    UniversityApplication,
)

STRATEGY_VERSION = "local-strategy-v1"
MAX_TARGETS = 5

_WORD = re.compile(r"[a-z0-9]+")
_STOPWORDS = {
    "and",
    "the",
    "for",
    "with",
    "your",
    "from",
    "that",
    "this",
    "into",
    "using",
    "based",
    "their",
    "about",
}


def _tokens(text: str | None) -> set[str]:
    if not text:
        return set()
    return {
        word for word in _WORD.findall(text.lower()) if len(word) > 2 and word not in _STOPWORDS
    }


def _signals(session: Session, user_id) -> tuple[str, str, str]:
    research = session.scalars(
        select(ResearchProfile).where(ResearchProfile.user_id == user_id)
    ).first()
    academic = session.scalars(
        select(AcademicProfile).where(AcademicProfile.user_id == user_id)
    ).first()
    interests = (research.research_interests if research else None) or "your research interests"
    skills = (research.skills if research else None) or "your strongest technical skills"
    degree = (
        (research.preferred_degree if research else None)
        or (academic.degree_level if academic else None)
        or "graduate study"
    )
    return interests.strip(), skills.strip(), degree.strip()


def _deadline_phrase(deadline: date | None) -> str:
    if deadline is None:
        return "Add a deadline to your tracker and submit as soon as the documents are ready."
    days = (deadline - date.today()).days
    human = f"{deadline.day} {deadline.strftime('%B %Y')}"
    if days < 0:
        return (
            f"The listed deadline ({human}) has passed; confirm whether late "
            "applications are accepted before spending more effort."
        )
    if days == 0:
        return f"The deadline is today ({human}); finish the final document check and submit."
    if days == 1:
        return f"The deadline is tomorrow ({human}); submit after one final document check."
    if days <= 14:
        return (
            f"The deadline is {human} ({days} days away); submit this week "
            "and keep one day for a final document check."
        )
    return f"Plan to submit by {human} ({days} days away)."


def _application_strategy(
    application: UniversityApplication,
    program: CourseProgram | None,
    university: University | None,
    interests: str,
    skills: str,
    degree: str,
) -> tuple[str, str, list[tuple[str, str, str]]]:
    program_name = program.name if program else "your target program"
    university_name = university.name if university else "the target university"
    strategy = (
        f"Position yourself for {program_name} at {university_name}. Your profile highlights "
        f"{interests}; connect that explicitly to the department's current research. Lead the "
        f"statement of purpose with one concrete project and the {skills} you used to deliver "
        f"it, then name two supervisors whose work overlaps with your {degree} goals."
    )
    timeline = (
        "Now: finalise your CV and one-page statement of purpose. "
        "In 1 week: request references and tailor the research proposal. "
        "In 2 weeks: log any supervisor emails in outreach and follow up once. "
        + _deadline_phrase(application.deadline)
    )
    recommendations = [
        (
            "STATEMENT_OF_PURPOSE",
            f"Tailor the opening paragraph to {program_name} and cite one recent paper "
            "from the department.",
            "HIGH",
        ),
        (
            "DOCUMENT",
            "Upload your transcript and English test result, then verify the portal "
            "checklist before submitting.",
            "HIGH",
        ),
        (
            "OUTREACH",
            "Contact two potential supervisors with a short, specific research question "
            "and mention the application timeline.",
            "MEDIUM",
        ),
    ]
    return strategy, timeline, recommendations


def _outreach_strategy(
    outreach: ProfessorOutreach,
    professor: Professor | None,
    university: University | None,
    interests: str,
    skills: str,
) -> tuple[str, str, list[tuple[str, str, str]]]:
    professor_name = professor.name if professor else "the professor"
    university_name = university.name if university else "their university"
    areas = (professor.research_areas if professor else None) or "their research area"
    overlap = sorted(_tokens(areas) & _tokens(interests))[:4]
    focus = ", ".join(overlap) if overlap else areas
    strategy = (
        f"Open a research conversation with {professor_name} at {university_name}. Keep the "
        f"first email under 150 words: state your {interests} background, name the overlap "
        f"in {focus}, and ask one specific question about their current work. Offer a short "
        f"call and attach a CV that shows {skills}."
    )
    timeline = (
        "Now: send the first email and log it here. "
        "In 7 days: send one polite follow-up if there is no reply. "
        "In 3 weeks: share a one-page research idea or ask for a short call."
    )
    recommendations = [
        (
            "EMAIL_DRAFT",
            f"Write a 150-word introduction that references {focus} and asks one question.",
            "HIGH",
        ),
        (
            "FOLLOW_UP",
            "Schedule a single follow-up after 7 days; stop after two attempts without a reply.",
            "MEDIUM",
        ),
        (
            "PREPARE_CALL",
            "Prepare a two-minute summary of your research and three questions about the group.",
            "LOW",
        ),
    ]
    return strategy, timeline, recommendations


def _delete_existing(session: Session, user_id) -> None:
    strategy_ids = list(
        session.scalars(
            select(AIApplicationStrategy.id).where(AIApplicationStrategy.user_id == user_id)
        )
    )
    if not strategy_ids:
        return
    session.execute(delete(AIRecommendation).where(AIRecommendation.strategy_id.in_(strategy_ids)))
    session.execute(delete(AIApplicationStrategy).where(AIApplicationStrategy.id.in_(strategy_ids)))


def generate_strategies(session: Session, user_id) -> list[AIApplicationStrategy]:
    """Replace the user's strategies with fresh local recommendations."""
    interests, skills, degree = _signals(session, user_id)
    _delete_existing(session, user_id)

    applications = list(
        session.scalars(
            select(UniversityApplication)
            .where(
                UniversityApplication.user_id == user_id,
                UniversityApplication.archived_at.is_(None),
            )
            .order_by(UniversityApplication.deadline, UniversityApplication.id)
            .limit(MAX_TARGETS)
        )
    )
    outreach_rows = list(
        session.scalars(
            select(ProfessorOutreach)
            .where(ProfessorOutreach.user_id == user_id)
            .order_by(ProfessorOutreach.id)
            .limit(MAX_TARGETS)
        )
    )

    created: list[AIApplicationStrategy] = []
    for application in applications:
        program = session.get(CourseProgram, application.course_program_id)
        university = session.get(University, application.university_id)
        strategy_text, timeline, recommendations = _application_strategy(
            application, program, university, interests, skills, degree
        )
        strategy = AIApplicationStrategy(
            user_id=user_id,
            target_type="APPLICATION",
            application_id=application.id,
            strategy=strategy_text,
            recommended_timeline=timeline,
            model_version=STRATEGY_VERSION,
        )
        session.add(strategy)
        session.flush()
        created.append(strategy)
        _add_recommendations(session, strategy, recommendations)

    for outreach in outreach_rows:
        professor = session.get(Professor, outreach.professor_id)
        university = session.get(University, professor.university_id) if professor else None
        strategy_text, timeline, recommendations = _outreach_strategy(
            outreach, professor, university, interests, skills
        )
        strategy = AIApplicationStrategy(
            user_id=user_id,
            target_type="OUTREACH",
            outreach_id=outreach.id,
            strategy=strategy_text,
            recommended_timeline=timeline,
            model_version=STRATEGY_VERSION,
        )
        session.add(strategy)
        session.flush()
        created.append(strategy)
        _add_recommendations(session, strategy, recommendations)

    session.commit()
    for strategy in created:
        session.refresh(strategy)
    return created


def _add_recommendations(
    session: Session,
    strategy: AIApplicationStrategy,
    recommendations: list[tuple[str, str, str]],
) -> None:
    for recommendation_type, rationale, priority in recommendations:
        session.add(
            AIRecommendation(
                strategy_id=strategy.id,
                recommendation_type=recommendation_type,
                rationale=rationale,
                priority=priority,
                status="OPEN",
            )
        )
