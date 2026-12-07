from datetime import date

from sqlalchemy import select

from backend.activities import events
from backend.db import PROBABILITIES, contacts, deals, organizations, stage_history
from backend.deals import pipeline, with_late


def won_months(rows):
    wins = {}
    for row in rows:
        if row["stage"] == "Won":
            month = row["actual_close_date"][:7]
            point = wins.setdefault(month, {"value_cents": 0, "count": 0})
            point["value_cents"] += row["value_cents"]
            point["count"] += 1
    if not wins:
        return []
    month = min(wins)
    last = max(wins)
    result = []
    while month <= last:
        result.append(dict(month=month, **wins.get(month, {"value_cents": 0, "count": 0})))
        if month == last:
            break
        year, number = map(int, month.split("-"))
        month = date(year + number // 12, number % 12 + 1, 1).isoformat()[:7]
    return result


def report(conn, rows, timeline, today):
    reached = dict.fromkeys(PROBABILITIES, 0)
    values = {row["id"]: row["value_cents"] for row in rows}
    for deal_id, stage in conn.execute(select(stage_history.c.deal_id, stage_history.c.stage).distinct()):
        reached[stage] += values[deal_id]
    tasks = {"overdue": [], "today": [], "later": []}
    for entry in sorted(
        (e for e in timeline if e["follow_up_date"] and not e["done"]),
        key=lambda e: (e["follow_up_date"], e["occurred_at"], e["id"]),
    ):
        due = entry["follow_up_date"]
        group = "overdue" if due < today else "today" if due == today else "later"
        tasks[group].append(entry)
    return {
        **pipeline(rows),
        "tasks": tasks,
        "months": won_months(rows),
        "funnel": [{"stage": stage, "value_cents": value} for stage, value in reached.items()],
    }


def snapshot(conn, now):
    today = now.date().isoformat()
    timeline = events(conn)
    rows = [
        with_late(row, today)
        for row in conn.execute(select(deals).order_by(deals.c.position, deals.c.id)).mappings()
    ]
    return {
        "today": today,
        "deals": rows,
        "events": timeline,
        "contacts": [dict(row) for row in conn.execute(select(contacts).order_by(contacts.c.id)).mappings()],
        "organizations": [
            dict(row) for row in conn.execute(select(organizations).order_by(organizations.c.id)).mappings()
        ],
        "dashboard": report(conn, rows, timeline, today),
    }
