from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend.activities import save_activity
from backend.dashboard import snapshot
from backend.db import activities, initialize, local_now, make_engine, write_transaction
from backend.deals import save_deal
from backend.records import (
    delete_record,
    deletion_impact,
    record,
    save_record,
    table_for,
)


@asynccontextmanager
async def lifespan(app):
    app.state.engine = make_engine()
    initialize(app.state.engine, local_now())
    try:
        yield
    finally:
        app.state.engine.dispose()


async def require_local_write(request: Request):
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    # Browser writes carry origin or fetch metadata. Local CLI clients may omit both.
    origin = request.headers.get("origin")
    foreign_origin = origin is not None and origin != str(request.base_url).rstrip("/")
    if foreign_origin or request.headers.get("sec-fetch-site") in {"same-site", "cross-site"}:
        raise HTTPException(403, "Open Accountable in its own tab to make changes.")


app = FastAPI(title="Accountable", lifespan=lifespan, dependencies=[Depends(require_local_write)])
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "[::1]"], www_redirect=False)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/state")
def state(request: Request):
    with request.app.state.engine.connect() as conn:
        return snapshot(conn, local_now())


def mutate(request, kind, changes, record_id=None):
    table_for(kind)
    with write_transaction(request.app.state.engine) as conn:
        if kind == "deals":
            return save_deal(conn, changes, local_now(), record_id)
        if kind == "activities":
            return save_activity(conn, changes, record_id)
        return save_record(conn, kind, changes, record_id)


@app.post("/api/{kind}", status_code=201)
def create(kind: str, changes: dict, request: Request):
    return mutate(request, kind, changes)


@app.patch("/api/{kind}/{record_id}")
def edit(kind: str, record_id: int, changes: dict, request: Request):
    return mutate(request, kind, changes, record_id)


@app.get("/api/{kind}/{record_id}/deletion")
def preview(kind: str, record_id: int, request: Request):
    with request.app.state.engine.connect() as conn:
        return deletion_impact(conn, kind, record_id)


@app.delete("/api/{kind}/{record_id}", status_code=204)
def remove(kind: str, record_id: int, request: Request, reviewed_impact: dict | None = None):
    with write_transaction(request.app.state.engine) as conn:
        delete_record(conn, kind, record_id, reviewed_impact)
    return Response(status_code=204)


@app.post("/api/activities/{record_id}/complete")
def complete(record_id: int, request: Request):
    with write_transaction(request.app.state.engine) as conn:
        row = record(conn, activities, record_id)
        if not row["follow_up_date"]:
            raise HTTPException(422, "This activity has no follow-up date.")
        return save_activity(conn, {"done": True}, record_id)
