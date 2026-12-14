from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession

from .commitments import (
    activate_coverage,
    authorize_settlement,
    cancel_healthy,
    cleanup_unresolved_after_deadline,
    create_commitment,
    evaluate_commitment,
    fund_commitment,
    get_commitment,
    ingest_observation,
    list_commitments,
    list_observations,
    reconcile_commitment,
    refresh_fiber_status,
)
from .config import get_settings
from .db import SessionLocal, init_db
from .fiber_client import FiberError, assert_testnet_only, buyer_fiber, vendor_fiber
from .demo_helpers import RunProbesRequest, run_probes
from .models import CommitmentCreate, CommitmentOut, ObservationIn, ReconcileOut, VerdictOut


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="ProofSLA API",
    version="0.2.0",
    description="Enterprise commercial trust commitments settled via Fiber hold invoices (CKB testnet only).",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:3000", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def get_session():
    async with SessionLocal() as session:
        yield session


@app.get("/health")
async def health():
    s = get_settings()
    return {
        "ok": True,
        "network": s.proofsla_network,
        "mainnet_enabled": s.proofsla_mainnet_enabled,
        "fiber_chain": s.fiber_chain,
    }


@app.get("/fiber/status")
async def fiber_status():
    try:
        assert_testnet_only()
        v = await vendor_fiber().node_info()
        b = await buyer_fiber().node_info()
        vch = await vendor_fiber().list_channels()
        return {
            "vendor": {
                "version": v.get("version"),
                "pubkey": v.get("pubkey"),
                "channels": v.get("channel_count"),
                "local_balances": [
                    {
                        "channel_id": c.get("channel_id"),
                        "local_balance": c.get("local_balance"),
                        "offered_tlc_balance": c.get("offered_tlc_balance"),
                        "state": c.get("state"),
                    }
                    for c in vch
                ],
            },
            "buyer": {"version": b.get("version"), "pubkey": b.get("pubkey"), "channels": b.get("channel_count")},
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/commitments", response_model=CommitmentOut)
async def api_create(body: CommitmentCreate, session: AsyncSession = Depends(get_session)):
    try:
        return await create_commitment(session, body)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/commitments", response_model=list[CommitmentOut])
async def api_list(session: AsyncSession = Depends(get_session)):
    return await list_commitments(session)


@app.get("/commitments/{commitment_id}", response_model=CommitmentOut)
async def api_get(commitment_id: str, session: AsyncSession = Depends(get_session)):
    out = await get_commitment(session, commitment_id)
    if not out:
        raise HTTPException(status_code=404, detail="not found")
    return out


@app.post("/commitments/{commitment_id}/fund", response_model=CommitmentOut)
async def api_fund(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await fund_commitment(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/commitments/{commitment_id}/activate", response_model=CommitmentOut)
async def api_activate(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await activate_coverage(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/commitments/{commitment_id}/refresh", response_model=CommitmentOut)
async def api_refresh(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await refresh_fiber_status(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/commitments/{commitment_id}/reconcile", response_model=ReconcileOut)
async def api_reconcile(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await reconcile_commitment(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/observations")
async def api_obs(body: ObservationIn, session: AsyncSession = Depends(get_session)):
    try:
        return await ingest_observation(session, body)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/commitments/{commitment_id}/observations", response_model=list[ObservationIn])
async def api_list_observations(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await list_observations(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/commitments/{commitment_id}/evaluate", response_model=VerdictOut)
async def api_eval(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await evaluate_commitment(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/commitments/{commitment_id}/settle")
async def api_settle(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await authorize_settlement(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/commitments/{commitment_id}/cancel")
async def api_cancel(commitment_id: str, session: AsyncSession = Depends(get_session)):
    try:
        return await cancel_healthy(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/commitments/{commitment_id}/cleanup-expired-hold")
async def api_cleanup_expired_hold(commitment_id: str, session: AsyncSession = Depends(get_session)):
    """Cancel unresolved holds only after decision_deadline; report real capacity readback."""
    try:
        return await cleanup_unresolved_after_deadline(session, commitment_id)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/demo/run-probes")
async def api_run_probes(body: RunProbesRequest, session: AsyncSession = Depends(get_session)):
    try:
        return await run_probes(session, body.commitment_id, body.mode)
    except FiberError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
