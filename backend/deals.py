from fastapi import HTTPException
from sqlalchemy import select

from backend.db import (
    OPEN_STAGES,
    PROBABILITIES,
    contacts,
    deals,
    organizations,
    stage_history,
)
from backend.models import Deal, validated
from backend.records import check_link, record, save


def ordered_ids(conn, stage, skip):
    query = select(deals.c.id).where(deals.c.stage == stage)
    if skip is not None:
        query = query.where(deals.c.id != skip)
    return list(conn.scalars(query.order_by(deals.c.position, deals.c.id)))


def set_order(conn, ids):
    for position, deal_id in enumerate(ids):
        conn.execute(
            deals.update()
            .where(deals.c.id == deal_id, deals.c.position != position)
            .values(position=position)
        )


def with_late(deal, today):
    return dict(deal, late=deal["stage"] in OPEN_STAGES and deal["expected_close_date"] < today)


def save_deal(conn, changes, now, record_id=None):
    old = record(conn, deals, record_id) if record_id is not None else None
    values = validated(Deal, changes, old)
    check_link(conn, organizations, values["organization_id"])
    check_link(conn, contacts, values["main_contact_id"])
    stage = values["stage"]
    previous = old["stage"] if old else None
    changed_stage = previous != stage
    if previous == "Won" and changed_stage:
        raise HTTPException(409, "Won deals stay in Won. Create a new deal for renewed negotiations.")

    closed = stage not in OPEN_STAGES
    if closed or (old and changed_stage) or values["probability"] is None:
        values["probability"] = PROBABILITIES[stage]
    today = now.date().isoformat()
    values["actual_close_date"] = today if closed else None
    if old and not changed_stage:
        values["actual_close_date"] = old["actual_close_date"]

    # Exclude the moving card before interpreting its destination index.
    destination = None
    if changed_stage or "position" in changes:
        destination = ordered_ids(conn, stage, record_id)
        index = changes.get("position")
        if index is None or old is None:
            index = len(destination)
        if index > len(destination):
            raise HTTPException(409, "The destination order changed. Refresh the pipeline and try again.")
        values["position"] = index

    deal_id = save(conn, deals, values, record_id)
    if destination is not None:
        destination.insert(values["position"], deal_id)
        set_order(conn, destination)
    if changed_stage:
        if previous is not None:
            set_order(conn, ordered_ids(conn, previous, None))
        conn.execute(
            stage_history.insert().values(
                deal_id=deal_id,
                stage=stage,
                from_stage=previous,
                occurred_at=now.isoformat(),
            )
        )
    return with_late(record(conn, deals, deal_id), today)


def totals(rows):
    return {
        "value_cents": sum(row["value_cents"] for row in rows),
        "weighted_cents": (sum(row["value_cents"] * row["probability"] for row in rows) + 50) // 100,
    }


def pipeline(rows):
    return {
        "open": totals([row for row in rows if row["stage"] in OPEN_STAGES]),
        "columns": [
            dict(stage=stage, **totals([row for row in rows if row["stage"] == stage]))
            for stage in PROBABILITIES
        ],
    }
