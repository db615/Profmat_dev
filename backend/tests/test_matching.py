from uuid import uuid4

from sqlalchemy import select

from app.core.config import Settings
from app.models import MatchResult
from app.services.matching import (
    LocalMatcher,
    MatchProfile,
    ProfessorCandidate,
    RemoteMatcher,
    build_matcher,
)

PASSWORD = "long test password"


def register(client, email: str = "matches@example.com") -> dict[str, str]:
    response = client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def configure_profile(
    client,
    headers: dict[str, str],
    interests: str = "machine learning computer vision",
    country: str = "US",
) -> None:
    response = client.put(
        "/api/v1/me/research-profile",
        json={"research_interests": interests, "skills": "python"},
        headers=headers,
    )
    assert response.status_code == 200
    response = client.post(
        "/api/v1/me/preferences", json={"country_code": country}, headers=headers
    )
    assert response.status_code == 201


def single_fk(match: MatchResult) -> int:
    return sum(
        1
        for value in (
            match.professor_id,
            match.university_id,
            match.course_program_id,
            match.funding_id,
        )
        if value is not None
    )


def test_matching_requires_authentication(client):
    assert client.get("/api/v1/me/matches/professors").status_code == 401
    assert client.post("/api/v1/me/matches/professors", json={}).status_code == 401
    assert client.get("/api/v1/me/matches/universities").status_code == 401
    assert client.post("/api/v1/me/matches/universities/refresh", json={}).status_code == 401


def test_professor_matches_persist_and_refresh(seeded, client, session):
    headers = register(client)
    configure_profile(client, headers)

    assert client.get("/api/v1/me/matches/professors", headers=headers).json() == []

    generated = client.post("/api/v1/me/matches/professors/refresh", headers=headers)
    assert generated.status_code == 200
    matches = generated.json()
    assert matches
    assert matches[0]["professor"]["name"] == "Alice Nguyen"
    assert matches[0]["algorithm_version"] == "local-v1"
    assert matches[0]["match_score"] >= matches[-1]["match_score"]
    assert "machine" in matches[0]["explanation"]

    rows = list(session.scalars(select(MatchResult)))
    assert rows
    assert all(row.professor_id is not None for row in rows)
    assert all(single_fk(row) == 1 for row in rows)
    assert all(row.algorithm_version == "local-v1" for row in rows)

    listed = client.get("/api/v1/me/matches/professors", headers=headers)
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [item["id"] for item in matches]

    refreshed = client.post("/api/v1/me/matches/professors", headers=headers)
    assert refreshed.status_code == 200
    assert len(refreshed.json()) == len(matches)
    assert len(list(session.scalars(select(MatchResult)))) == len(matches)


def test_university_matches_do_not_replace_professor_matches(seeded, client, session):
    headers = register(client)
    configure_profile(client, headers)

    professors = client.post("/api/v1/me/matches/professors", headers=headers).json()
    assert professors

    universities = client.post("/api/v1/me/matches/universities", headers=headers)
    assert universities.status_code == 200
    payload = universities.json()
    assert payload
    assert payload[0]["university"]["name"] == "Stanford University"
    assert payload[0]["algorithm_version"] == "local-v1"

    rows = list(session.scalars(select(MatchResult)))
    university_rows = [row for row in rows if row.university_id is not None]
    professor_rows = [row for row in rows if row.professor_id is not None]
    assert university_rows
    assert professor_rows
    assert all(single_fk(row) == 1 for row in rows)
    assert len(client.get("/api/v1/me/matches/professors", headers=headers).json()) == len(
        professors
    )


def test_professor_match_details_live_then_persisted(seeded, client):
    headers = register(client)
    configure_profile(client, headers)

    professor = client.get("/api/v1/professors", params={"q": "Alice Nguyen"}).json()["items"][0]

    live = client.get(f"/api/v1/professors/{professor['id']}/match-details", headers=headers)
    assert live.status_code == 200
    assert live.json()["matched"] is False
    assert live.json()["match_score"] > 0
    assert live.json()["algorithm_version"] == "local-v1"

    client.post("/api/v1/me/matches/professors/refresh", headers=headers)
    persisted = client.get(
        f"/api/v1/professors/{professor['id']}/match-details", headers=headers
    ).json()
    assert persisted["matched"] is True
    assert persisted["generated_at"] is not None

    assert (
        client.get(f"/api/v1/professors/{uuid4()}/match-details", headers=headers).status_code
        == 404
    )
    assert client.get(f"/api/v1/professors/{professor['id']}/match-details").status_code == 401


def test_local_matcher_ranks_keywords_and_prefers_country():
    machine = ProfessorCandidate(
        id=uuid4(),
        name="Machine Researcher",
        research_areas="machine learning",
        department_name=None,
        university_name="US University",
        country_code="US",
    )
    german = ProfessorCandidate(
        id=uuid4(),
        name="Data Researcher",
        research_areas="data mining",
        department_name=None,
        university_name="DE University",
        country_code="DE",
    )
    profile = MatchProfile(
        research_interests="machine learning", preferred_countries=frozenset({"DE"})
    )
    scored = {
        result.id: result for result in LocalMatcher().match_professors(profile, [machine, german])
    }
    assert scored[machine.id].score > scored[german.id].score
    assert "preferred country (DE)" in scored[german.id].explanation
    assert "machine" in scored[machine.id].explanation


def test_build_matcher_selects_remote_only_when_configured():
    local = build_matcher(None)
    assert isinstance(local, LocalMatcher)

    settings = Settings(
        _env_file=None,
        environment="test",
        database_url="sqlite+pysqlite://",
        resume_matcher_url="http://resume-matcher:9000",
    )
    remote = build_matcher(settings.resume_matcher_url)
    assert isinstance(remote, RemoteMatcher)
    assert remote.algorithm_version == "resume-matcher-v1"
