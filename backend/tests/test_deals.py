import pytest
from sqlalchemy import event

from backend.db import stage_history
from backend.main import app
from backend.tests.conftest import edit, state


@pytest.mark.parametrize(
    ("stage", "probability"),
    [
        ("New", 10),
        ("Qualified", 25),
        ("Proposal", 50),
        ("Negotiation", 75),
        ("Won", 100),
        ("Lost", 0),
    ],
)
def test_stage_defaults_and_initial_event(client, deal, stage, probability):
    sale = deal(stage)
    assert sale["probability"] == probability
    assert sale["expected_close_date"] == "2026-11-25"
    closed = stage in ("Won", "Lost")
    assert sale["actual_close_date"] == ("2026-12-07" if closed else None)
    assert sale["late"] is (not closed)
    assert [e["description"] for e in state(client)["events"]] == [f"Started in {stage}"]


def ids(snapshot, stage):
    return [
        row["id"]
        for row in sorted(snapshot["deals"], key=lambda row: row["position"])
        if row["stage"] == stage
    ]


def test_open_override_and_exact_order_for_board_and_form(client, deal):
    first, moving, last = (deal(probability=40)["id"] for _ in range(3))
    a, b = (deal("Proposal")["id"] for _ in range(2))
    assert edit(client, "deals", moving, name="Renamed")["probability"] == 40
    assert edit(client, "deals", moving, stage="New", position=0)["probability"] == 40
    assert ids(state(client), "New") == [moving, first, last]
    assert edit(client, "deals", moving, stage="Proposal", position=1, probability=40)["probability"] == 50
    snapshot = state(client)
    assert ids(snapshot, "Proposal") == [a, moving, b]
    assert ids(snapshot, "New") == [first, last]
    edit(client, "deals", first, stage="Proposal")
    assert ids(state(client), "Proposal") == [a, moving, b, first]
    edit(client, "deals", moving, position=3)
    assert ids(state(client), "Proposal") == [a, b, first, moving]
    assert [e["description"] for e in state(client)["events"] if e["deal_id"] == moving] == [
        "Moved from New to Proposal",
        "Started in New",
    ]


def test_lost_reopens_closes_again_and_won_stays_final(client, clock, deal):
    old = deal("Lost", probability=94)
    assert old["probability"] == 0
    sale = old["id"]
    clock("2027-01-03T10:00")
    assert edit(client, "deals", sale, name="Returning client")["actual_close_date"] == "2026-12-07"
    reopened = edit(client, "deals", sale, stage="Qualified")
    assert reopened["actual_close_date"] is None and reopened["probability"] == 25
    assert reopened["expected_close_date"] == "2026-11-25"
    won = deal("Won")["id"]
    closed = edit(client, "deals", sale, stage="Won", probability=2)
    assert closed["probability"] == 100 and closed["actual_close_date"] == "2027-01-03"
    clock("2027-01-04T09:00")
    assert edit(client, "deals", sale, probability=24, position=0)["actual_close_date"] == "2027-01-03"
    assert ids(state(client), "Won") == [sale, won]
    for stage in ("Lost", "New", "Proposal"):
        assert client.patch(f"/api/deals/{sale}", json={"stage": stage}).status_code == 409
    assert ids(state(client), "Won") == [sale, won]
    assert len([e for e in state(client)["events"] if e["deal_id"] == sale]) == 3


def test_failed_history_write_rolls_back_full_move(client, deal):
    moving = deal(probability=17)["id"]
    deal()
    deal("Won")
    before = state(client)

    def fail_on_history(conn, clause, multiparams, params, execution_options):
        if getattr(clause, "is_insert", False) and clause.table is stage_history:
            raise RuntimeError("simulated history failure")

    engine = app.state.engine
    event.listen(engine, "before_execute", fail_on_history)
    try:
        with pytest.raises(RuntimeError, match="simulated history failure"):
            client.patch(f"/api/deals/{moving}", json={"stage": "Won", "position": 0})
    finally:
        event.remove(engine, "before_execute", fail_on_history)
    assert state(client) == before


def test_concurrent_moves_keep_both_cards_and_histories(client, deal):
    from concurrent.futures import ThreadPoolExecutor

    first, second = [deal()["id"] for _ in range(2)]
    anchor = deal("Proposal")["id"]

    def move(deal_id):
        response = client.patch(f"/api/deals/{deal_id}", json={"stage": "Proposal", "position": 0})
        assert response.status_code == 200, response.text

    with ThreadPoolExecutor(max_workers=2) as executor:
        list(executor.map(move, [first, second]))
    snapshot = state(client)
    ordered = ids(snapshot, "Proposal")
    assert ordered[-1] == anchor and set(ordered[:-1]) == {first, second}
    assert sorted(row["position"] for row in snapshot["deals"]) == [0, 1, 2]
    assert sum(e["description"] == "Moved from New to Proposal" for e in snapshot["events"]) == 2
