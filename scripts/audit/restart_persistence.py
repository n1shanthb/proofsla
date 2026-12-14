"""Verify commitment + payment identity persist across API process restarts."""
from __future__ import annotations

import json
import subprocess
import time
from pathlib import Path
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:8000"
OUT = Path("evidence/audit-20261214/restart-persistence.json")
API_DIR = Path("apps/api")


def get(path: str):
    with urlopen(f"{BASE}{path}", timeout=30) as r:
        return json.loads(r.read().decode())


def post(path: str, body: dict | None = None):
    req = Request(
        f"{BASE}{path}",
        data=json.dumps(body or {}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


def wait_health(timeout: float = 30.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            h = get("/health")
            if h.get("ok"):
                return True
        except Exception:
            time.sleep(0.5)
    return False


def main() -> None:
    items = get("/commitments")
    settled = next(c for c in items if c.get("fiber_status") == "PAID")
    cid = settled["id"]
    before = get(f"/commitments/{cid}")
    recon_before = post(f"/commitments/{cid}/reconcile", {})

    # Intentional maintenance restart (expected; not a product defect)
    subprocess.run(
        [
            "powershell",
            "-NoProfile",
            "-Command",
            "Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue | "
            "ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }",
        ],
        check=False,
    )
    time.sleep(1.5)
    proc = subprocess.Popen(
        ["python", "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=str(API_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    healthy = wait_health()
    after = get(f"/commitments/{cid}") if healthy else None
    recon_after = post(f"/commitments/{cid}/reconcile", {}) if healthy else None
    settle_after = post(f"/commitments/{cid}/settle", {}) if healthy else None

    payload = {
        "maintenance_restart": "expected",
        "api_pid": proc.pid,
        "commitment_id": cid,
        "healthy_after_restart": healthy,
        "before": {
            "commercial_status": before.get("commercial_status"),
            "fiber_status": before.get("fiber_status"),
            "evidence_verdict": before.get("evidence_verdict"),
            "invoice_hash": before.get("invoice_hash"),
        },
        "reconcile_before": {
            "commercial_status": recon_before.get("commercial_status"),
            "fiber_status": recon_before.get("fiber_status"),
            "second_payment_created": recon_before.get("second_payment_created"),
            "invoice_status": recon_before.get("invoice_status"),
            "payment_status": recon_before.get("payment_status"),
        },
        "after": {
            "commercial_status": (after or {}).get("commercial_status"),
            "fiber_status": (after or {}).get("fiber_status"),
            "evidence_verdict": (after or {}).get("evidence_verdict"),
            "invoice_hash": (after or {}).get("invoice_hash"),
        },
        "reconcile_after": {
            "commercial_status": (recon_after or {}).get("commercial_status"),
            "fiber_status": (recon_after or {}).get("fiber_status"),
            "second_payment_created": (recon_after or {}).get("second_payment_created"),
            "invoice_status": (recon_after or {}).get("invoice_status"),
            "payment_status": (recon_after or {}).get("payment_status"),
        },
        "settle_after": settle_after,
        "persistence_ok": bool(
            healthy
            and after
            and after.get("invoice_hash") == before.get("invoice_hash")
            and after.get("fiber_status") == "PAID"
            and recon_after
            and recon_after.get("second_payment_created") is False
            and settle_after
            and settle_after.get("second_payment_created") is False
        ),
    }
    OUT.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(json.dumps({"persistence_ok": payload["persistence_ok"], "cid": cid}, indent=2))


if __name__ == "__main__":
    main()
