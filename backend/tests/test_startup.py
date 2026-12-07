from datetime import datetime

from sqlalchemy import delete, select, update

from backend.db import (
    activities,
    contacts,
    deals,
    initialize,
    make_engine,
    organizations,
    stage_history,
)
from backend.seed import reset_examples


def test_restart_keeps_saved_edits_and_an_emptied_table(tmp_path):
    path = tmp_path / "restart.db"
    engine = make_engine(path)
    now = datetime(2026, 12, 7, 9)
    initialize(engine, now)
    with engine.begin() as conn:
        conn.execute(update(organizations).where(organizations.c.id == 1).values(name="My saved edit"))
        conn.execute(delete(activities))
    engine.dispose()

    restarted = make_engine(path)
    initialize(restarted, now)
    with restarted.connect() as conn:
        assert conn.scalar(select(organizations.c.name).where(organizations.c.id == 1)) == "My saved edit"
        assert conn.execute(select(activities)).first() is None

    reset_examples(restarted, datetime(2027, 1, 1, 9))
    with restarted.connect() as conn:
        assert conn.scalar(select(organizations.c.name).where(organizations.c.id == 1)) != "My saved edit"
        assert {"2026-12-30", "2027-01-01", "2027-01-04"} <= set(
            conn.scalars(select(activities.c.follow_up_date))
        )
    restarted.dispose()


def test_new_database_examples_cover_all_workflows(tmp_path):
    now = datetime(2026, 12, 7, 9)
    engine = make_engine(tmp_path / "examples.db")
    initialize(engine, now)
    with engine.connect() as conn:
        assert len(set(conn.scalars(select(organizations.c.industry)))) >= 3
        assert set(conn.scalars(select(contacts.c.status))) == {"Lead", "Qualified", "Customer"}
        rows = conn.execute(select(deals)).mappings().all()
        assert {r.stage for r in rows} == {"New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"}
        for stage in ("Won", "Lost"):
            months = {r.actual_close_date[:7] for r in rows if r.stage == stage}
            assert len(months) >= 2
        open_dates = [r.expected_close_date for r in rows if r.actual_close_date is None]
        assert min(open_dates) < now.date().isoformat() < max(open_dates)
        assert set(conn.scalars(select(stage_history.c.deal_id))) == {r.id for r in rows}
        assert set(conn.scalars(select(activities.c.type))) == {"Note", "Call", "Email"}
    engine.dispose()
