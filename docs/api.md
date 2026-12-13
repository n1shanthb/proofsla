# ProofSLA API inventory (frontend integration)

Base URL (local): `http://127.0.0.1:8000`  
OpenAPI: `GET /openapi.json` · Swagger UI: `GET /docs`  
Network: **testnet only**. Mainnet disabled.

## State dimensions (never collapse)

| Dimension | Values |
|-----------|--------|
| `commercial_status` | `DRAFT`, `FUNDED`, `ACTIVE`, `SETTLED`, `CANCELLED`, `EXPIRED`, `UNRESOLVED` |
| `evidence_verdict` | `HEALTHY`, `BREACHED`, `UNKNOWN` |
| `fiber_status` | `NONE`, `OPEN`, `RECEIVED`, `PAID`, `CANCELLED`, `EXPIRED` |

**Rules**
- `FUNDED` / `ACTIVE` require Fiber invoice readback `Received` (not merely `send_payment` success).
- `SETTLED` requires invoice readback `Paid`.
- `OPEN` alone must never be shown as funded coverage.
- `UNKNOWN` / lost-ack → `UNRESOLVED` until reconciled; **never** create a second payment.

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | Liveness + network flags |
| GET | `/fiber/status` | Vendor/buyer node + channel balances |
| POST | `/commitments` | Create draft commitment |
| GET | `/commitments` | List |
| GET | `/commitments/{id}` | Fetch |
| POST | `/commitments/{id}/fund` | Hold invoice + pay; FUNDED only after Received |
| POST | `/commitments/{id}/activate` | Coverage ACTIVE (requires Received) |
| POST | `/commitments/{id}/refresh` | Re-read Fiber invoice into state |
| POST | `/commitments/{id}/reconcile` | Lost-ack safe reconcile; no second payment |
| POST | `/observations` | Ingest signed probe observation |
| GET | `/commitments/{id}/observations` | List stored signed observations (no private keys) |
| POST | `/commitments/{id}/evaluate` | Deterministic availability-v1 verdict |
| POST | `/commitments/{id}/settle` | Release preimage iff BREACHED + deadline OK |
| POST | `/commitments/{id}/cancel` | Cancel iff HEALTHY; verify capacity restore |

## Example: create

```json
POST /commitments
{
  "vendor_id": "vendor-demo",
  "buyer_id": "buyer-demo",
  "covered_endpoint": "http://127.0.0.1:8100/health",
  "covered_service": "proofsla-demo",
  "coverage_start": "2026-12-13T14:00:00+00:00",
  "coverage_end": "2026-12-13T18:00:00+00:00",
  "decision_deadline": "2026-12-13T20:00:00+00:00",
  "rebate_amount_shannons": 100000000,
  "asset": "CKB",
  "network": "testnet",
  "policy_version": "availability-v1",
  "expected_probe_ids": ["probe-a", "probe-b"],
  "expected_probe_pubkeys": {
    "probe-a": "<ed25519-hex>",
    "probe-b": "<ed25519-hex>"
  }
}
```

## Example: settle response (idempotent replay)

```json
{
  "status": "already_paid",
  "fiber_status": "PAID",
  "idempotency": "fiber_readback",
  "second_payment_created": false
}
```

## Error / recovery semantics

| Condition | HTTP | Recovery |
|-----------|------|----------|
| Invalid signature / wrong probe | 400 | Discard observation |
| Fund not yet Received | 400 + `UNRESOLVED` | Poll `/refresh` or `/reconcile`; do not re-fund |
| Settle without BREACHED | 400 | No preimage release |
| Past decision deadline | 400 + `EXPIRED` | Terminal |
| Conflict / stale / missing evidence | evaluate → `UNKNOWN` | Leave unresolved |
| Duplicate settle / lost ack | 200 reconcile | Use original `invoice_hash` only |
| Insufficient liquidity | 400 on fund | Wait for capacity / cancel other holds |

## Frontend requirements (pre-design)

1. First screen: funded commitment — show Fiber `Received`/`Paid` from API fields, not local optimism.
2. Display three status chips: commercial / evidence / Fiber.
3. Buyer evidence inspector: signed observations + verdict reasons.
4. Judge demo: drive `/fund`, demo mode, `/evaluate`, `/settle` or `/cancel`, then `/reconcile` replay.
5. Never expose Fiber RPC URLs to the browser; only this API.
