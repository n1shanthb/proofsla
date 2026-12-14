# ProofSLA

**Performance promises, backed by money.**

ProofSLA lets a vendor fund a capped rebate as a Fiber hold invoice before a coverage window. Independently verified contractual breach → buyer settlement. Healthy window → cancel hold and restore payer capacity when Fiber readback confirms it.

This repository is a **public CKB testnet research prototype** for the Fiber Network Product Hackathon — not insurance, not a regulated guarantee, and not production financial infrastructure.

## Status (2026-12-14)

| Gate | Result | Evidence |
|---|---|---|
| Fiber technical gate | PASS | `evidence/testnet/gate-20261213T133444Z/` |
| Capacity reuse strengthen | PASS | `evidence/testnet/strengthen-20261213T142514Z/` |
| Scripted e2e A–D | PASS (2026-12-13) | `evidence/testnet/e2e-20261213T143216Z/` |
| Fresh live fund (audit day) | **BLOCKED** | stuck offered TLC / outbound liquidity 0 |
| Unit tests | 10 passed | `tests/unit` |
| Frontend production build | PASS | `apps/web` |
| Submission readiness audit | **NOT READY** | `FINAL_SUBMISSION_AUDIT.md` |

## Problem and market

Enterprise buyers of AI inference / API capacity still get discretionary SLA credits. ProofSLA targets vendor commercial teams who need a **prefunded, machine-checkable** commitment with receiver-confirmed Fiber settlement.

Pricing / ARR figures in research notes are **hypotheses**, not validated revenue.

## Architecture

| Area | Stack |
|---|---|
| Web | Next.js 15, TypeScript, Tailwind, Gradient Tech UI kit |
| API | Python FastAPI, Pydantic, SQLite |
| Settlement | Fiber Network Node **v0.10.1** JSON-RPC (testnet) |
| Evidence | Dual Ed25519 demo probes + `availability-v1` verifier |

Three state dimensions stay separate: commercial lifecycle, evidence verdict (`HEALTHY`/`BREACHED`/`UNKNOWN`), Fiber payment (`Open`/`Received`/`Paid`/`Cancelled`/`Expired`). **Open ≠ funded.**

```
Vendor node (:8227) --hold payment--> Buyer node (:8237)
API (:8000) binds commitment ↔ invoice hash ↔ verifier preimage
Web (:3000) · Demo endpoint (:8100) · Recorded evidence under evidence/testnet/
```

## Actual Fiber integration

- Separate vendor and buyer identities/channels.
- Hold invoice: create Open → send → require **Received** readback before FUNDED.
- Breach path: authorize → release verifier preimage → require **Paid** readback.
- Healthy path: cancel invoice → measure offered TLC clear / capacity restore.
- Replay: reconcile original payment hash; `second_payment_created=false`.
- Mainnet disabled in config.

Details: `docs/fiber-integration.md`, `docs/state-transitions.md`, `docs/api.md`.

## Screenshots

| Page | Path |
|---|---|
| Landing / workspace / demo | `evidence/frontend-screenshots/` |
| Audit captures (prod build) | `evidence/audit-20261214/screenshots/` |
| Phase 3.1 visual | `evidence/frontend-screenshots/phase-3.1/` |

## Setup (Windows host used for development)

Pinned: Fiber **0.10.1**, Python **3.11**, Node **22+**.

```powershell
# 1) Fiber nodes (does not reset funded channel state)
powershell -File scripts/setup/start-windows-nodes.ps1

# 2) API
cd apps/api
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 3) Demo endpoint (controlled outage helper)
# start per docs / scripts used in e2e (port 8100)

# 4) Web
cd apps/web
npm install
npm run build
npx next start -p 3000
```

Environment: copy `.env.example` patterns; never commit `.env` or `secrets/`.

### Tests

```powershell
python -m pytest tests/unit -q
# Live testnet (requires usable outbound liquidity):
python scripts/demo/run_e2e.py all
```

### Judge demo

- Open `http://127.0.0.1:3000/demo`
- **RECORDED**: sanitized `e2e-20261213T143216Z` (read-only; works without Fiber)
- **LIVE**: real fund/settle — currently blocked until offered TLC clears or a new channel exists

## Demo scenarios

| ID | Intent |
|---|---|
| A | Qualifying breach → receiver Paid |
| B | Healthy → cancel → capacity restore |
| C | Conflicting evidence → UNKNOWN → no payout |
| D | Replay settle → no second payment |

## Known limitations

- Testnet only; faucet CKB; no real-value settlement.
- Demo probes ≠ commercial monitors.
- Recipient cancel capability ⇒ not trustless.
- Unauthenticated local mutation API — **do not expose publicly**.
- Live outbound may be zero while offered/Inflight TLC remains.
- Hosted public live Fiber demo is optional; recorded host + video is the safe submission path.

## Commercial hypothesis

Vendors adopt funded commitments to win enterprise deals that reject discretionary credits. ProofSLA is commercial trust infrastructure, not an uptime dashboard. See `SUBMISSION_CHECKLIST.md` for claim hygiene.

## Roadmap (post-MVP)

AuthN, multi-channel liquidity ops, latency/throughput policies, production monitoring integrations, mainnet only with explicit human approval.

## Audit deliverables

- `FINAL_SUBMISSION_AUDIT.md`
- `UI_FUNCTIONALITY_MATRIX.md`
- `FIBER_EVIDENCE_REPORT.md`
- `SECURITY_AND_LIMITATIONS.md`
- `docs/audit/PERFORMANCE_RESULTS.json`
- `SUBMISSION_CHECKLIST.md`

## Links

- Fiber docs: https://www.fiber.world/docs
- Hold invoices: https://www.fiber.world/docs/concept/payments/hold-invoice
- Faucet: https://faucet.nervos.org
- Hackathon: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371
