from fastapi import HTTPException
from sqlalchemy import select

from backend.db import activities, contacts, deals, stage_history
from backend.models import Activity, validated
from backend.records import check_link, record, save


def save_activity(conn, changes, record_id=None):
    old = record(conn, activities, record_id) if record_id is not None else None
    values = validated(Activity, changes, old)
    if old and any(old[field] != values[field] for field in ("deal_id", "contact_id")):
        raise HTTPException(422, "The activity belongs to its original record.")
    check_link(conn, deals, values["deal_id"])
    check_link(conn, contacts, values["contact_id"])
    if old and values["follow_up_date"] != old["follow_up_date"]:
        values["done"] = False
    activity_id = save(conn, activities, values, record_id)
    return dict(record(conn, activities, activity_id), kind="activity")


def events(conn):
    result = [dict(row, kind="activity") for row in conn.execute(select(activities)).mappings()]
    for row in conn.execute(select(stage_history)).mappings():
        description = (
            f"Moved from {row.from_stage} to {row.stage}" if row.from_stage else f"Started in {row.stage}"
        )
        result.append(
            {
                "kind": "stage",
                "id": row.id,
                "type": "Stage",
                "description": description,
                "occurred_at": row.occurred_at,
                "deal_id": row.deal_id,
                "contact_id": None,
                "follow_up_date": None,
                "done": False,
            }
        )
    return sorted(result, key=lambda row: (row["occurred_at"], row["id"], row["kind"]), reverse=True)
