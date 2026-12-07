from fastapi import HTTPException
from sqlalchemy import func, select

from backend.db import activities, contacts, deals, organizations, stage_history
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
        return conn.execute(table.insert().values(**values)).inserted_primary_key[0]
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
    impact = {"blocked": False, "contacts": [], "deals": [], "timeline_count": 0, "follow_up_count": 0}
    if kind == "organizations":
        impact["contacts"] = linked(conn, contacts, contacts.c.organization_id, record_id)
        impact["deals"] = linked(conn, deals, deals.c.organization_id, record_id)
        impact["blocked"] = bool(impact["contacts"] or impact["deals"])
    elif kind == "activities":
        impact["timeline_count"] = 1
        impact["follow_up_count"] = int(bool(row["follow_up_date"]) and not row["done"])
    else:
        if kind == "contacts":
            impact["deals"] = linked(conn, deals, deals.c.main_contact_id, record_id)
            owner = activities.c.contact_id
        else:
            owner = activities.c.deal_id
            impact["timeline_count"] = conn.scalar(
                select(func.count()).select_from(stage_history).where(stage_history.c.deal_id == record_id)
            )
        query = select(func.count()).select_from(activities).where(owner == record_id)
        impact["timeline_count"] += conn.scalar(query)
        impact["follow_up_count"] = conn.scalar(
            query.where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        )
    return impact


def delete_record(conn, kind, record_id, reviewed_impact=None):
    impact = deletion_impact(conn, kind, record_id)
    if impact["blocked"] or (reviewed_impact is not None and impact != reviewed_impact):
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
