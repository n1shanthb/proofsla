"""Export the 2026-12-15 live judge-demo capture as sanitized, read-only recorded evidence.

Reads the operator's local SQLite database in read-only mode and writes an allowlisted JSON
snapshot for the public recorded host. It never reads ``secrets/`` and never writes to the DB.

Exported: commitment rows, Ed25519 signed probe observations (signature + public key are not
secret), and allowlisted event details. Excluded: settlement lock, preimages, probe signing
keys, node keys, RPC credentials, raw RPC dumps.

Usage: python scripts/demo/export_recorded_capture.py
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RUN = "capture-20261215T061041Z"
OUT = ROOT / "apps/web/public/recorded" / RUN / "scenarios.json"

# Commitment ids recorded in the capture manifest (demo-film/exports/ProofSLA-Capture-Manifest.json).
SCENARIOS = {
    "A": "4ec59686-af4f-4d40-9f48-2abdd97ec874",
    "B": "86743519-7715-4e35-b1fa-6683da8876d2",
    "C": "343fbabe-184d-4793-8ba3-8add3e21196b",
    "D": "289ae72c-206b-4ad2-b24b-265d9cf2cb75",
}
COMMITMENT_COLUMNS = (
    "id vendor_id buyer_id covered_endpoint covered_service coverage_start coverage_end "
    "decision_deadline rebate_amount_shannons asset network policy_version expected_probe_ids "
    "expected_probe_pubkeys invoice_hash invoice_address commercial_status evidence_verdict "
    "fiber_status funding_tx_ref channel_id settlement_attempted created_at updated_at"
).split()
OBSERVATION_COLUMNS = (
    "observation_id commitment_id probe_id endpoint_id observed_at observed_at_raw "
    "response_status latency_ms signature_hex public_key_hex"
).split()
EVENT_KEYS = {
    "rebate", "payment_hash", "reasons", "verdict", "attempt", "status", "source",
    "capacity_restored", "before_offered_tlc", "after_offered_tlc", "before_local",
    "after_local", "offered_cleared_shannons", "pending_tlc_count_after",
    "second_payment_created", "invoice", "payment",
}
NESTED_KEYS = {"status", "payment_hash"}


def clean_detail(detail):
    out = {}
    for key, value in detail.items():
        if key not in EVENT_KEYS:
            continue
        if key in ("invoice", "payment") and isinstance(value, dict):
            value = {k: v for k, v in value.items() if k in NESTED_KEYS}
        out[key] = value
    return out


def main() -> None:
    uri = (ROOT / "apps/api/proofsla.db").as_uri() + "?mode=ro"
    result = {
        "run": RUN,
        "network": "public-ckb-testnet",
        "fiber_version": "0.10.1",
        "application_git_commit": "010753c",
        "note": (
            "Sanitized export from the operator's local database of the 2026-12-15 live judge-demo "
            "capture. Recorded historical evidence: viewing it does not run a new payment. Probes are "
            "operator-controlled demonstration processes."
        ),
        "scenarios": {},
    }
    with sqlite3.connect(uri, uri=True) as conn:
        conn.row_factory = sqlite3.Row
        for label, cid in SCENARIOS.items():
            row = conn.execute(
                f"SELECT {', '.join(COMMITMENT_COLUMNS)} FROM commitments WHERE id=? AND network='testnet'",
                (cid,),
            ).fetchone()
            if row is None:
                raise SystemExit(f"Scenario {label} commitment {cid} not found")
            commitment = dict(row)
            for field in ("expected_probe_ids", "expected_probe_pubkeys"):
                if isinstance(commitment[field], str):
                    commitment[field] = json.loads(commitment[field])
            observations = [
                dict(o)
                for o in conn.execute(
                    f"SELECT {', '.join(OBSERVATION_COLUMNS)} FROM observations "
                    "WHERE commitment_id=? AND endpoint_id=? ORDER BY observed_at, probe_id",
                    (cid, commitment["covered_endpoint"]),
                )
            ]
            events = [
                {
                    "kind": e["kind"],
                    "created_at": e["created_at"],
                    "detail": clean_detail(json.loads(e["detail"])),
                }
                for e in conn.execute(
                    "SELECT kind, created_at, detail FROM events WHERE commitment_id=? ORDER BY id", (cid,)
                )
            ]
            evaluated = [e for e in events if e["kind"] == "evaluated"]
            last = evaluated[-1]["detail"] if evaluated else {"verdict": commitment["evidence_verdict"], "reasons": []}
            result["scenarios"][label] = {
                "commitment": commitment,
                "observations": observations,
                "verdict": {
                    "commitment_id": cid,
                    "verdict": last.get("verdict", commitment["evidence_verdict"]),
                    "reasons": last.get("reasons", []),
                    "observation_ids": [o["observation_id"] for o in observations],
                },
                "events": events,
            }
            print(label, commitment["commercial_status"], commitment["evidence_verdict"],
                  commitment["fiber_status"], len(observations), "observations,", len(events), "events")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(result, indent=2)
    OUT.write_text(text, encoding="utf-8")
    lowered = text.lower()
    for banned in ("preimage\":", "secret", "private_key", "settlement_lock"):
        assert banned not in lowered, f"unexpected sensitive key {banned}"
    print("wrote", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
