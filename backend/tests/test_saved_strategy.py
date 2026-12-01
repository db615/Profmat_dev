from uuid import uuid4

PASSWORD = "long test password"


def register(client, email: str = "saved@example.com") -> dict[str, str]:
    response = client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def professor(client, query: str = "Alice Nguyen") -> dict:
    response = client.get("/api/v1/professors", params={"q": query})
    assert response.status_code == 200
    return response.json()["items"][0]


def create_application(client, headers: dict[str, str]) -> dict:
    university = client.get("/api/v1/universities").json()[0]
    program = client.get(f"/api/v1/universities/{university['id']}/programs").json()[0]
    response = client.post(
        "/api/v1/applications",
        json={
            "university_id": university["id"],
            "course_program_id": program["id"],
            "stage": "SHORTLISTED",
        },
        headers=headers,
    )
    assert response.status_code == 201
    return response.json()


def create_outreach(client, headers: dict[str, str]) -> dict:
    response = client.post(
        "/api/v1/outreach",
        json={"professor_id": professor(client)["id"], "purpose": "Discuss a PhD opening"},
        headers=headers,
    )
    assert response.status_code == 201
    return response.json()


def test_saved_professors_lifecycle(seeded, client):
    assert client.get("/api/v1/me/saved-professors").status_code == 401
    headers = register(client)
    alice = professor(client)

    saved = client.post(
        "/api/v1/me/saved-professors",
        json={"professor_id": alice["id"], "note": "Strong fit"},
        headers=headers,
    )
    assert saved.status_code == 201
    payload = saved.json()
    assert payload["professor"]["name"] == "Alice Nguyen"
    assert payload["note"] == "Strong fit"

    again = client.post(
        "/api/v1/me/saved-professors",
        json={"professor_id": alice["id"]},
        headers=headers,
    )
    assert again.status_code == 201
    assert again.json()["id"] == payload["id"]

    listed = client.get("/api/v1/me/saved-professors", headers=headers).json()
    assert [item["id"] for item in listed] == [payload["id"]]

    other = register(client, "other-saved@example.com")
    assert (
        client.delete(f"/api/v1/me/saved-professors/{payload['id']}", headers=other).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/me/saved-professors",
            json={"professor_id": str(uuid4())},
            headers=headers,
        ).status_code
        == 404
    )

    assert client.delete(
        f"/api/v1/me/saved-professors/{payload['id']}", headers=headers
    ).json() == {"status": "deleted"}
    assert client.get("/api/v1/me/saved-professors", headers=headers).json() == []


def test_strategy_generation_and_actions(seeded, client):
    assert client.get("/api/v1/me/strategy").status_code == 401
    headers = register(client)

    assert client.get("/api/v1/me/strategy", headers=headers).json() == []
    empty = client.post("/api/v1/me/strategy/generate", headers=headers)
    assert empty.status_code == 201
    assert empty.json() == []

    application = create_application(client, headers)
    outreach = create_outreach(client, headers)

    generated = client.post("/api/v1/me/strategy/generate", headers=headers)
    assert generated.status_code == 201
    strategies = generated.json()
    assert len(strategies) == 2
    assert all(item["model_version"] == "local-strategy-v1" for item in strategies)
    assert all(len(item["recommendations"]) == 3 for item in strategies)
    assert {item["target_type"] for item in strategies} == {"APPLICATION", "OUTREACH"}
    for item in strategies:
        assert (item["application_id"] is None) != (item["outreach_id"] is None)
    application_strategy = next(
        item for item in strategies if item["application_id"] == application["id"]
    )
    outreach_strategy = next(item for item in strategies if item["outreach_id"] == outreach["id"])
    assert "statement of purpose" in application_strategy["strategy"].lower()
    assert "research conversation" in outreach_strategy["strategy"].lower()

    recommendation = application_strategy["recommendations"][0]
    accepted = client.patch(
        f"/api/v1/me/recommendations/{recommendation['id']}",
        json={"status": "ACCEPTED"},
        headers=headers,
    )
    assert accepted.status_code == 200
    assert accepted.json()["status"] == "ACCEPTED"

    other = register(client, "other-strategy@example.com")
    assert (
        client.patch(
            f"/api/v1/me/recommendations/{recommendation['id']}",
            json={"status": "DISMISSED"},
            headers=other,
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/me/recommendations/{recommendation['id']}",
            json={"status": "INVALID"},
            headers=headers,
        ).status_code
        == 422
    )

    regenerated = client.post("/api/v1/me/strategy/generate", headers=headers)
    assert regenerated.status_code == 201
    assert len(regenerated.json()) == 2
    listed = client.get("/api/v1/me/strategy", headers=headers).json()
    assert len(listed) == 2
    assert sum(len(item["recommendations"]) for item in listed) == 6
