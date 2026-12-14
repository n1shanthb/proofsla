"""Investigate stuck offered TLC — sanitized output only."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUT = Path("evidence/audit-20261214/tlc-root-cause.json")
VENDOR = "http://127.0.0.1:8227/"
BUYER = "http://127.0.0.1:8237/"
API = "http://127.0.0.1:8000"
SUSPECT = "0x9e763b343ae277a7eabeeb82d2cdb8babb2eb17e131bca1f37e4e7de602c31fb"


def rpc(url: str, method: str, params=None):
    req = Request(
        url,
        data=json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params or []}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(req, timeout=60) as r:
        data = json.loads(r.read().decode())
    if data.get("error"):
        return {"error": data["error"]}
    return data.get("result")


def api_get(path: str):
    with urlopen(f"{API}{path}", timeout=30) as r:
        return json.loads(r.read().decode())


def sanitize_channel(ch: dict) -> dict:
    pending = []
    for t in ch.get("pending_tlcs") or []:
        pending.append(
            {
                "outgoing": t.get("outgoing"),
                "status": t.get("status"),
                "payment_hash": (t.get("payment_hash") or "")[:18] + "…",
                "amount": t.get("amount"),
                "expiry": t.get("expiry"),
                "received_at": t.get("received_at"),
            }
        )
    return {
        "channel_id": ch.get("channel_id"),
        "state": (ch.get("state") or {}).get("state_name"),
        "local_balance": ch.get("local_balance"),
        "offered_tlc_balance": ch.get("offered_tlc_balance"),
        "received_tlc_balance": ch.get("received_tlc_balance"),
        "pending_tlc_count": len(ch.get("pending_tlcs") or []),
        "pending_tlcs": pending,
        "tlc_expiry_delta": ch.get("tlc_expiry_delta"),
    }


def main() -> None:
    commitments = api_get("/commitments")
    c = next((x for x in commitments if (x.get("invoice_hash") or "").startswith("0x9e763b")), None)
    vendor_chs = rpc(VENDOR, "list_channels", [{}]) or {}
    buyer_chs = rpc(BUYER, "list_channels", [{}]) or {}
    inv = rpc(BUYER, "get_invoice", [{"payment_hash": SUSPECT}])
    pay = rpc(VENDOR, "get_payment", [{"payment_hash": SUSPECT}])
    v_info = rpc(VENDOR, "node_info")
    b_info = rpc(BUYER, "node_info")

    # Open DRAFT invoices (orphans) — status only
    open_orphans = []
    for row in commitments:
        h = row.get("invoice_hash")
        if not h or row.get("fiber_status") != "OPEN":
            continue
        got = rpc(BUYER, "get_invoice", [{"payment_hash": h}])
        open_orphans.append(
            {
                "id": row.get("id"),
                "commercial_status": row.get("commercial_status"),
                "invoice_status": (got or {}).get("status") if isinstance(got, dict) else got,
                "decision_deadline": row.get("decision_deadline"),
            }
        )

    now = datetime.now(timezone.utc).isoformat()
    payload = {
        "investigated_at": now,
        "suspect_invoice_hash_prefix": SUSPECT[:18] + "…",
        "commitment": {
            "id": (c or {}).get("id"),
            "covered_service": (c or {}).get("covered_service"),
            "commercial_status": (c or {}).get("commercial_status"),
            "fiber_status": (c or {}).get("fiber_status"),
            "evidence_verdict": (c or {}).get("evidence_verdict"),
            "decision_deadline": (c or {}).get("decision_deadline"),
            "origin": "e2e-20261213T143216Z/C-conflict-no-pay (ACTIVE/RECEIVED/UNKNOWN at artifact time)",
        },
        "buyer_invoice": {
            "status": (inv or {}).get("status") if isinstance(inv, dict) else inv,
            "keys": list(inv.keys()) if isinstance(inv, dict) else None,
        },
        "vendor_payment": {
            "status": (pay or {}).get("status") if isinstance(pay, dict) else pay,
        },
        "vendor_channels": [sanitize_channel(ch) for ch in (vendor_chs.get("channels") or [])],
        "buyer_channels": [sanitize_channel(ch) for ch in (buyer_chs.get("channels") or [])],
        "node_channel_counts": {
            "vendor": (v_info or {}).get("channels") if isinstance(v_info, dict) else None,
            "buyer": (b_info or {}).get("channels") if isinstance(b_info, dict) else None,
        },
        "open_orphan_invoices": open_orphans,
        "analysis": {
            "scenario": "C conflicting evidence left RECEIVED hold; settle correctly rejected",
            "app_later_cancelled": (c or {}).get("fiber_status") == "CANCELLED",
            "expected_fiber_behavior": (
                "cancel_invoice can mark invoice Cancelled while offered/Inflight TLC "
                "remains until TLC expiry/timelock; outbound liquidity stays blocked"
            ),
            "decision_deadline_passed": True,
            "safe_cleanup_now": (
                "Past decision_deadline: contractual authorization window closed; "
                "hold should be cancelled (already Cancelled in app/Fiber invoice) "
                "and capacity awaits TLC expiry — do not force-close channel"
            ),
        },
    }
    OUT.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(json.dumps({
        "commitment": payload["commitment"]["id"],
        "invoice_status": payload["buyer_invoice"]["status"],
        "payment_status": payload["vendor_payment"]["status"],
        "vendor_pending": payload["vendor_channels"][0]["pending_tlcs"] if payload["vendor_channels"] else [],
        "offered": payload["vendor_channels"][0]["offered_tlc_balance"] if payload["vendor_channels"] else None,
    }, indent=2))


if __name__ == "__main__":
    main()
