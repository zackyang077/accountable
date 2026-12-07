import hashlib
import json

from fastapi import HTTPException
from sqlalchemy import select

from backend.db import activities, contacts, deals, insert_record, organizations, stage_history
from backend.models import Contact, Organization, validated

TABLES = {"contacts": contacts, "organizations": organizations, "deals": deals, "activities": activities}


def table_for(kind):
    if kind not in TABLES:
        raise HTTPException(404, "Unknown record type.")
    return TABLES[kind]


def record(conn, table, record_id):
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, f"This record no longer exists in {table.name}.")
    return dict(row)


def check_link(conn, table, record_id):
    if record_id is not None and conn.scalar(select(table.c.id).where(table.c.id == record_id)) is None:
        raise HTTPException(422, f"Select an existing record from {table.name}.")


def save(conn, table, values, record_id):
    if record_id is None:
        return insert_record(conn, table, **values)
    conn.execute(table.update().where(table.c.id == record_id).values(**values))
    return record_id


def save_record(conn, kind, changes, record_id=None):
    table = table_for(kind)
    old = record(conn, table, record_id) if record_id is not None else None
    model = Contact if kind == "contacts" else Organization
    values = validated(model, changes, old)
    if kind == "contacts":
        check_link(conn, organizations, values["organization_id"])
    return record(conn, table, save(conn, table, values, record_id))


def linked(conn, table, column, record_id):
    query = select(table.c.id, table.c.name).where(column == record_id).order_by(table.c.name, table.c.id)
    return [dict(row) for row in conn.execute(query).mappings()]


def deletion_impact(conn, kind, record_id):
    row = record(conn, table_for(kind), record_id)
    impact = {
        "record": {"id": record_id, "name": row["description"] if kind == "activities" else row["name"]},
        "blocked": False, "contacts": [], "deals": [], "organization": None, "main_contact": None,
        "timeline_count": 0, "follow_up_count": 0,
    }
    reviewed_records = [row]
    if kind == "organizations":
        impact["contacts"] = linked(conn, contacts, contacts.c.organization_id, record_id)
        impact["deals"] = linked(conn, deals, deals.c.organization_id, record_id)
        impact["blocked"] = bool(impact["contacts"] or impact["deals"])
    elif kind == "activities":
        impact["timeline_count"] = 1
        impact["follow_up_count"] = int(bool(row["follow_up_date"]) and not row["done"])
    else:
        for field, table in (("organization", organizations), ("main_contact", contacts)):
            related_id = row.get(field + "_id")
            if related_id is not None:
                impact[field] = {"id": related_id, "name": record(conn, table, related_id)["name"]}
        if kind == "contacts":
            impact["deals"] = linked(conn, deals, deals.c.main_contact_id, record_id)
            owner = activities.c.contact_id
        else:
            owner = activities.c.deal_id
            history = list(conn.scalars(
                select(stage_history.c.id).where(stage_history.c.deal_id == record_id).order_by(stage_history.c.id)
            ))
            impact["timeline_count"] = len(history)
            reviewed_records.extend(history)
        query = select(activities).where(owner == record_id).order_by(activities.c.id)
        entries = [dict(entry) for entry in conn.execute(query).mappings()]
        impact["timeline_count"] += len(entries)
        impact["follow_up_count"] = sum(1 for entry in entries if entry["follow_up_date"] and not entry["done"])
        reviewed_records.extend(entries)
    # Cover record edits and replacements within its timeline even if the
    # number of rows and outstanding follow-ups happens to stay the same.
    impact["revision"] = hashlib.sha256(json.dumps(reviewed_records, sort_keys=True).encode()).hexdigest()
    return impact


def delete_record(conn, kind, record_id, reviewed_impact=None):
    impact = deletion_impact(conn, kind, record_id)
    if impact["blocked"] or impact != reviewed_impact:
        raise HTTPException(409, impact)
    table = table_for(kind)
    if kind == "deals":
        old = record(conn, deals, record_id)
        conn.execute(
            deals.update()
            .where(deals.c.stage == old["stage"], deals.c.position > old["position"])
            .values(position=deals.c.position - 1)
        )
    conn.execute(table.delete().where(table.c.id == record_id))
