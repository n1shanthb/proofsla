"""Attempt post-deadline cleanup on RECEIVED unresolved holds; report channel liquidity."""
from __future__ import annotations

import json
from urllib.request import Request, urlopen

API = "http://127.0.0.1:8000"
VENDOR = "http://127.0.0.1:8227/"


def api(method: str, path: str, body=None):
    req = Request(
        f"{API}{path}",
        data=None if body is None else json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
        method=method,
    )
    try:
        with urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read().decode())
    except Exception as e:
        code = getattr(e, "code", 0)
        raw = e.read().decode(errors="ignore") if hasattr(e, "read") else str(e)
        try:
            payload = json.loads(raw)
        except Exception:
            payload = {"raw": raw[:300]}
        return code, payload


def rpc(method: str, params=None):
    req = Request(
        VENDOR,
        data=json.dumps({"id": 1, "jsonrpc": "2.0", "method": method, "params": params or []}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode()).get("result")


def main() -> None:
    _, items = api("GET", "/commitments")
    for c in items or []:
        if c.get("fiber_status") != "RECEIVED":
            continue
        print("RECEIVED", c["id"][:8], c["commercial_status"], c["evidence_verdict"], c["decision_deadline"])
        code, body = api("POST", f"/commitments/{c['id']}/cleanup-expired-hold", {})
        print(" cleanup", code, str(body)[:200])
    chs = (rpc("list_channels", [{}]) or {}).get("channels") or []
    for ch in chs:
        print(
            ch["channel_id"][:18],
            "offered",
            ch.get("offered_tlc_balance"),
            "pending",
            len(ch.get("pending_tlcs") or []),
            "local",
            ch.get("local_balance"),
        )


if __name__ == "__main__":
    main()
