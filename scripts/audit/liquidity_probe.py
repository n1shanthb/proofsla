from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from urllib.error import HTTPError
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:8000"


def main() -> None:
    now = datetime.now(timezone.utc)
    body = {
        "vendor_id": "vendor-demo",
        "buyer_id": "buyer-demo",
        "covered_endpoint": "http://127.0.0.1:8100/health",
        "covered_service": "audit-liquidity-probe",
        "coverage_start": (now - timedelta(minutes=5)).isoformat().replace("+00:00", "Z"),
        "coverage_end": (now + timedelta(hours=2)).isoformat().replace("+00:00", "Z"),
        "decision_deadline": (now + timedelta(hours=3)).isoformat().replace("+00:00", "Z"),
        "rebate_amount_shannons": 100_000_000,
        "expected_probe_ids": ["probe-a", "probe-b"],
    }
    req = Request(
        f"{BASE}/commitments",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    c = json.loads(urlopen(req).read())
    print("created", c["id"], c["commercial_status"])
    try:
        req = Request(
            f"{BASE}/commitments/{c['id']}/fund",
            data=b"{}",
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        f = json.loads(urlopen(req).read())
        print("fund_ok", f.get("fiber_status"), f.get("commercial_status"))
    except HTTPError as e:
        print("fund_fail", e.code, e.read()[:400].decode(errors="ignore"))


if __name__ == "__main__":
    main()
