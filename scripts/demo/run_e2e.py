#!/usr/bin/env python3
"""Executable end-to-end ProofSLA demo against live Fiber testnet nodes.

Scenarios:
  A — Funded → BREACHED → Paid
  B — Funded → HEALTHY → cancel → capacity restored
  C — Conflicting probes → UNKNOWN → settle rejected
  D — Replay settle / reconcile → no second payment

Distinguishes real network settlement from unit tests.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from nacl.signing import SigningKey

ROOT = Path(r"E:\proofcla")
API = os.environ.get("PROOFSLA_API", "http://127.0.0.1:8000")
DEMO = os.environ.get("PROOFSLA_DEMO", "http://127.0.0.1:8100/health")
EVIDENCE = ROOT / "evidence" / "testnet" / f"e2e-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}"
PROBE_DIR = ROOT / "secrets" / "probes"
PREIMAGE_DIR = ROOT / "secrets" / "preimages"


def save(dir_: Path, name: str, obj) -> None:
    dir_.mkdir(parents=True, exist_ok=True)
    (dir_ / f"{name}.json").write_text(json.dumps(obj, indent=2, default=str), encoding="utf-8")


def api(method: str, path: str, body=None):
    r = httpx.request(method, f"{API}{path}", json=body, timeout=120.0)
    if r.status_code >= 400:
        raise RuntimeError(f"{method} {path} -> {r.status_code} {r.text}")
    return r.json() if r.content else {}


def api_expect_error(method: str, path: str, body=None) -> dict:
    r = httpx.request(method, f"{API}{path}", json=body, timeout=120.0)
    return {"status_code": r.status_code, "body": r.text}


def ensure_services() -> None:
    PREIMAGE_DIR.mkdir(parents=True, exist_ok=True)
    PROBE_DIR.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:///{ROOT / 'apps' / 'api' / 'proofsla.db'}")
    os.environ.setdefault("VERIFIER_PREIMAGE_STORE", str(PREIMAGE_DIR))
    os.environ.setdefault("PROOFSLA_MAINNET_ENABLED", "false")

    def up(url: str) -> bool:
        try:
            httpx.get(url, timeout=2.0)
            return True
        except Exception:
            return False

    if not up(f"{API}/health"):
        subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "apps.api.app.main:app", "--host", "127.0.0.1", "--port", "8000"],
            cwd=str(ROOT),
            env={**os.environ},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(3)
    if not up("http://127.0.0.1:8100/health"):
        subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "services.demo-endpoint.main:app", "--host", "127.0.0.1", "--port", "8100"],
            cwd=str(ROOT),
            env={**os.environ},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(2)
    fiber = api("GET", "/fiber/status")
    save(EVIDENCE, "00-fiber-status", fiber)


def probe_keys() -> dict[str, str]:
    keys = {}
    for name in ("probe-a", "probe-b"):
        path = PROBE_DIR / f"{name}.ed25519"
        if path.exists():
            sk = SigningKey(path.read_bytes())
        else:
            sk = SigningKey.generate()
            path.write_bytes(bytes(sk))
        keys[name] = sk.verify_key.encode().hex()
    save(EVIDENCE, "00-probe-pubkeys", keys)
    return keys


def create_commitment(keys: dict[str, str], dir_: Path) -> dict:
    now = datetime.now(timezone.utc)
    body = {
        "vendor_id": "vendor-demo",
        "buyer_id": "buyer-demo",
        "covered_endpoint": DEMO,
        "covered_service": "proofsla-demo",
        "coverage_start": (now - timedelta(minutes=5)).isoformat(),
        "coverage_end": (now + timedelta(hours=2)).isoformat(),
        "decision_deadline": (now + timedelta(hours=3)).isoformat(),
        "rebate_amount_shannons": 100_000_000,
        "asset": "CKB",
        "network": "testnet",
        "policy_version": "availability-v1",
        "expected_probe_ids": ["probe-a", "probe-b"],
        "expected_probe_pubkeys": keys,
    }
    c = api("POST", "/commitments", body)
    save(dir_, "01-created", c)
    return c


def canonical(obs: dict) -> bytes:
    payload = {k: obs[k] for k in [
        "probe_id", "commitment_id", "endpoint_id", "observed_at",
        "response_status", "latency_ms", "observation_id",
    ]}
    return json.dumps(payload, separators=(",", ":"), sort_keys=True).encode()


def submit_obs(cid: str, modes: dict[str, str]) -> list[dict]:
    out = []
    for probe, mode in modes.items():
        sk = SigningKey((PROBE_DIR / f"{probe}.ed25519").read_bytes())
        for _ in range(2):
            try:
                r = httpx.get(DEMO, headers={"X-Demo-Mode": mode}, timeout=5.0)
                status = r.status_code
            except Exception:
                status = 599
            observed = datetime.now(timezone.utc).isoformat()
            obs = {
                "probe_id": probe,
                "commitment_id": cid,
                "endpoint_id": DEMO,
                "observed_at": observed,
                "response_status": status,
                "latency_ms": 1,
                "observation_id": str(uuid.uuid4()),
            }
            body = {
                **obs,
                "observed_at_raw": observed,
                "signature_hex": sk.sign(canonical(obs)).signature.hex(),
                "public_key_hex": sk.verify_key.encode().hex(),
            }
            resp = httpx.post(f"{API}/observations", json=body, timeout=10.0)
            out.append({"probe": probe, "status": status, "api": resp.status_code, "body": resp.text})
            time.sleep(0.15)
    return out


def scenario_a(keys: dict[str, str]) -> str:
    d = EVIDENCE / "A-breach-settle"
    print("=== A breach -> Paid ===")
    c = create_commitment(keys, d)
    funded = api("POST", f"/commitments/{c['id']}/fund")
    save(d, "02-funded", funded)
    active = api("POST", f"/commitments/{c['id']}/activate")
    save(d, "03-activated", active)
    save(d, "04-observations", submit_obs(c["id"], {"probe-a": "outage", "probe-b": "outage"}))
    verdict = api("POST", f"/commitments/{c['id']}/evaluate")
    save(d, "05-verdict", verdict)
    settle = api("POST", f"/commitments/{c['id']}/settle")
    save(d, "06-settle", settle)
    final = api("GET", f"/commitments/{c['id']}")
    save(d, "07-final", final)
    ok = (
        final["fiber_status"] == "PAID"
        and final["commercial_status"] == "SETTLED"
        and verdict["verdict"] == "BREACHED"
        and settle.get("second_payment_created") is False
    )
    return "PASS" if ok else "FAIL"


def scenario_b(keys: dict[str, str]) -> str:
    d = EVIDENCE / "B-healthy-cancel"
    print("=== B healthy -> cancel ===")
    save(d, "00-before", api("GET", "/fiber/status"))
    c = create_commitment(keys, d)
    funded = api("POST", f"/commitments/{c['id']}/fund")
    save(d, "02-funded", funded)
    api("POST", f"/commitments/{c['id']}/activate")
    save(d, "04-observations", submit_obs(c["id"], {"probe-a": "healthy", "probe-b": "healthy"}))
    verdict = api("POST", f"/commitments/{c['id']}/evaluate")
    save(d, "05-verdict", verdict)
    cancel = api("POST", f"/commitments/{c['id']}/cancel")
    save(d, "06-cancel", cancel)
    final = api("GET", f"/commitments/{c['id']}")
    save(d, "07-final", final)
    save(d, "08-after", api("GET", "/fiber/status"))
    ok = (
        final["fiber_status"] == "CANCELLED"
        and verdict["verdict"] == "HEALTHY"
        and cancel.get("capacity_restored") is True
    )
    return "PASS" if ok else "FAIL"


def scenario_c(keys: dict[str, str]) -> str:
    d = EVIDENCE / "C-conflict-no-pay"
    print("=== C conflict -> no pay ===")
    c = create_commitment(keys, d)
    funded = api("POST", f"/commitments/{c['id']}/fund")
    save(d, "02-funded", funded)
    api("POST", f"/commitments/{c['id']}/activate")
    save(d, "04-observations", submit_obs(c["id"], {"probe-a": "outage", "probe-b": "healthy"}))
    verdict = api("POST", f"/commitments/{c['id']}/evaluate")
    save(d, "05-verdict", verdict)
    rejected = api_expect_error("POST", f"/commitments/{c['id']}/settle")
    save(d, "06-settle-rejected", rejected)
    final = api("GET", f"/commitments/{c['id']}")
    save(d, "07-final", final)
    ok = (
        verdict["verdict"] == "UNKNOWN"
        and rejected["status_code"] >= 400
        and final["fiber_status"] == "RECEIVED"
        and final["commercial_status"] != "SETTLED"
    )
    return "PASS" if ok else "FAIL"


def scenario_d(keys: dict[str, str]) -> str:
    d = EVIDENCE / "D-replay-reconcile"
    print("=== D replay / reconcile ===")
    c = create_commitment(keys, d)
    funded = api("POST", f"/commitments/{c['id']}/fund")
    save(d, "02-funded", funded)
    api("POST", f"/commitments/{c['id']}/activate")
    save(d, "04-observations", submit_obs(c["id"], {"probe-a": "outage", "probe-b": "outage"}))
    verdict = api("POST", f"/commitments/{c['id']}/evaluate")
    save(d, "05-verdict", verdict)
    settle1 = api("POST", f"/commitments/{c['id']}/settle")
    save(d, "06-settle-first", settle1)
    settle2 = api("POST", f"/commitments/{c['id']}/settle")
    save(d, "07-settle-replay", settle2)
    recon = api("POST", f"/commitments/{c['id']}/reconcile")
    save(d, "08-reconcile", recon)
    final = api("GET", f"/commitments/{c['id']}")
    save(d, "09-final", final)
    ok = (
        final["fiber_status"] == "PAID"
        and settle2.get("second_payment_created") is False
        and recon.get("second_payment_created") is False
        and settle2.get("status") in {"already_paid", "reconciled_paid", "reconcile_concurrent", "paid"}
    )
    return "PASS" if ok else "FAIL"


def main() -> int:
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    ensure_services()
    keys = probe_keys()
    results = {}
    runners = {
        "A": scenario_a,
        "B": scenario_b,
        "C": scenario_c,
        "D": scenario_d,
    }
    order = ["A", "B", "C", "D"] if which == "all" else [which.upper()]
    for name in order:
        try:
            results[name] = runners[name](keys)
        except Exception as exc:
            results[name] = f"FAIL:{exc}"
            print(results[name])
    summary = {
        "results": results,
        "evidence": str(EVIDENCE),
        "network": "public-ckb-testnet",
        "runtime": "fiber-v0.10.1",
        "note": "Real Fiber settlement; unit tests are separate under tests/unit",
    }
    save(EVIDENCE, "SUMMARY", summary)
    print(json.dumps(summary, indent=2))
    return 0 if all(v == "PASS" for v in results.values()) else 1


if __name__ == "__main__":
    raise SystemExit(main())
