"""Matching clients for the PROFMAT planning API.

``LocalMatcher`` is a deterministic, dependency-free keyword scorer over the
normalized catalog. ``RemoteMatcher`` is the seam for the external
``resume_matcher`` service: it is selected only when ``RESUME_MATCHER_URL`` is
configured and speaks a small JSON contract, so routes do not change when the
service becomes available.

Every implementation returns ``ScoredMatch`` objects with a score in ``[0, 1]``
and a human-readable explanation. Routes persist the results as ``MatchResult``
rows with exactly one target foreign key and an explicit ``algorithm_version``.
"""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol
from urllib import error, request
from uuid import UUID

LOCAL_ALGORITHM_VERSION = "local-v1"
REMOTE_ALGORITHM_VERSION = "resume-matcher-v1"
MAX_MATCHES = 20

_WORD = re.compile(r"[a-z0-9]+")
_STOPWORDS = {
    "and",
    "the",
    "for",
    "with",
    "from",
    "that",
    "this",
    "their",
    "your",
    "have",
    "has",
    "using",
    "based",
    "research",
    "professor",
    "university",
    "student",
    "study",
    "studies",
}


class MatcherError(RuntimeError):
    """Raised when a configured remote matcher cannot be reached or parsed."""


def tokens(text: str | None) -> set[str]:
    """Lower-case word tokens, excluding very short words and filler terms."""
    return {
        word
        for word in _WORD.findall((text or "").lower())
        if len(word) > 2 and word not in _STOPWORDS
    }


@dataclass(frozen=True)
class MatchProfile:
    """The parts of a student profile that influence matching."""

    research_interests: str | None = None
    skills: str | None = None
    field_of_study: str | None = None
    preferred_degree: str | None = None
    preferred_countries: frozenset[str] = frozenset()

    @property
    def tokens(self) -> set[str]:
        return (
            tokens(self.research_interests)
            | tokens(self.skills)
            | tokens(self.field_of_study)
            | tokens(self.preferred_degree)
        )


@dataclass(frozen=True)
class ProfessorCandidate:
    id: UUID
    name: str
    research_areas: str | None
    department_name: str | None
    university_name: str
    country_code: str


@dataclass(frozen=True)
class UniversityCandidate:
    id: UUID
    name: str
    description: str | None
    country_code: str
    department_names: tuple[str, ...] = ()
    professor_texts: tuple[str, ...] = ()


@dataclass(frozen=True)
class ScoredMatch:
    id: UUID
    score: float
    explanation: str


class MatcherClient(Protocol):
    algorithm_version: str

    def match_professors(
        self, profile: MatchProfile, candidates: Sequence[ProfessorCandidate]
    ) -> list[ScoredMatch]: ...

    def match_universities(
        self, profile: MatchProfile, candidates: Sequence[UniversityCandidate]
    ) -> list[ScoredMatch]: ...


def _keyword_score(profile_tokens: set[str], research: set[str], context: set[str]) -> float:
    """Weighted overlap: research terms count twice as much as contextual ones."""
    if not profile_tokens:
        return 0.0
    research_overlap = len(profile_tokens & research)
    context_overlap = len(profile_tokens & context)
    return (2 * research_overlap + context_overlap) / (2 * len(profile_tokens))


def _country_boost(country_code: str, preferred: frozenset[str]) -> float:
    return 0.1 if country_code in preferred else 0.0


class LocalMatcher:
    """Deterministic keyword matcher over the normalized professor catalog."""

    algorithm_version = LOCAL_ALGORITHM_VERSION

    def match_professors(
        self, profile: MatchProfile, candidates: Sequence[ProfessorCandidate]
    ) -> list[ScoredMatch]:
        profile_tokens = profile.tokens
        results: list[ScoredMatch] = []
        for candidate in candidates:
            research = tokens(candidate.research_areas)
            context = (
                tokens(candidate.name)
                | tokens(candidate.department_name)
                | tokens(candidate.university_name)
            )
            overlap = sorted(profile_tokens & (research | context))
            score = _keyword_score(profile_tokens, research, context)
            reasons: list[str] = []
            if overlap:
                reasons.append("matched keywords: " + ", ".join(overlap[:6]))
            if candidate.country_code in profile.preferred_countries:
                score = min(
                    1.0, score + _country_boost(candidate.country_code, profile.preferred_countries)
                )
                reasons.append(f"preferred country ({candidate.country_code})")
            explanation = (
                "Matched on " + "; ".join(reasons) + "."
                if reasons
                else "Suggested from the available professor catalog."
            )
            results.append(ScoredMatch(candidate.id, round(score, 4), explanation))
        return results

    def match_universities(
        self, profile: MatchProfile, candidates: Sequence[UniversityCandidate]
    ) -> list[ScoredMatch]:
        profile_tokens = profile.tokens
        results: list[ScoredMatch] = []
        for candidate in candidates:
            text = " ".join(
                part
                for part in (
                    candidate.name,
                    candidate.description,
                    *candidate.department_names,
                    *candidate.professor_texts,
                )
                if part
            )
            overlap = sorted(profile_tokens & tokens(text))
            score = len(overlap) / len(profile_tokens) if profile_tokens else 0.0
            reasons: list[str] = []
            if overlap:
                reasons.append("matched keywords: " + ", ".join(overlap[:6]))
            if candidate.country_code in profile.preferred_countries:
                score = min(
                    1.0, score + _country_boost(candidate.country_code, profile.preferred_countries)
                )
                reasons.append(f"preferred country ({candidate.country_code})")
            explanation = (
                "Matched on " + "; ".join(reasons) + "."
                if reasons
                else "Suggested from the available university catalog."
            )
            results.append(ScoredMatch(candidate.id, round(score, 4), explanation))
        return results


class RemoteMatcher:
    """HTTP client for the optional external ``resume_matcher`` service.

    The contract is intentionally small: POST ``/api/match`` with the profile
    and candidate descriptors, and expect ``{"results": [{"id", "score",
    "explanation"}]}``. The service is only used when explicitly configured;
    a failure surfaces as ``MatcherError`` so callers return 503 rather than
    silently persisting lower-quality fallback results.
    """

    algorithm_version = REMOTE_ALGORITHM_VERSION

    def __init__(self, base_url: str, timeout: float = 5.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout

    def _post(self, payload: dict) -> list[ScoredMatch]:
        body = json.dumps(payload).encode("utf-8")
        http_request = request.Request(
            f"{self.base_url}/api/match",
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with request.urlopen(http_request, timeout=self.timeout) as response:
                data = json.loads(response.read().decode("utf-8"))
        except (error.URLError, TimeoutError, ValueError) as exc:
            raise MatcherError(f"Resume matcher request failed: {exc}") from exc
        try:
            return [
                ScoredMatch(
                    id=UUID(str(item["id"])),
                    score=round(max(0.0, min(1.0, float(item["score"]))), 4),
                    explanation=str(item.get("explanation") or "Matched by the resume matcher."),
                )
                for item in data["results"]
            ]
        except (KeyError, TypeError, ValueError) as exc:
            raise MatcherError(f"Resume matcher returned an invalid response: {exc}") from exc

    def _profile_payload(self, profile: MatchProfile) -> dict:
        return {
            "research_interests": profile.research_interests,
            "skills": profile.skills,
            "field_of_study": profile.field_of_study,
            "preferred_degree": profile.preferred_degree,
            "preferred_countries": sorted(profile.preferred_countries),
        }

    def match_professors(
        self, profile: MatchProfile, candidates: Sequence[ProfessorCandidate]
    ) -> list[ScoredMatch]:
        return self._post(
            {
                "kind": "professor",
                "profile": self._profile_payload(profile),
                "candidates": [
                    {
                        "id": str(candidate.id),
                        "name": candidate.name,
                        "research_areas": candidate.research_areas,
                        "department_name": candidate.department_name,
                        "university_name": candidate.university_name,
                        "country_code": candidate.country_code,
                    }
                    for candidate in candidates
                ],
            }
        )

    def match_universities(
        self, profile: MatchProfile, candidates: Sequence[UniversityCandidate]
    ) -> list[ScoredMatch]:
        return self._post(
            {
                "kind": "university",
                "profile": self._profile_payload(profile),
                "candidates": [
                    {
                        "id": str(candidate.id),
                        "name": candidate.name,
                        "description": candidate.description,
                        "country_code": candidate.country_code,
                        "department_names": list(candidate.department_names),
                        "professor_texts": list(candidate.professor_texts),
                    }
                    for candidate in candidates
                ],
            }
        )


def build_matcher(resume_matcher_url: str | None) -> MatcherClient:
    """Choose the remote service when configured, otherwise the local scorer."""
    if resume_matcher_url:
        return RemoteMatcher(resume_matcher_url)
    return LocalMatcher()
