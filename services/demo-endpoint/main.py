"""Controlled demo endpoint for ProofSLA evidence scenarios.

Modes (query ?mode= or header X-Demo-Mode / env DEMO_MODE):
  healthy | outage | delayed | missing
"""

from __future__ import annotations

import asyncio
import os

from fastapi import FastAPI, Header, Query, Response

app = FastAPI(title="ProofSLA Demo Endpoint", version="0.1.0")
_FORCE_MODE = os.environ.get("DEMO_MODE", "healthy")


def resolve_mode(mode: str | None, header: str | None) -> str:
    return (mode or header or _FORCE_MODE).lower()


@app.get("/health")
async def health(
    response: Response,
    mode: str | None = Query(default=None),
    x_demo_mode: str | None = Header(default=None),
):
    m = resolve_mode(mode, x_demo_mode)
    if m == "missing":
        # Simulate total failure to respond by hanging briefly then connection-ish error code
        await asyncio.sleep(0.05)
        return Response(status_code=503, content="missing")
    if m == "delayed":
        await asyncio.sleep(2.5)
        return {"status": "ok", "mode": m}
    if m == "outage":
        response.status_code = 503
        return {"status": "outage", "mode": m}
    return {"status": "ok", "mode": "healthy"}


@app.post("/admin/mode/{mode}")
async def set_mode(mode: str):
    global _FORCE_MODE
    _FORCE_MODE = mode
    return {"mode": _FORCE_MODE}
