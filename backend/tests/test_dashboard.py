from backend.tests.conftest import activity, confirmed_delete, create, edit, state


def test_local_midnight_task_groups_late_and_completion(client, clock, deal):
    clock("2026-11-30T23:59:59")
    person = create(client, "contacts", name="Drew")["id"]
    sale = deal(expected_close_date="2026-11-30")
    tasks = [
        (name, date)
        for name, date in [
            ("Later B", "2026-12-02"),
            ("Today", "2026-11-30"),
            ("Overdue", "2026-11-29"),
            ("Later A", "2026-12-01"),
        ]
    ]
    for name, date in tasks:
        activity(client, contact_id=person, description=name, follow_up_date=date)
    group = state(client)["dashboard"]["tasks"]
    assert [e["description"] for e in group["later"]] == ["Later A", "Later B"]
    assert [e["description"] for e in group["overdue"]] == ["Overdue"]
    assert [e["description"] for e in group["today"]] == ["Today"]
    assert not sale["late"]
    clock("2026-12-01T00:00:00")
    after = state(client)
    group = after["dashboard"]["tasks"]
    assert after["deals"][0]["late"]
    assert [e["description"] for e in group["overdue"]] == ["Overdue", "Today"]
    assert [e["description"] for e in group["today"]] == ["Later A"]
    assert [e["description"] for e in group["later"]] == ["Later B"]
    task = group["today"][0]["id"]
    assert client.post(f"/api/activities/{task}/complete").status_code == 200
    after = state(client)
    assert not after["dashboard"]["tasks"]["today"]
    assert any(e["id"] == task and e["done"] for e in after["events"])
    assert not edit(client, "deals", sale["id"], stage="Lost")["late"]


def test_edit_and_remove_followup_update_feed_and_timeline(client, deal):
    sale = deal()["id"]
    first = activity(client, deal_id=sale)
    second = activity(client, deal_id=sale, type="Email", occurred_at="2026-12-05T21:00")
    edit(client, "activities", first["id"], follow_up_date="2026-12-07", occurred_at="2026-12-06T10:00")
    after = state(client)
    assert [e["id"] for e in after["events"] if e["kind"] == "activity"] == [first["id"], second["id"]]
    assert after["dashboard"]["tasks"]["today"][0]["id"] == first["id"]
    edit(client, "activities", first["id"], follow_up_date=None)
    assert not state(client)["dashboard"]["tasks"]["today"]
    assert confirmed_delete(client, "activities", second["id"]).status_code == 204
    after = state(client)
    assert [e["id"] for e in after["events"] if e["kind"] == "activity"] == [first["id"]]
    assert not any(after["dashboard"]["tasks"].values())


def test_open_and_stage_totals_round_after_summing(client, deal):
    deal(value_cents=1, probability=25)
    deal(value_cents=1, probability=25)
    deal("Qualified", value_cents=1, probability=50)
    deal("Won", value_cents=300)
    deal("Lost", value_cents=15000)
    data = state(client)["dashboard"]
    assert data["open"] == {"value_cents": 3, "weighted_cents": 1}
    totals = [(c["stage"], c["value_cents"], c["weighted_cents"]) for c in data["columns"]]
    assert totals == [
        ("New", 2, 1),
        ("Qualified", 1, 1),
        ("Proposal", 0, 0),
        ("Negotiation", 0, 0),
        ("Won", 300, 300),
        ("Lost", 15000, 0),
    ]


def test_actual_month_zero_months_and_funnel_membership(client, clock, deal):
    clock("2026-10-17T21:00")
    deal("Won", value_cents=8000)
    sale = deal("Proposal", value_cents=9000)["id"]
    edit(client, "deals", sale, stage="New")
    edit(client, "deals", sale, stage="Proposal", value_cents=1000000)
    clock("2026-12-01T00:00")
    closed = edit(client, "deals", sale, stage="Won")
    assert closed["expected_close_date"] == "2026-11-25" and closed["actual_close_date"] == "2026-12-01"
    report = state(client)["dashboard"]
    assert report["months"] == [
        {"month": "2026-10", "count": 1, "value_cents": 8000},
        {"month": "2026-11", "count": 0, "value_cents": 0},
        {"month": "2026-12", "count": 1, "value_cents": 1000000},
    ]
    assert [r["value_cents"] for r in report["funnel"]] == [1000000, 0, 1000000, 0, 1008000, 0]
    assert report["open"]["value_cents"] == 0
    clock("2027-01-01T10:00")
    deal("Negotiation", expected_close_date="2027-01-31")
    assert state(client)["dashboard"]["months"] == report["months"]
