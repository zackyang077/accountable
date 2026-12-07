"""SQLite schema and transaction boundaries for Accountable."""

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

from sqlalchemy import (
    URL,
    Boolean,
    CheckConstraint,
    Column,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    create_engine,
    event,
    func,
    select,
    update,
)
from sqlalchemy.schema import CreateTable
from sqlalchemy.dialects.sqlite import insert

from backend.storage import prepare_database_file

PROBABILITIES = {"New": 10, "Qualified": 25, "Proposal": 50, "Negotiation": 75, "Won": 100, "Lost": 0}
OPEN_STAGES = tuple(PROBABILITIES)[:4]
metadata = MetaData()
settings = Table("settings", metadata, Column("id", Integer, primary_key=True))
record_sequences = Table(
    "record_sequences", metadata,
    Column("kind", String, primary_key=True),
    Column("last_id", Integer, nullable=False),
)
DEFAULT_DATABASE = Path(__file__).resolve().parents[1] / "data" / "accountable.db"


def field(name):
    return Column(name, String, nullable=False, default="")


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    field("name"),
    field("website"),
    field("industry"),
    field("notes"),
)
contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    field("name"),
    Column("organization_id", ForeignKey("organizations.id")),
    field("job_title"),
    field("email"),
    field("phone"),
    Column("status", String, nullable=False, default="Lead"),
)
deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    field("name"),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("main_contact_id", ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", String, nullable=False),
    Column("actual_close_date", String),
    Column("position", Integer, nullable=False),
)
activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE")),
    Column("type", String, nullable=False),
    field("description"),
    Column("occurred_at", String, nullable=False),
    Column("follow_up_date", String),
    Column("done", Boolean, nullable=False, default=False),
)
activities.append_constraint(
    CheckConstraint(activities.c.contact_id.is_(None) != activities.c.deal_id.is_(None))
)
stage_history = Table(
    "stage_history",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), nullable=False),
    Column("from_stage", String),
    Column("stage", String, nullable=False),
    Column("occurred_at", String, nullable=False),
)


def local_now():
    override = os.environ.get("ACCOUNTABLE_CLOCK_FILE")
    if override:
        return datetime.fromisoformat(Path(override).read_text().strip())
    return datetime.now()


def make_engine(path=None):
    if path is None:
        path = os.environ.get("ACCOUNTABLE_DB", DEFAULT_DATABASE)
    path = Path(path)
    prepare_database_file(path, managed_directory=path.parent.absolute() == DEFAULT_DATABASE.parent)
    engine = create_engine(
        URL.create("sqlite", database=str(path)), connect_args={"autocommit": False, "timeout": 15}
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)

    return engine


def initialize(engine, now):
    from backend.seed import insert_examples

    # DDL, the first-run marker, and examples share one transaction. An empty
    # table is valid user data, and a failed first launch can be retried.
    with engine.begin() as conn:
        for table in metadata.sorted_tables:
            conn.execute(CreateTable(table, if_not_exists=True))
        # Introduce durable high-water marks in existing workspaces without
        # rebuilding tables or changing any saved IDs and foreign keys.
        for table in (organizations, contacts, deals, activities):
            conn.execute(
                insert(record_sequences).values(
                    kind=table.name,
                    last_id=select(func.coalesce(func.max(table.c.id), 0)).scalar_subquery(),
                ).on_conflict_do_nothing(index_elements=["kind"])
            )
        if conn.scalar(select(settings.c.id)) is None:
            conn.execute(settings.insert().values(id=1))
            insert_examples(conn, now)


def insert_record(conn, table, **values):
    # Keep old URLs and open forms from ever targeting a replacement record,
    # including after deletion of the final row or an explicit sample reset.
    record_id = conn.execute(
        record_sequences.update()
        .where(record_sequences.c.kind == table.name)
        .values(last_id=record_sequences.c.last_id + 1)
        .returning(record_sequences.c.last_id)
    ).scalar_one()
    conn.execute(table.insert().values(id=record_id, **values))
    return record_id


@contextmanager
def write_transaction(engine):
    with engine.begin() as conn:
        # Take SQLite's write lock before reading blockers or column positions.
        conn.execute(update(settings).where(settings.c.id == 1).values(id=1))
        yield conn
