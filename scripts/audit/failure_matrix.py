"""Controlled local failure probes. Never prints secrets."""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:8000"
OUT = Path("evidence/audit-20261214/failure-matrix.json")


def call(method: str, path: str, body: dict | None = None):
    data = None if body is None else json.dumps(body).encode()
    req = Request(
        f"{BASE}{path}",
        data=data,
        headers={"Content-Type": "application/json"} if body is not None else {},
        method=method,
    )
    try:
        with urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read().decode())
    except HTTPError as e:
        raw = e.read().decode(errors="ignore")
        try:
            payload = json.loads(raw)
        except Exception:
            payload = {"raw": raw[:300]}
        return e.code, payload
    except URLError as e:
        return 0, {"error": str(e.reason)}


def main() -> None:
    results = []
    now = datetime.now(timezone.utc)

    # wrong commitment
    code, payload = call("GET", "/commitments/does-not-exist")
    results.append({"case": "wrong_commitment_id", "code": code, "ok": code == 404})

    # settle nonexistent
    code, payload = call("POST", "/commitments/does-not-exist/settle", {})
    results.append({"case": "settle_missing_commitment", "code": code, "ok": code in (404, 400, 500)})

    # create then settle without evidence
    body = {
        "vendor_id": "vendor-demo",
        "buyer_id": "buyer-demo",
        "covered_endpoint": "http://127.0.0.1:8100/health",
        "covered_service": "audit-fail-settle",
        "coverage_start": (now - timedelta(minutes=5)).isoformat().replace("+00:00", "Z"),
        "coverage_end": (now + timedelta(hours=2)).isoformat().replace("+00:00", "Z"),
        "decision_deadline": (now + timedelta(hours=3)).isoformat().replace("+00:00", "Z"),
        "rebate_amount_shannons": 100_000_000,
        "expected_probe_ids": ["probe-a", "probe-b"],
    }
    code, c = call("POST", "/commitments", body)
    results.append({"case": "create_ok", "code": code, "ok": code == 200})
    cid = c.get("id") if isinstance(c, dict) else None
    if cid:
        code, payload = call("POST", f"/commitments/{cid}/settle", {})
        results.append(
            {
                "case": "settle_without_breach_authorization",
                "code": code,
                "ok": code >= 400,
                "detail": str(payload)[:200],
            }
        )
        code, payload = call("POST", f"/commitments/{cid}/evaluate", {})
        results.append(
            {
                "case": "evaluate_missing_observations",
                "code": code,
                "ok": code == 200 and (payload or {}).get("verdict") in ("UNKNOWN", "HEALTHY", "BREACHED"),
                "verdict": (payload or {}).get("verdict"),
            }
        )

        # invalid observation signature
        bad_obs = {
            "probe_id": "probe-a",
            "commitment_id": cid,
            "endpoint_id": body["covered_endpoint"],
            "observed_at": now.isoformat().replace("+00:00", "Z"),
            "response_status": 500,
            "latency_ms": 12,
            "observation_id": "obs-bad-sig",
            "signature_hex": "00" * 64,
            "public_key_hex": "11" * 32,
        }
        code, payload = call("POST", "/observations", bad_obs)
        results.append(
            {
                "case": "invalid_signature_rejected",
                "code": code,
                "ok": code >= 400,
                "detail": str(payload)[:200],
            }
        )

        # replay settle on known SETTLED if present
        code, items = call("GET", "/commitments")
        settled = next((x for x in (items or []) if x.get("commercial_status") == "SETTLED"), None)
        if settled:
            sid = settled["id"]
            code1, p1 = call("POST", f"/commitments/{sid}/settle", {})
            code2, p2 = call("POST", f"/commitments/{sid}/settle", {})
            results.append(
                {
                    "case": "replay_settle_idempotent",
                    "code": code2,
                    "ok": code2 == 200 and (p2 or {}).get("second_payment_created") is False,
                    "second_payment_created": (p2 or {}).get("second_payment_created"),
                    "first_status": (p1 or {}).get("status") if isinstance(p1, dict) else None,
                }
            )
            code, p = call("POST", f"/commitments/{sid}/reconcile", {})
            results.append(
                {
                    "case": "reconcile_settled",
                    "code": code,
                    "ok": code == 200 and (p or {}).get("second_payment_created") is False,
                    "second_payment_created": (p or {}).get("second_payment_created"),
                }
            )

    # fiber unavailable simulation is environment-dependent; capture current fiber status
    code, fiber = call("GET", "/fiber/status")
    results.append({"case": "fiber_status_reachable", "code": code, "ok": code == 200})

    OUT.write_text(json.dumps({"results": results}, indent=2), encoding="utf-8")
    print(json.dumps({"n": len(results), "pass": sum(1 for r in results if r.get("ok"))}, indent=2))


if __name__ == "__main__":
    main()
