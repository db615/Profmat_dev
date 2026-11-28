PASSWORD = "long test password"


def register(client, email: str = "details@example.com") -> dict[str, str]:
    response = client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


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
    professor = client.get("/api/v1/professors").json()["items"][0]
    response = client.post(
        "/api/v1/outreach",
        json={"professor_id": professor["id"], "purpose": "Ask about PhD openings"},
        headers=headers,
    )
    assert response.status_code == 201
    return response.json()


def test_application_detail_lifecycle(seeded, client):
    headers = register(client)
    application = create_application(client, headers)
    application_id = application["id"]
    assert application["archived_at"] is None

    assert client.get(f"/api/v1/applications/{application_id}").status_code == 401
    detail = client.get(f"/api/v1/applications/{application_id}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["id"] == application_id

    patched = client.patch(
        f"/api/v1/applications/{application_id}",
        json={"stage": "SUBMITTED", "decision": "PENDING", "application_reference": "REF-1"},
        headers=headers,
    )
    assert patched.status_code == 200
    assert patched.json()["stage"] == "SUBMITTED"
    assert patched.json()["submitted_at"] is not None
    assert patched.json()["decision"] == "PENDING"

    history = client.get(f"/api/v1/applications/{application_id}/history", headers=headers).json()
    assert history[-1]["new_stage"] == "SUBMITTED"

    archived = client.post(f"/api/v1/applications/{application_id}/archive", headers=headers)
    assert archived.status_code == 200
    assert archived.json()["stage"] == "ARCHIVED"
    assert archived.json()["archived_at"] is not None
    assert (
        client.post(f"/api/v1/applications/{application_id}/archive", headers=headers).json()[
            "archived_at"
        ]
        == archived.json()["archived_at"]
    )

    other = register(client, "other-application@example.com")
    assert client.get(f"/api/v1/applications/{application_id}", headers=other).status_code == 404


def test_application_notes_and_documents(seeded, client):
    headers = register(client)
    application_id = create_application(client, headers)["id"]

    assert client.get(f"/api/v1/applications/{application_id}/notes", headers=headers).json() == []
    note = client.post(
        f"/api/v1/applications/{application_id}/notes",
        json={"body": "Email the admissions office"},
        headers=headers,
    )
    assert note.status_code == 201
    note_id = note.json()["id"]

    updated = client.patch(
        f"/api/v1/applications/{application_id}/notes/{note_id}",
        json={"body": "Email the admissions office tomorrow"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["body"].endswith("tomorrow")

    assert (
        len(client.get(f"/api/v1/applications/{application_id}/notes", headers=headers).json()) == 1
    )
    assert client.delete(
        f"/api/v1/applications/{application_id}/notes/{note_id}", headers=headers
    ).json() == {"status": "deleted"}
    assert client.get(f"/api/v1/applications/{application_id}/notes", headers=headers).json() == []

    invalid = client.post(
        f"/api/v1/applications/{application_id}/documents",
        json={"document_type": "TRANSCRIPT"},
        headers=headers,
    )
    assert invalid.status_code == 422

    document = client.post(
        f"/api/v1/applications/{application_id}/documents",
        json={"document_type": "TRANSCRIPT", "file_url": "https://example.com/transcript.pdf"},
        headers=headers,
    )
    assert document.status_code == 201
    document_id = document.json()["id"]

    documents = client.get(
        f"/api/v1/applications/{application_id}/documents", headers=headers
    ).json()
    assert [item["id"] for item in documents] == [document_id]
    assert (
        client.get(
            f"/api/v1/applications/{application_id}/documents/{document_id}", headers=headers
        ).status_code
        == 200
    )
    assert client.delete(
        f"/api/v1/applications/{application_id}/documents/{document_id}", headers=headers
    ).json() == {"status": "deleted"}
    assert (
        client.get(f"/api/v1/applications/{application_id}/documents", headers=headers).json() == []
    )


def test_application_checklist(seeded, client):
    headers = register(client)
    application_id = create_application(client, headers)["id"]

    checklist = client.post(
        "/api/v1/checklists",
        json={
            "university_application_id": application_id,
            "title": "Application documents",
            "checklist_type": "APPLICATION",
        },
        headers=headers,
    )
    assert checklist.status_code == 201
    checklist_id = checklist.json()["id"]
    assert checklist.json()["items"] == []

    item = client.post(
        f"/api/v1/checklists/{checklist_id}/items",
        json={"title": "Upload transcript"},
        headers=headers,
    )
    assert item.status_code == 201

    linked = client.get(f"/api/v1/applications/{application_id}/checklist", headers=headers).json()
    assert len(linked) == 1
    assert [entry["title"] for entry in linked[0]["items"]] == ["Upload transcript"]


def test_outreach_detail_lifecycle(seeded, client):
    headers = register(client)
    outreach = create_outreach(client, headers)
    outreach_id = outreach["id"]

    assert client.get(f"/api/v1/outreach/{outreach_id}").status_code == 401
    assert client.get(f"/api/v1/outreach/{outreach_id}", headers=headers).status_code == 200

    patched = client.patch(
        f"/api/v1/outreach/{outreach_id}",
        json={"purpose": "Discuss the funded PhD position", "stage": "CONTACTED"},
        headers=headers,
    )
    assert patched.status_code == 200
    assert patched.json()["purpose"].startswith("Discuss")
    history = client.get(f"/api/v1/outreach/{outreach_id}/history", headers=headers).json()
    assert history[-1]["new_stage"] == "CONTACTED"

    outbound = client.post(
        f"/api/v1/outreach/{outreach_id}/emails",
        json={"direction": "OUTBOUND", "subject": "Hello", "body": "I am interested"},
        headers=headers,
    )
    assert outbound.status_code == 201
    assert outbound.json()["sent_at"] is not None

    inbound = client.post(
        f"/api/v1/outreach/{outreach_id}/emails",
        json={"direction": "INBOUND", "subject": "Re: Hello", "response_summary": "Positive"},
        headers=headers,
    )
    assert inbound.status_code == 201
    assert inbound.json()["received_at"] is not None

    emails = client.get(f"/api/v1/outreach/{outreach_id}/emails", headers=headers).json()
    assert len(emails) == 2
    email_id = outbound.json()["id"]
    updated = client.patch(
        f"/api/v1/outreach/{outreach_id}/emails/{email_id}",
        json={"response_summary": "Replied"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["response_summary"] == "Replied"
    assert client.delete(
        f"/api/v1/outreach/{outreach_id}/emails/{email_id}", headers=headers
    ).json() == {"status": "deleted"}
    assert len(client.get(f"/api/v1/outreach/{outreach_id}/emails", headers=headers).json()) == 1

    checklist = client.post(
        "/api/v1/checklists",
        json={
            "professor_outreach_id": outreach_id,
            "title": "Outreach steps",
            "checklist_type": "OUTREACH",
        },
        headers=headers,
    )
    assert checklist.status_code == 201
    linked = client.get(f"/api/v1/outreach/{outreach_id}/checklist", headers=headers).json()
    assert len(linked) == 1

    assert client.delete(f"/api/v1/outreach/{outreach_id}", headers=headers).json() == {
        "status": "deleted"
    }
    assert client.get(f"/api/v1/outreach/{outreach_id}", headers=headers).status_code == 404


def test_checklist_lifecycle_and_validation(seeded, client):
    headers = register(client)
    application_id = create_application(client, headers)["id"]

    invalid = client.post(
        "/api/v1/checklists",
        json={"title": "No target", "checklist_type": "APPLICATION"},
        headers=headers,
    )
    assert invalid.status_code == 422
    both = client.post(
        "/api/v1/checklists",
        json={
            "university_application_id": application_id,
            "professor_outreach_id": application_id,
            "title": "Two targets",
            "checklist_type": "APPLICATION",
        },
        headers=headers,
    )
    assert both.status_code == 422

    checklist = client.post(
        "/api/v1/checklists",
        json={
            "university_application_id": application_id,
            "title": "Checklist",
            "checklist_type": "APPLICATION",
        },
        headers=headers,
    ).json()
    checklist_id = checklist["id"]

    detail = client.get(f"/api/v1/checklists/{checklist_id}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["items"] == []

    patched = client.patch(
        f"/api/v1/checklists/{checklist_id}",
        json={"title": "Updated checklist", "status": "IN_PROGRESS"},
        headers=headers,
    )
    assert patched.status_code == 200
    assert patched.json()["title"] == "Updated checklist"

    item = client.post(
        f"/api/v1/checklists/{checklist_id}/items",
        json={"title": "Request recommendation", "due_date": "2027-01-01"},
        headers=headers,
    )
    assert item.status_code == 201
    item_id = item.json()["id"]

    completed = client.patch(
        f"/api/v1/checklists/{checklist_id}/items/{item_id}",
        json={"status": "COMPLETED"},
        headers=headers,
    )
    assert completed.status_code == 200
    assert completed.json()["completed_at"] is not None

    reopened = client.patch(
        f"/api/v1/checklists/{checklist_id}/items/{item_id}",
        json={"status": "TODO"},
        headers=headers,
    )
    assert reopened.json()["completed_at"] is None

    items = client.get(f"/api/v1/checklists/{checklist_id}/items", headers=headers).json()
    assert [entry["id"] for entry in items] == [item_id]

    assert client.delete(
        f"/api/v1/checklists/{checklist_id}/items/{item_id}", headers=headers
    ).json() == {"status": "deleted"}
    assert client.get(f"/api/v1/checklists/{checklist_id}/items", headers=headers).json() == []

    assert client.delete(f"/api/v1/checklists/{checklist_id}", headers=headers).json() == {
        "status": "deleted"
    }
    assert client.get(f"/api/v1/checklists/{checklist_id}", headers=headers).status_code == 404
