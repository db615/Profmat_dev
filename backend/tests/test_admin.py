"""Administrator API: permissions, users, catalog and content."""

from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.models import (
    Department,
    University,
    User,
)

PASSWORD = "long test password"


def register(client, email: str) -> dict[str, str]:
    response = client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def promote(session, email: str) -> User:
    session.expire_all()
    user = session.scalar(select(User).where(User.email == email))
    user.role = "ADMIN"
    session.commit()
    return user


def admin_headers(client, session, email: str = "admin@example.com") -> dict[str, str]:
    headers = register(client, email)
    promote(session, email)
    return headers


def test_admin_requires_role(client):
    headers = register(client, "member@example.com")
    assert client.get("/api/v1/admin/summary").status_code == 401
    assert client.get("/api/v1/admin/summary", headers=headers).status_code == 403
    assert (
        client.post(
            "/api/v1/admin/countries",
            json={"country_code": "ZZ", "name": "Zedland"},
            headers=headers,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/v1/admin/users/{uuid4()}", headers=headers).status_code == 403


def test_admin_user_management(client, session):
    headers = admin_headers(client, session)
    member_headers = register(client, "member@example.com")
    session.expire_all()
    member = session.scalar(select(User).where(User.email == "member@example.com"))
    admin = session.scalar(select(User).where(User.email == "admin@example.com"))

    listing = client.get("/api/v1/admin/users?q=member", headers=headers)
    assert listing.status_code == 200
    assert listing.json()["total"] == 1
    assert listing.json()["items"][0]["email"] == "member@example.com"

    detail = client.get(f"/api/v1/admin/users/{member.id}", headers=headers)
    assert detail.status_code == 200
    assert "password_hash" not in detail.text
    assert client.get(f"/api/v1/admin/users/{uuid4()}", headers=headers).status_code == 404

    promoted = client.patch(
        f"/api/v1/admin/users/{member.id}", json={"role": "ADMIN"}, headers=headers
    )
    assert promoted.status_code == 200
    assert promoted.json()["role"] == "ADMIN"
    assert (
        client.patch(
            f"/api/v1/admin/users/{member.id}", json={"role": "USER"}, headers=headers
        ).status_code
        == 200
    )

    assert (
        client.patch(
            f"/api/v1/admin/users/{admin.id}", json={"role": "USER"}, headers=headers
        ).status_code
        == 400
    )
    assert client.delete(f"/api/v1/admin/users/{admin.id}", headers=headers).status_code == 400
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin.id}", json={"is_active": False}, headers=headers
        ).status_code
        == 400
    )

    deactivated = client.patch(
        f"/api/v1/admin/users/{member.id}", json={"is_active": False}, headers=headers
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False
    assert client.get("/api/v1/auth/me", headers=member_headers).status_code == 401

    reactivated = client.patch(
        f"/api/v1/admin/users/{member.id}", json={"is_active": True}, headers=headers
    )
    assert reactivated.status_code == 200
    assert client.get("/api/v1/auth/me", headers=member_headers).status_code == 200

    assert (
        client.patch(f"/api/v1/admin/users/{member.id}", json={}, headers=headers).status_code
        == 400
    )
    assert client.delete(f"/api/v1/admin/users/{member.id}", headers=headers).status_code == 200
    assert client.get(f"/api/v1/admin/users/{member.id}", headers=headers).status_code == 404


def test_admin_summary(seeded, client, session):
    headers = admin_headers(client, session)
    summary = client.get("/api/v1/admin/summary", headers=headers)
    assert summary.status_code == 200
    payload = summary.json()
    assert payload["users"] == 1
    assert payload["admins"] == 1
    assert payload["professors"] == 17
    assert payload["visible_professors"] == 17
    assert payload["news"] == 3
    assert payload["countries"] == 6


def test_admin_professor_lifecycle(seeded, client, session):
    headers = admin_headers(client, session)
    session.expire_all()
    university = session.scalar(select(University).where(University.name == "Stanford University"))
    department = session.scalar(select(Department).where(Department.university_id == university.id))
    other_department = session.scalar(
        select(Department).where(Department.university_id != university.id)
    )

    created = client.post(
        "/api/v1/admin/professors",
        json={
            "university_id": str(university.id),
            "department_id": str(department.id),
            "name": "Admin Created Professor",
            "email": "created@example.edu",
            "designation": "Lecturer",
            "research_areas": "graph theory",
        },
        headers=headers,
    )
    assert created.status_code == 201
    professor = created.json()
    assert professor["is_verified"] is False
    assert professor["is_visible"] is True
    assert professor["archived_at"] is None
    professor_id = professor["id"]

    assert (
        client.post(
            "/api/v1/admin/professors",
            json={
                "university_id": str(university.id),
                "department_id": str(other_department.id),
                "name": "Wrong Department",
            },
            headers=headers,
        ).status_code
        == 422
    )

    public = client.get("/api/v1/professors?q=Admin Created Professor")
    assert public.json()["total"] == 1
    assert client.get(f"/api/v1/professors/{professor_id}").status_code == 200

    verified = client.post(f"/api/v1/admin/professors/{professor_id}/verify", headers=headers)
    assert verified.status_code == 200
    assert verified.json()["is_verified"] is True
    unverified = client.post(f"/api/v1/admin/professors/{professor_id}/unverify", headers=headers)
    assert unverified.json()["is_verified"] is False

    hidden = client.post(
        f"/api/v1/admin/professors/{professor_id}/visibility",
        json={"is_visible": False},
        headers=headers,
    )
    assert hidden.status_code == 200
    assert client.get("/api/v1/professors?q=Admin Created Professor").json()["total"] == 0
    assert client.get(f"/api/v1/professors/{professor_id}").status_code == 404

    client.post(
        f"/api/v1/admin/professors/{professor_id}/visibility",
        json={"is_visible": True},
        headers=headers,
    )
    assert client.get(f"/api/v1/professors/{professor_id}").status_code == 200

    archived = client.post(f"/api/v1/admin/professors/{professor_id}/archive", headers=headers)
    assert archived.json()["archived_at"] is not None
    assert client.get("/api/v1/professors?q=Admin Created Professor").json()["total"] == 0
    restored = client.post(f"/api/v1/admin/professors/{professor_id}/restore", headers=headers)
    assert restored.json()["archived_at"] is None

    publication = client.post(
        f"/api/v1/admin/professors/{professor_id}/publications",
        json={"title": "Graphs and Things", "venue": "Journal", "year": 2026},
        headers=headers,
    )
    assert publication.status_code == 201
    publications = client.get(f"/api/v1/professors/{professor_id}/publications")
    assert [item["title"] for item in publications.json()] == ["Graphs and Things"]
    assert (
        client.patch(
            f"/api/v1/admin/publications/{publication.json()['id']}",
            json={"year": 2025},
            headers=headers,
        ).json()["year"]
        == 2025
    )

    interest = client.post(
        f"/api/v1/admin/professors/{professor_id}/research-interests",
        json={"name": "Graph theory"},
        headers=headers,
    )
    assert interest.status_code == 201
    assert (
        client.post(
            f"/api/v1/admin/professors/{professor_id}/research-interests",
            json={"name": "Graph theory"},
            headers=headers,
        ).status_code
        == 409
    )
    assert (
        "Graph theory" in client.get(f"/api/v1/professors/{professor_id}/research-interests").json()
    )

    updated = client.patch(
        f"/api/v1/admin/professors/{professor_id}",
        json={"designation": "Senior Lecturer"},
        headers=headers,
    )
    assert updated.json()["designation"] == "Senior Lecturer"

    assert (
        client.delete(
            f"/api/v1/admin/publications/{publication.json()['id']}", headers=headers
        ).status_code
        == 200
    )
    assert (
        client.delete(
            f"/api/v1/admin/research-interests/{interest.json()['id']}", headers=headers
        ).status_code
        == 200
    )
    assert (
        client.delete(f"/api/v1/admin/professors/{professor_id}", headers=headers).status_code
        == 200
    )
    assert (
        client.get(f"/api/v1/admin/professors/{professor_id}", headers=headers).status_code == 404
    )


def test_admin_catalog_crud(seeded, client, session):
    headers = admin_headers(client, session)
    session.expire_all()
    country = client.post(
        "/api/v1/admin/countries",
        json={"country_code": "ZZ", "name": "Zedland", "living_cost": "100"},
        headers=headers,
    )
    assert country.status_code == 201
    assert (
        client.post(
            "/api/v1/admin/countries",
            json={"country_code": "ZZ", "name": "Zedland"},
            headers=headers,
        ).status_code
        == 409
    )
    assert (
        client.patch(
            "/api/v1/admin/countries/ZZ", json={"name": "Zedlandia"}, headers=headers
        ).json()["name"]
        == "Zedlandia"
    )
    assert client.get("/api/v1/admin/countries/ZZ", headers=headers).status_code == 200
    assert client.delete("/api/v1/admin/countries/US", headers=headers).status_code == 409
    assert client.delete("/api/v1/admin/countries/ZZ", headers=headers).status_code == 200
    assert client.get("/api/v1/admin/countries/ZZ", headers=headers).status_code == 404

    university = client.post(
        "/api/v1/admin/universities",
        json={
            "name": "Admin University",
            "country_code": "US",
            "website": "https://admin.example.edu",
        },
        headers=headers,
    )
    assert university.status_code == 201
    university_id = university.json()["id"]
    assert (
        client.patch(
            f"/api/v1/admin/universities/{university_id}",
            json={"ranking": "Top 10"},
            headers=headers,
        ).json()["ranking"]
        == "Top 10"
    )
    assert (
        client.get("/api/v1/admin/universities?q=Admin University", headers=headers).json()["total"]
        == 1
    )

    department = client.post(
        "/api/v1/admin/departments",
        json={"university_id": university_id, "name": "Admin Department"},
        headers=headers,
    )
    assert department.status_code == 201
    assert (
        client.patch(
            f"/api/v1/admin/departments/{department.json()['id']}",
            json={"description": "New"},
            headers=headers,
        ).json()["description"]
        == "New"
    )
    assert (
        client.post(
            "/api/v1/admin/departments",
            json={"university_id": str(uuid4()), "name": "Orphan"},
            headers=headers,
        ).status_code
        == 404
    )

    program = client.post(
        "/api/v1/admin/programs",
        json={
            "university_id": university_id,
            "name": "Admin Program",
            "application_deadline": "2026-05-01",
        },
        headers=headers,
    )
    assert program.status_code == 201
    assert program.json()["application_deadline"] == "2026-05-01"
    assert (
        client.patch(
            f"/api/v1/admin/programs/{program.json()['id']}",
            json={"degree_level": "PhD"},
            headers=headers,
        ).json()["degree_level"]
        == "PhD"
    )

    funding = client.post(
        "/api/v1/admin/funding",
        json={
            "university_id": university_id,
            "title": "Admin Scholarship",
            "deadline": "2026-06-01",
        },
        headers=headers,
    )
    assert funding.status_code == 201
    assert (
        client.patch(
            f"/api/v1/admin/funding/{funding.json()['id']}",
            json={"amount": "USD 10,000"},
            headers=headers,
        ).json()["amount"]
        == "USD 10,000"
    )

    visa = client.post(
        "/api/v1/admin/visas",
        json={"country_code": "US", "visa_type": "Admin Visa"},
        headers=headers,
    )
    assert visa.status_code == 201
    assert (
        client.patch(
            f"/api/v1/admin/visas/{visa.json()['id']}",
            json={"processing_time": "2 weeks"},
            headers=headers,
        ).json()["processing_time"]
        == "2 weeks"
    )

    for resource, item_id in (
        ("visas", visa.json()["id"]),
        ("funding", funding.json()["id"]),
        ("programs", program.json()["id"]),
        ("departments", department.json()["id"]),
    ):
        assert (
            client.delete(f"/api/v1/admin/{resource}/{item_id}", headers=headers).status_code == 200
        )

    assert (
        client.delete(f"/api/v1/admin/universities/{university_id}", headers=headers).status_code
        == 200
    )
    assert (
        client.get(f"/api/v1/admin/universities/{university_id}", headers=headers).status_code
        == 404
    )


def test_admin_content_flow(seeded, client, session):
    headers = admin_headers(client, session)
    session.expire_all()
    university = session.scalar(select(University).limit(1))

    news = client.post(
        "/api/v1/admin/news",
        json={"title": "Draft news", "category": "Admissions", "is_published": False},
        headers=headers,
    )
    assert news.status_code == 201
    assert len(client.get("/api/v1/news").json()) == 3
    assert client.get("/api/v1/admin/news?is_published=false", headers=headers).json()["total"] == 1
    assert (
        client.patch(
            f"/api/v1/admin/news/{news.json()['id']}",
            json={"is_published": True},
            headers=headers,
        ).json()["is_published"]
        is True
    )
    assert len(client.get("/api/v1/news").json()) == 4

    advertisement = client.post(
        "/api/v1/admin/advertisements",
        json={
            "university_id": str(university.id),
            "title": "Admin ad",
            "target_url": "https://ad.example.edu",
        },
        headers=headers,
    )
    assert advertisement.status_code == 201
    assert len(client.get("/api/v1/advertisements").json()) == 3
    click = client.post(f"/api/v1/advertisements/{advertisement.json()['id']}/click")
    assert click.status_code == 200
    assert click.json()["clicks"] == 1
    reset = client.post(
        f"/api/v1/admin/advertisements/{advertisement.json()['id']}/reset-clicks",
        headers=headers,
    )
    assert reset.json()["clicks"] == 0
    assert (
        client.patch(
            f"/api/v1/admin/advertisements/{advertisement.json()['id']}",
            json={"is_active": False},
            headers=headers,
        ).json()["is_active"]
        is False
    )
    assert len(client.get("/api/v1/advertisements").json()) == 2

    information = client.post(
        "/api/v1/admin/important-information",
        json={"title": "Admin info", "content": "Read this"},
        headers=headers,
    )
    assert information.status_code == 201
    assert "Admin info" in [
        item["title"] for item in client.get("/api/v1/important-information").json()
    ]
    assert (
        client.patch(
            f"/api/v1/admin/important-information/{information.json()['id']}",
            json={"is_active": False},
            headers=headers,
        ).json()["is_active"]
        is False
    )
    assert client.get("/api/v1/important-information").json() == []

    opportunity = client.post(
        "/api/v1/admin/featured-opportunities",
        json={
            "university_id": str(university.id),
            "title": "Admin opportunity",
            "target_url": "https://opp.example.edu",
        },
        headers=headers,
    )
    assert opportunity.status_code == 201
    assert len(client.get("/api/v1/featured-opportunities").json()) == 1
    click = client.post(f"/api/v1/featured-opportunities/{opportunity.json()['id']}/click")
    assert click.json()["clicks"] == 1
    assert (
        client.patch(
            f"/api/v1/admin/featured-opportunities/{opportunity.json()['id']}",
            json={"is_active": False},
            headers=headers,
        ).json()["is_active"]
        is False
    )
    assert client.get("/api/v1/featured-opportunities").json() == []

    for resource, item_id in (
        ("news", news.json()["id"]),
        ("advertisements", advertisement.json()["id"]),
        ("important-information", information.json()["id"]),
        ("featured-opportunities", opportunity.json()["id"]),
    ):
        assert (
            client.delete(f"/api/v1/admin/{resource}/{item_id}", headers=headers).status_code == 200
        )


def test_admin_writes_require_csrf(app, client, session):
    headers = admin_headers(client, session)
    raw = TestClient(app)
    assert raw.get("/api/v1/admin/summary", headers=headers).status_code == 200
    assert (
        raw.post(
            "/api/v1/admin/news",
            json={"title": "No CSRF"},
            headers=headers,
        ).status_code
        == 403
    )
