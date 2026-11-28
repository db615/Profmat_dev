PASSWORD = "long test password"


def register(client, email: str = "deep-profile@example.com") -> dict[str, str]:
    response = client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_degrees_crud(seeded, client):
    assert client.get("/api/v1/me/degrees").status_code == 401
    headers = register(client)

    assert client.get("/api/v1/me/degrees", headers=headers).json() == []
    created = client.post(
        "/api/v1/me/degrees",
        json={
            "degree_level": "BSc",
            "field_of_study": "Computer Science",
            "institution": "Example University",
            "start_year": 2021,
            "end_year": 2025,
            "gpa": "3.8/4.0",
        },
        headers=headers,
    )
    assert created.status_code == 201
    degree_id = created.json()["id"]
    assert created.json()["is_current"] is False

    listed = client.get("/api/v1/me/degrees", headers=headers).json()
    assert [item["id"] for item in listed] == [degree_id]

    updated = client.patch(
        f"/api/v1/me/degrees/{degree_id}",
        json={"is_current": True, "gpa": "3.9/4.0"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["is_current"] is True
    assert updated.json()["gpa"] == "3.9/4.0"

    other = register(client, "other-degrees@example.com")
    assert (
        client.patch(
            f"/api/v1/me/degrees/{degree_id}", json={"gpa": "4.0"}, headers=other
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/me/degrees/{degree_id}", headers=other).status_code == 404

    assert client.delete(f"/api/v1/me/degrees/{degree_id}", headers=headers).json() == {
        "status": "deleted"
    }
    assert client.get("/api/v1/me/degrees", headers=headers).json() == []


def test_test_scores_crud(seeded, client):
    headers = register(client)
    created = client.post(
        "/api/v1/me/test-scores",
        json={"test_type": "TOEFL", "score": "110", "test_date": "2026-10-01"},
        headers=headers,
    )
    assert created.status_code == 201
    score_id = created.json()["id"]
    assert created.json()["test_date"] == "2026-10-01"

    updated = client.patch(
        f"/api/v1/me/test-scores/{score_id}",
        json={"score": "115", "notes": "Valid for two years"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["score"] == "115"
    assert updated.json()["notes"] == "Valid for two years"

    assert len(client.get("/api/v1/me/test-scores", headers=headers).json()) == 1
    assert client.delete(f"/api/v1/me/test-scores/{score_id}", headers=headers).json() == {
        "status": "deleted"
    }
    assert client.get("/api/v1/me/test-scores", headers=headers).json() == []


def test_research_experiences_crud(seeded, client):
    headers = register(client)
    created = client.post(
        "/api/v1/me/research-experiences",
        json={
            "title": "Undergraduate research assistant",
            "organization": "Example Lab",
            "description": "Worked on computer vision.",
            "start_date": "2024-06-01",
            "is_current": True,
        },
        headers=headers,
    )
    assert created.status_code == 201
    experience_id = created.json()["id"]
    assert created.json()["is_current"] is True

    updated = client.patch(
        f"/api/v1/me/research-experiences/{experience_id}",
        json={"end_date": "2025-06-01", "is_current": False},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["end_date"] == "2025-06-01"
    assert updated.json()["is_current"] is False

    assert len(client.get("/api/v1/me/research-experiences", headers=headers).json()) == 1
    assert client.delete(
        f"/api/v1/me/research-experiences/{experience_id}", headers=headers
    ).json() == {"status": "deleted"}
    assert client.get("/api/v1/me/research-experiences", headers=headers).json() == []


def test_publications_crud(seeded, client):
    headers = register(client)
    created = client.post(
        "/api/v1/me/publications",
        json={
            "title": "A Study of Things",
            "venue": "Example Conference",
            "year": 2026,
            "doi": "10.1000/example",
            "status": "PUBLISHED",
        },
        headers=headers,
    )
    assert created.status_code == 201
    publication_id = created.json()["id"]

    updated = client.patch(
        f"/api/v1/me/publications/{publication_id}",
        json={"status": "UNDER_REVIEW", "url": "https://example.com/paper"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "UNDER_REVIEW"
    assert updated.json()["url"] == "https://example.com/paper"

    listed = client.get("/api/v1/me/publications", headers=headers).json()
    assert [item["id"] for item in listed] == [publication_id]
    assert client.delete(f"/api/v1/me/publications/{publication_id}", headers=headers).json() == {
        "status": "deleted"
    }
    assert client.get("/api/v1/me/publications", headers=headers).json() == []
