import os
import stat
import subprocess
from datetime import datetime
from pathlib import Path

import pytest
from sqlalchemy import delete, select, update

from backend import db
from backend.db import (
    activities,
    contacts,
    deals,
    initialize,
    insert_record,
    make_engine,
    organizations,
    record_sequences,
    stage_history,
)
from backend.seed import reset_examples


def test_restart_keeps_saved_edits_and_an_emptied_table(tmp_path):
    path = tmp_path / "storage" / "restart.db"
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
        assert conn.scalar(select(organizations.c.name).where(organizations.c.id == 1)) is None
        sample = conn.execute(select(organizations).where(organizations.c.name == "Meridian Studio")).one()
        assert conn.scalar(select(contacts.c.organization_id).where(contacts.c.name == "Maya Chen")) == sample.id
        assert conn.scalar(select(deals.c.organization_id).where(deals.c.name == "Studio onboarding")) == sample.id
        assert {"2026-12-30", "2027-01-01", "2027-01-04"} <= set(
            conn.scalars(select(activities.c.follow_up_date))
        )
    restarted.dispose()


def test_new_database_examples_cover_all_workflows(tmp_path):
    now = datetime(2026, 12, 7, 9)
    engine = make_engine(tmp_path / "storage" / "examples.db")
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


def test_older_database_keeps_ids_and_allocates_above_existing_records(tmp_path):
    path = tmp_path / "storage" / "legacy.db"
    now = datetime(2026, 12, 7, 9)
    engine = make_engine(path)
    initialize(engine, now)
    with engine.begin() as conn:
        record_sequences.drop(conn)
        conn.execute(contacts.insert().values(id=700, name="Saved customer"))
    engine.dispose()

    engine = make_engine(path)
    initialize(engine, now)
    with engine.begin() as conn:
        assert conn.scalar(select(contacts.c.name).where(contacts.c.id == 700)) == "Saved customer"
        conn.execute(contacts.delete().where(contacts.c.id == 700))
        assert insert_record(conn, contacts, name="Another customer") == 701
    engine.dispose()


@pytest.mark.skipif(os.name == "nt", reason="POSIX permission modes")
def test_database_storage_is_private_on_creation_and_upgrade(tmp_path, monkeypatch):
    path = tmp_path / "data" / "accountable.db"
    monkeypatch.setattr(db, "DEFAULT_DATABASE", path)
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    make_engine().dispose()
    assert stat.S_IMODE(path.parent.stat().st_mode) == 0o700
    assert stat.S_IMODE(path.stat().st_mode) == 0o600
    sidecars = [Path(str(path) + suffix) for suffix in ("-journal", "-wal", "-shm")]
    path.parent.chmod(0o755)
    for file in (path, *sidecars):
        file.touch()
        file.chmod(0o644)
    make_engine().dispose()
    assert stat.S_IMODE(path.parent.stat().st_mode) == 0o700
    assert all(stat.S_IMODE(file.stat().st_mode) == 0o600 for file in (path, *sidecars))

    custom = tmp_path / "custom.db"
    tmp_path.chmod(0o755)
    make_engine(custom).dispose()
    assert stat.S_IMODE(tmp_path.stat().st_mode) == 0o755
    assert stat.S_IMODE(custom.stat().st_mode) == 0o600


@pytest.mark.skipif(os.name != "nt", reason="Windows filesystem ACLs")
def test_windows_database_and_transaction_files_have_private_acls(tmp_path, monkeypatch):
    path = tmp_path / "data" / "accountable.db"
    monkeypatch.setattr(db, "DEFAULT_DATABASE", path)
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    path.parent.mkdir()  # Existing workspace with permissions inherited from its parent.
    path.touch()
    journal = Path(str(path) + "-journal")
    journal.touch()
    make_engine().dispose()
    # New transaction files inherit access from the app-managed directory.
    Path(str(path) + "-wal").touch()
    script = """
$ErrorActionPreference = 'Stop'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$db = $env:ACCOUNTABLE_TEST_PATH
foreach ($path in @((Split-Path $db), $db, ($db + '-journal'), ($db + '-wal'))) {
    $acl = Get-Acl -LiteralPath $path
    $rules = @($acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier]))
    if ($rules.Count -ne 1 -or $rules[0].IdentityReference.Value -ne $user) {
        throw "Unexpected permissions on $path"
    }
}
"""
    powershell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    subprocess.run([str(powershell), "-NoProfile", "-NonInteractive", "-Command", script],
                   env=os.environ | {"ACCOUNTABLE_TEST_PATH": str(path)}, check=True)
