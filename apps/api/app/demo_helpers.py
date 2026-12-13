"""Server-side demo probe runner for browser Judge demo (Ed25519 signing)."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

import httpx
from nacl.signing import SigningKey
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from .commitments import get_commitment, ingest_observation
from .config import get_settings
from .fiber_client import FiberError
from .models import ObservationIn

ROOT = Path(__file__).resolve().parents[3]
PROBE_DIR = ROOT / "secrets" / "probes"


class RunProbesRequest(BaseModel):
    commitment_id: str
    mode: str = Field(description="outage | healthy | conflict")


def _probe_signing_key(name: str) -> SigningKey:
    PROBE_DIR.mkdir(parents=True, exist_ok=True)
    path = PROBE_DIR / f"{name}.ed25519"
    if path.exists():
        return SigningKey(path.read_bytes())
    sk = SigningKey.generate()
    path.write_bytes(bytes(sk))
    return sk


def _canonical_message(obs: dict) -> bytes:
    payload = {k: obs[k] for k in [
        "probe_id",
        "commitment_id",
        "endpoint_id",
        "observed_at",
        "response_status",
        "latency_ms",
        "observation_id",
    ]}
    return json.dumps(payload, separators=(",", ":"), sort_keys=True).encode()


def _probe_modes(mode: str) -> dict[str, str]:
    normalized = mode.lower().strip()
    if normalized == "healthy":
        return {"probe-a": "healthy", "probe-b": "healthy"}
    if normalized == "conflict":
        return {"probe-a": "outage", "probe-b": "healthy"}
    return {"probe-a": "outage", "probe-b": "outage"}


async def run_probes(session: AsyncSession, commitment_id: str, mode: str) -> dict:
    commitment = await get_commitment(session, commitment_id)
    if not commitment:
        raise FiberError("commitment not found")

    settings = get_settings()
    demo_base = settings.demo_endpoint_url.rstrip("/")
    probe_url = f"{demo_base}/health"
    endpoint_id = commitment.covered_endpoint or probe_url
    modes = _probe_modes(mode)
    observations: list[dict] = []

    async with httpx.AsyncClient(timeout=10.0) as client:
        for probe_id, probe_mode in modes.items():
            if probe_id not in commitment.expected_probe_ids:
                raise FiberError(f"commitment does not expect probe {probe_id}")
            sk = _probe_signing_key(probe_id)
            pubkey = sk.verify_key.encode().hex()
            for _ in range(2):
                try:
                    r = await client.get(probe_url, headers={"X-Demo-Mode": probe_mode})
                    status_code = r.status_code
                except Exception:
                    status_code = 599
                observed = datetime.now(timezone.utc)
                observed_raw = observed.isoformat()
                obs_core = {
                    "probe_id": probe_id,
                    "commitment_id": commitment_id,
                    "endpoint_id": endpoint_id,
                    "observed_at": observed_raw,
                    "response_status": status_code,
                    "latency_ms": 1,
                    "observation_id": str(uuid.uuid4()),
                }
                sig = sk.sign(_canonical_message(obs_core)).signature.hex()
                body = ObservationIn(
                    probe_id=probe_id,
                    commitment_id=commitment_id,
                    endpoint_id=endpoint_id,
                    observed_at=observed,
                    response_status=status_code,
                    latency_ms=1,
                    observation_id=obs_core["observation_id"],
                    signature_hex=sig,
                    public_key_hex=pubkey,
                    observed_at_raw=observed_raw,
                )
                result = await ingest_observation(session, body)
                observations.append(
                    {
                        "probe_id": probe_id,
                        "demo_mode": probe_mode,
                        "response_status": status_code,
                        "ingest": result,
                    }
                )

    return {"commitment_id": commitment_id, "mode": mode, "observations": observations}