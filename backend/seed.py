"""Replace the saved workspace with examples relative to the current local day."""

from collections import Counter
from datetime import datetime, time, timedelta

from sqlalchemy import delete

from backend.db import (
    PROBABILITIES,
    activities,
    contacts,
    deals,
    initialize,
    local_now,
    make_engine,
    organizations,
    stage_history,
    write_transaction,
)


def insert_examples(conn, now):
    today = now.date()
    company_rows = [
        ("Meridian Studio", "meridian.example", "Architecture", "Independent workplace design studio."),
        ("Northline Supply", "northline.example", "Distribution", "Regional distribution and logistics."),
        ("Cedar Health", "cedar.example", "Healthcare", "Community clinics across three counties."),
        ("Harbor & Finch", "harborfinch.example", "Retail", "Homewares brand with a growing store network."),
        ("Fieldwork Labs", "fieldwork.example", "Technology", "Product research and development team."),
        ("Atlas Works", "atlas.example", "Manufacturing", "Precision tooling and fabrication."),
    ]
    for name, domain, industry, notes in company_rows:
        conn.execute(
            organizations.insert().values(
                name=name, website=f"https://{domain}", industry=industry, notes=notes
            )
        )

    people = [
        ("Maya Chen", 1, "Customer", "Studio director"),
        ("Jon Bell", 2, "Qualified", "Head of operations"),
        ("Avery Stone", 3, "Qualified", "Practice manager"),
        ("Elena Ruiz", 4, "Customer", "Buying director"),
        ("Sam Okafor", 5, "Lead", "Research lead"),
        ("Nora Patel", 6, "Qualified", "Commercial lead"),
        ("Theo Grant", None, "Lead", ""),
    ]
    for i, (name, org, status, job) in enumerate(people, 1):
        email = f"{name.split()[0].lower()}@{company_rows[org - 1][1]}" if org else ""
        conn.execute(
            contacts.insert().values(
                name=name,
                organization_id=org,
                status=status,
                job_title=job,
                phone=f"415-555-01{i:02}",
                email=email,
            )
        )

    # Name, company, optional contact, USD, due-day offset, stages actually reached, close-day offset.
    examples = [
        ("Research workspace", 5, 5, 18000, 50, ["New"], None),
        ("Factory service agreement", 6, None, 22000, 38, ["New"], None),
        ("Regional distribution", 2, 2, 36000, -3, ["New", "Qualified"], None),
        ("Clinic expansion", 3, 3, 24000, 21, ["Qualified"], None),
        ("Retail rollout", 4, 4, 38000, 8, ["New", "Qualified", "Proposal"], None),
        ("Studio onboarding", 1, 1, 12000, -2, ["Qualified", "Proposal"], None),
        ("Annual supply contract", 6, 6, 50000, 12, ["Qualified", "Proposal", "Negotiation"], None),
        ("Workspace assessment", 1, 1, 32000, -15, ["New", "Proposal", "Won"], -11),
        ("Flagship store design", 4, 4, 48000, -68, ["Qualified", "Negotiation", "Won"], -66),
        ("Fleet pilot", 2, 2, 15000, -96, ["New", "Qualified", "Lost"], -94),
        ("Equipment refresh", 3, None, 9000, -26, ["Proposal", "Lost"], -25),
        ("Process design study", 5, 5, 18500, -146, ["Qualified", "Proposal", "Won"], -144),
        ("Parts inventory review", 6, 6, 26000, -109, ["New", "Negotiation", "Won"], -108),
        ("Depot feasibility study", 2, 2, 12000, -66, ["Proposal", "Won"], -66),
    ]
    positions = Counter()
    for name, org, person, dollars, due, history, closed in examples:
        stage = history[-1]
        close = today + timedelta(days=closed) if closed is not None else None
        deal_id = conn.execute(
            deals.insert().values(
                name=name,
                organization_id=org,
                main_contact_id=person,
                value_cents=dollars * 100,
                probability=PROBABILITIES[stage],
                stage=stage,
                position=positions[stage],
                expected_close_date=(today + timedelta(days=due)).isoformat(),
                actual_close_date=close.isoformat() if close else None,
            )
        ).inserted_primary_key[0]
        positions[stage] += 1
        for i, reached in enumerate(history):
            day = (close or today - timedelta(days=1)) - timedelta(days=(len(history) - i - 1) * 7)
            conn.execute(
                stage_history.insert().values(
                    deal_id=deal_id,
                    from_stage=history[i - 1] if i else None,
                    stage=reached,
                    occurred_at=datetime.combine(day, time(10, 15)).isoformat(),
                )
            )
    examples = [
        ("Call", 2, None, "Confirm delivery windows with Jon", -2, -4),
        ("Email", None, 5, "Send the revised rollout proposal", 0, -1),
        ("Note", None, 2, "Confirm the service scope with purchasing", 3, -2),
        ("Call", 3, None, "Check the new clinic opening date", 6, -1),
        ("Note", 1, None, "Maya approved the workspace brief", None, -3),
        ("Email", None, 7, "Procurement sent their contract comments", None, -1),
    ]
    for i, (kind, person, deal, description, due, occurred) in enumerate(examples):
        conn.execute(
            activities.insert().values(
                type=kind,
                contact_id=person,
                deal_id=deal,
                description=description,
                occurred_at=datetime.combine(today + timedelta(days=occurred), time(10 + i)).isoformat(),
                follow_up_date=(today + timedelta(days=due)).isoformat() if due is not None else None,
            )
        )


def reset_examples(engine, now):
    with write_transaction(engine) as conn:
        for table in (activities, stage_history, deals, contacts, organizations):
            conn.execute(delete(table))
        insert_examples(conn, now)


if __name__ == "__main__":
    engine = make_engine()
    now = local_now()
    initialize(engine, now)
    reset_examples(engine, now)
    print(f"Reset sample data in {engine.url.database}")
    engine.dispose()
