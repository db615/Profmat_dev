from io import BytesIO

from docx import Document

from app.services.cv import applyable_values, parse_cv

PASSWORD = "long test password"

SAMPLE_CV = """Aarav Sharma
aarav.sharma@example.com | +91 98765 43210

Summary
Data science graduate focused on machine learning and responsible AI.

Education
MSc in Data Science, University of Amsterdam, 2022 - 2024
GPA: 8.7/10
BSc in Computer Science, University of Delhi, 2018 - 2022

Research Interests
Machine learning, natural language processing, and fairness in AI.

Skills
Python, SQL, PyTorch, scikit-learn, Docker, Data Visualization

Test Scores
TOEFL 112
GRE 325

Publications
Fairness Audits for Clinical NLP. Journal of Biomedical Informatics, 2024.

Research Experience
Research Assistant, Intelligent Systems Lab, University of Amsterdam, 2023 - 2024.
Built evaluation pipelines for clinical language models.
"""


def register(client, email: str = "cv@example.com") -> dict[str, str]:
    response = client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def upload(
    client,
    headers: dict[str, str],
    content: bytes | None = None,
    filename: str = "aarav-sharma-cv.txt",
    content_type: str = "text/plain",
):
    return client.post(
        "/api/v1/me/cvs/upload",
        files={
            "file": (filename, content if content is not None else SAMPLE_CV.encode(), content_type)
        },
        data={"version": "v1"},
        headers=headers,
    )


def test_parser_extracts_profile_fields():
    parsed = parse_cv(SAMPLE_CV)

    assert parsed["full_name"] == "Aarav Sharma"
    assert parsed["email"] == "aarav.sharma@example.com"
    assert parsed["phone"] == "+91 98765 43210"
    assert parsed["graduation_year"] == 2024
    assert [item["degree_level"] for item in parsed["education"]] == ["MSc", "BSc"]
    assert parsed["education"][0]["field_of_study"] == "Data Science"
    assert parsed["education"][0]["institution"] == "University of Amsterdam"
    assert parsed["education"][0]["gpa"] == "8.7/10"
    assert {"test_type": "TOEFL", "score": "112", "test_date": None} in parsed["test_scores"]
    assert "Python" in parsed["skills"]
    assert "PyTorch" in parsed["skills"]
    assert "Test Scores" not in parsed["skills"]
    assert "TOEFL 112" not in parsed["skills"]
    assert "fairness in AI" in parsed["research_interests"]
    assert parsed["publications"][0]["title"] == "Fairness Audits for Clinical NLP"
    assert parsed["publications"][0]["year"] == 2024
    assert "clinical language models" in parsed["research_experience"]

    values = applyable_values(parsed)
    assert values["degree_level"] == "MSc"
    assert values["previous_university"] == "University of Amsterdam"
    assert values["english_test_score"] == "TOEFL 112"


def test_upload_list_download_and_delete(seeded, client):
    headers = register(client)
    response = upload(client, headers)

    assert response.status_code == 201
    payload = response.json()
    assert payload["original_filename"] == "aarav-sharma-cv.txt"
    assert payload["content_type"] == "text/plain"
    assert payload["size_bytes"] == len(SAMPLE_CV.encode())
    assert payload["version"] == "v1"
    assert payload["parse_status"] == "PARSED"
    assert payload["parser_version"] == "local-cv-parser-v1"
    assert payload["file_url"] == f"/api/v1/me/cvs/{payload['id']}/download"
    assert payload["parsed_data"]["full_name"] == "Aarav Sharma"

    listing = client.get("/api/v1/me/cvs", headers=headers)
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()] == [payload["id"]]

    detail = client.get(f"/api/v1/me/cvs/{payload['id']}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["parsed_data"]["graduation_year"] == 2024

    download = client.get(f"/api/v1/me/cvs/{payload['id']}/download", headers=headers)
    assert download.status_code == 200
    assert download.content == SAMPLE_CV.encode()
    assert "attachment" in download.headers["content-disposition"]

    completeness = client.get("/api/v1/me/completeness", headers=headers).json()
    assert "cv" in completeness["completed"]

    deleted = client.delete(f"/api/v1/me/cvs/{payload['id']}", headers=headers)
    assert deleted.status_code == 200
    assert client.get(f"/api/v1/me/cvs/{payload['id']}", headers=headers).status_code == 404
    assert (
        client.get(f"/api/v1/me/cvs/{payload['id']}/download", headers=headers).status_code == 404
    )


def test_upload_rejects_bad_files(seeded, client):
    headers = register(client)

    bad_extension = upload(client, headers, filename="cv.exe", content_type="application/pdf")
    assert bad_extension.status_code == 400

    empty = upload(client, headers, content=b"", filename="cv.txt")
    assert empty.status_code == 400

    mismatched = upload(client, headers, filename="cv.docx", content_type="application/pdf")
    assert mismatched.status_code == 400

    client.app.state.settings.cv_max_bytes = 1024
    oversized = upload(client, headers, content=b"x" * 2048)
    assert oversized.status_code == 413


def test_uploaded_docx_is_parsed(seeded, client):
    headers = register(client)
    document = Document()
    for line in SAMPLE_CV.splitlines():
        document.add_paragraph(line)
    buffer = BytesIO()
    document.save(buffer)

    response = upload(
        client,
        headers,
        content=buffer.getvalue(),
        filename="cv.docx",
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )

    assert response.status_code == 201
    assert response.json()["parsed_data"]["full_name"] == "Aarav Sharma"


def test_cv_ownership_is_enforced(seeded, client):
    owner = register(client, "owner@example.com")
    payload = upload(client, owner).json()
    stranger = register(client, "stranger@example.com")

    assert client.get(f"/api/v1/me/cvs/{payload['id']}", headers=stranger).status_code == 404
    assert (
        client.get(f"/api/v1/me/cvs/{payload['id']}/download", headers=stranger).status_code == 404
    )
    assert (
        client.post(
            f"/api/v1/me/cvs/{payload['id']}/apply",
            json={"fields": ["degree_level"]},
            headers=stranger,
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/me/cvs/{payload['id']}", headers=stranger).status_code == 404


def test_apply_prefills_profiles_and_respects_overwrite(seeded, client):
    headers = register(client)
    payload = upload(client, headers).json()

    client.put(
        "/api/v1/me/academic-profile",
        json={"field_of_study": "Physics"},
        headers=headers,
    )

    response = client.post(
        f"/api/v1/me/cvs/{payload['id']}/apply",
        json={"fields": ["full_name", "degree_level", "field_of_study", "skills", "publications"]},
        headers=headers,
    )
    assert response.status_code == 200
    result = response.json()
    assert set(result["applied"]) == {"full_name", "degree_level", "skills", "publications"}
    assert result["skipped"] == ["field_of_study"]
    assert result["academic_profile"]["degree_level"] == "MSc"
    assert result["academic_profile"]["field_of_study"] == "Physics"
    assert "Python" in result["research_profile"]["skills"]
    assert result["completeness"]["percentage"] > 0

    me = client.get("/api/v1/auth/me", headers=headers).json()
    assert me["full_name"] == "Aarav Sharma"

    overwritten = client.post(
        f"/api/v1/me/cvs/{payload['id']}/apply",
        json={"fields": ["field_of_study"], "overwrite": True},
        headers=headers,
    )
    assert overwritten.status_code == 200
    assert overwritten.json()["applied"] == ["field_of_study"]
    assert overwritten.json()["academic_profile"]["field_of_study"] == "Data Science"

    unknown = client.post(
        f"/api/v1/me/cvs/{payload['id']}/apply",
        json={"fields": ["password_hash"]},
        headers=headers,
    )
    assert unknown.status_code == 400
