from app.demo import DEMO_EMAIL, DEMO_PASSWORD, seed_demo


def test_demo_seed_is_idempotent(seeded, session):
    first = seed_demo(session)
    second = seed_demo(session)

    assert first == second
    assert second["applications"] == 3
    assert second["outreach"] == 2
    assert second["checklists"] == 5
    assert second["saved_professors"] == 3
    assert second["strategies"] == 5
    assert second["recommendations"] == 15


def test_demo_account_can_login_and_read_planning_data(seeded, client, session):
    seed_demo(session)

    login = client.post(
        "/api/v1/auth/login",
        json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    applications = client.get("/api/v1/applications", headers=headers)
    assert applications.status_code == 200
    assert len(applications.json()) == 3

    outreach = client.get("/api/v1/outreach", headers=headers).json()
    assert len(outreach) == 2

    saved = client.get("/api/v1/me/saved-professors", headers=headers).json()
    assert len(saved) == 3

    professors = client.get("/api/v1/me/matches/professors", headers=headers).json()
    universities = client.get("/api/v1/me/matches/universities", headers=headers).json()
    assert professors
    assert universities
    assert all(item["algorithm_version"] == "local-v1" for item in professors)

    strategy = client.get("/api/v1/me/strategy", headers=headers).json()
    assert len(strategy) == 5
    assert all(item["recommendations"] for item in strategy)

    completeness = client.get("/api/v1/me/completeness", headers=headers).json()
    assert completeness["percentage"] >= 80
