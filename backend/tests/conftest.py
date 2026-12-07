from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from backend.db import activities, contacts, deals, organizations, stage_history
from backend.main import app


@pytest.fixture
def clock(tmp_path, monkeypatch):
    path = tmp_path / "clock.txt"
    monkeypatch.setenv("ACCOUNTABLE_CLOCK_FILE", str(path))

    def set_time(iso):
        path.write_text(datetime.fromisoformat(iso).isoformat())

    set_time("2026-12-07T09:30")
    return set_time


@pytest.fixture
def client(tmp_path, monkeypatch, clock):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "storage" / "api.db"))
    with TestClient(app, base_url="http://127.0.0.1:8000") as test_client:
        with app.state.engine.begin() as conn:
            for table in (activities, stage_history, deals, contacts, organizations):
                conn.execute(table.delete())
        yield test_client


def create(client, kind, **values):
    response = client.post(f"/api/{kind}", json=values)
    assert response.status_code == 201, response.text
    return response.json()


def edit(client, kind, record_id, **changes):
    response = client.patch(f"/api/{kind}/{record_id}", json=changes)
    assert response.status_code == 200, response.text
    return response.json()


def confirmed_delete(client, kind, record_id):
    path = f"/api/{kind}/{record_id}"
    response = client.get(path + "/deletion")
    assert response.status_code == 200
    return client.request("DELETE", path, json=response.json())


def state(client):
    response = client.get("/api/state")
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
def org(client):
    return create(client, "organizations", name="Birch Design")["id"]


@pytest.fixture
def deal(client, org):
    def create_deal(stage="New", **overrides):
        data = dict(
            name="Fit-out",
            organization_id=org,
            value_cents=1_000_000,
            expected_close_date="2026-11-25",
            stage=stage,
        )
        return create(client, "deals", **(data | overrides))

    return create_deal


def activity(client, **overrides):
    data = dict(
        type="Call",
        description="Discuss quote",
        occurred_at="2026-12-02T12:14:00",
        follow_up_date="2026-12-10",
    )
    return create(client, "activities", **(data | overrides))
