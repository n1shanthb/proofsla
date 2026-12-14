from __future__ import annotations

import json
from pathlib import Path
from urllib.request import urlopen

BASE = "http://127.0.0.1:8000"
OUT = Path("evidence/audit-20261214")
OUT.mkdir(parents=True, exist_ok=True)


def get(path: str):
    with urlopen(f"{BASE}{path}", timeout=30) as r:
        return json.loads(r.read().decode())


def main() -> None:
    health = get("/health")
    fiber = get("/fiber/status")
    raw = get("/commitments")
    items = raw if isinstance(raw, list) else (raw.get("items") or raw.get("commitments") or [])
    overview = {
        "note": "No /overview API; frontend aggregates from /commitments + /fiber/status",
        "commitment_count": len(items),
    }
    summary = []
    for c in (items or [])[:12]:
        summary.append(
            {
                "id": c.get("id"),
                "commercial_status": c.get("commercial_status"),
                "evidence_verdict": c.get("evidence_verdict"),
                "fiber_payment_status": c.get("fiber_payment_status"),
                "funding_status": c.get("funding_status"),
                "invoice_hash": (c.get("invoice_hash") or "")[:18],
            }
        )
    # freeze check on first SETTLED if present
    settled = next((c for c in (items or []) if c.get("commercial_status") == "SETTLED"), None)
    freeze = None
    if settled:
        sid = settled["id"]
        before = get(f"/commitments/{sid}")
        # evaluate via POST
        from urllib.request import Request

        req = Request(
            f"{BASE}/commitments/{sid}/evaluate",
            data=b"{}",
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(req, timeout=30) as r:
            ev = json.loads(r.read().decode())
        after = get(f"/commitments/{sid}")
        freeze = {
            "id": sid,
            "before": before.get("evidence_verdict"),
            "after": after.get("evidence_verdict"),
            "evaluate_verdict": ev.get("verdict"),
            "reasons": ev.get("reasons"),
        }

    payload = {
        "health": health,
        "fiber_status_sanitized": {
            "vendor_version": (fiber.get("vendor") or {}).get("version"),
            "buyer_version": (fiber.get("buyer") or {}).get("version"),
            "vendor_channels": (fiber.get("vendor") or {}).get("channels"),
            "buyer_channels": (fiber.get("buyer") or {}).get("channels"),
            "vendor_offered_tlc_present": bool(
                ((fiber.get("vendor") or {}).get("local_balances") or [{}])[0].get(
                    "offered_tlc_balance"
                )
            ),
        },
        "overview": overview,
        "commitments_summary": summary,
        "evaluate_freeze_check": freeze,
    }
    (OUT / "api-samples.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(json.dumps({"commitments": len(summary), "freeze": freeze}, indent=2, default=str))


if __name__ == "__main__":
    main()
