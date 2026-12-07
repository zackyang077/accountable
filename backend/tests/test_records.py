import pytest

from backend.tests.conftest import activity, confirmed_delete, create, edit, state


def preview(client, kind, record_id):
    response = client.get(f"/api/{kind}/{record_id}/deletion")
    assert response.status_code == 200
    return response.json()


def test_lead_and_deal_can_be_linked_later(client, org, deal):
    person = create(client, "contacts", name="Drew", phone="555-0101")
    sale = deal()
    assert person["status"] == "Lead" and person["organization_id"] is None
    assert sale["main_contact_id"] is None
    assert edit(client, "contacts", person["id"], organization_id=org)["organization_id"] == org
    assert edit(client, "deals", sale["id"], main_contact_id=person["id"])["main_contact_id"] == person["id"]
    assert client.patch(f"/api/deals/{sale['id']}", json={"organization_id": 99999}).status_code == 422
    assert client.patch(f"/api/deals/{sale['id']}", json={"main_contact_id": 99999}).status_code == 422


@pytest.mark.parametrize(
    "changes",
    [
        {"organization_id": None},
        {"stage": "Demo"},
        {"value_cents": -1},
        {"value_cents": 1.5},
        {"probability": -1},
        {"probability": 101},
        {"expected_close_date": "2026-02-30"},
        {"name": " "},
    ],
)
def test_api_rejects_invalid_deals(client, org, changes):
    payload = dict(
        organization_id=org, name="Deal", stage="New", value_cents=1, expected_close_date="2026-12-01"
    )
    assert client.post("/api/deals", json=payload | changes).status_code == 422
    assert state(client)["deals"] == []


def test_activity_requires_exactly_one_existing_owner(client, deal):
    person = create(client, "contacts", name="Drew")["id"]
    sale = deal()["id"]
    payload = {"type": "Note", "description": "Review", "occurred_at": "2026-12-01T09:00:00"}
    for links in ({}, {"deal_id": sale, "contact_id": person}, {"contact_id": 9999}):
        assert client.post("/api/activities", json=payload | links).status_code == 422


def test_all_org_blockers_and_a_link_added_after_preview(client, org, deal):
    path = f"/api/organizations/{org}"
    assert not preview(client, "organizations", org)["blocked"]
    person = create(client, "contacts", name="Drew", organization_id=org)
    response = client.delete(path)
    assert response.status_code == 409
    impact = response.json()["detail"]
    assert impact["contacts"] == [{"id": person["id"], "name": person["name"]}]
    assert impact["deals"] == []
    sale = deal()
    extra = deal(name="Second sale")
    impact = preview(client, "organizations", org)
    assert impact["blocked"] and impact["contacts"]
    assert {r["id"] for r in impact["deals"]} == {sale["id"], extra["id"]}
    edit(client, "contacts", person["id"], organization_id=None)
    assert client.delete(path).json()["detail"]["contacts"] == []
    for row in (sale, extra):
        assert confirmed_delete(client, "deals", row["id"]).status_code == 204
    assert not preview(client, "organizations", org)["blocked"]
    assert client.delete(path).status_code == 409
    assert confirmed_delete(client, "organizations", org).status_code == 204


def test_deleting_owner_removes_only_its_events_and_tasks(client, deal):
    person = create(client, "contacts", name="Drew")["id"]
    other = create(client, "contacts", name="River")["id"]
    sale = deal(main_contact_id=person)["id"]
    reviewed = preview(client, "contacts", person)
    activity(client, contact_id=person)
    conflict = client.request("DELETE", f"/api/contacts/{person}", json=reviewed)
    assert conflict.status_code == 409
    assert conflict.json()["detail"]["follow_up_count"] == 1
    activity(client, deal_id=sale)
    untouched = activity(client, contact_id=other)
    impact = preview(client, "contacts", person)
    assert (impact["timeline_count"], impact["follow_up_count"]) == (1, 1)
    assert [r["id"] for r in impact["deals"]] == [sale]
    assert client.request("DELETE", f"/api/contacts/{person}", json=impact).status_code == 204
    after = state(client)
    assert after["deals"][0]["main_contact_id"] is None
    assert len(after["events"]) == 3
    assert all(e["contact_id"] != person for e in after["events"])
    impact = preview(client, "deals", sale)
    assert (impact["timeline_count"], impact["follow_up_count"]) == (2, 1)
    assert client.request("DELETE", f"/api/deals/{sale}", json=impact).status_code == 204
    after = state(client)
    assert after["events"] == [untouched]
    assert after["dashboard"]["tasks"]["later"] == [untouched]
    assert [r["id"] for r in after["contacts"]] == [other]


def test_stale_confirmation_cannot_delete_a_replacement(client):
    original = create(client, "contacts", name="Alex")
    path = f"/api/contacts/{original['id']}"
    reviewed = preview(client, "contacts", original["id"])
    assert client.request("DELETE", path, json=reviewed).status_code == 204
    replacement = create(client, "contacts", name="Alex")
    assert replacement["id"] != original["id"]
    assert client.request("DELETE", path, json=reviewed).status_code == 404
    assert state(client)["contacts"] == [replacement]


def test_deletion_rechecks_a_deals_reviewed_values_links_and_timeline(client, org, deal):
    sale = deal()["id"]
    path = f"/api/deals/{sale}"
    reviewed = preview(client, "deals", sale)
    other = create(client, "organizations", name="New company")
    person = create(client, "contacts", name="New buyer")
    edit(client, "deals", sale, organization_id=other["id"], main_contact_id=person["id"])
    response = client.request("DELETE", path, json=reviewed)
    assert response.status_code == 409
    changed = response.json()["detail"]
    assert changed["organization"] == {"id": other["id"], "name": "New company"}
    assert changed["main_contact"] == {"id": person["id"], "name": "New buyer"}
    entry = activity(client, deal_id=sale)
    reviewed = preview(client, "deals", sale)
    edit(client, "activities", entry["id"], description="Updated discussion")
    assert client.request("DELETE", path, json=reviewed).status_code == 409
    assert confirmed_delete(client, "deals", sale).status_code == 204
