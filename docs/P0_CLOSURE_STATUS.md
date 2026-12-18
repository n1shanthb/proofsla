# P0 Closure Status — 2026-12-14

Baseline preserved: `b0c5917` / `audit-20261214`.  
This document accompanies the **separate remediation commit**.

## P0-1 Stuck TLC — root cause

| Field | Value |
|---|---|
| Commitment | `d8cce28f-60b0-4bbd-9596-52066c7f3c31` |
| Invoice hash | `0x9e763b343ae277a7eabeeb82d2cdb8babb2eb17e131bca1f37e4e7de602c31fb` |
| Origin | Live e2e **C (conflicting evidence)** `e2e-20261213T143216Z/C-conflict-no-pay` |
| Artifact final (at e2e time) | ACTIVE / RECEIVED / UNKNOWN (settle correctly rejected) |
| Later Fiber invoice | **Cancelled** |
| Vendor payment (investigation) | **Inflight → later Failed** |
| Pending TLC | Outbound **Committed**, amount `0x5f5e100`, expiry **2026-12-15T13:12:57Z** |
| Why cancel ≠ capacity | Expected Fiber behavior: `cancel_invoice` can Cancel the invoice while an Inflight/Committed TLC remains until timelock; outbound stays blocked |
| App defect? | **Lifecycle gap**: scenario C left a Received hold with no post-deadline cleanup path (cancel_healthy correctly refuses UNKNOWN before deadline). Not a false Paid/Funded claim. |

Evidence: `evidence/audit-20261214/tlc-root-cause.json`.

### Remediation performed

1. Opened a **second** private one-way testnet channel (`0x51756827…`, 100 CKB) without destroying the original channel.
2. Fund path selects usable ChannelReady channels (prefer `offered=0`, no pending TLCs).
3. Added `POST /commitments/{id}/cleanup-expired-hold` — cancels unresolved holds **only after** `decision_deadline`; reports real offered/pending TLC readbacks.
4. E2E C uses a short decision window + post-deadline cleanup; suite order **A → B → D → C**.

### Live regression (public CKB testnet, Fiber 0.10.1)

| Run | A | B | C | D |
|---|---|---|---|---|
| `e2e-20261214T060430Z` | PASS | FAIL\* | PASS | **PASS** |
| `e2e-20261214T060607Z` | PASS | **PASS** (incl. reuse fund) | PASS | FAIL† |

\*B cancel succeeded; `capacity_restored` heuristic false-negative (fixed afterward).  
†D starved because C left RECEIVED holds on both channels before deadline (contractual — cleanup correctly refused).

**Do not claim the original `0x9e763b…` TLC is resolved** merely because the second channel worked. At investigation end that payment was **Failed**; current offered TLC on both ready channels comes from **new** unresolved C holds awaiting their decision deadlines (~2026-12-14T09:04–09:06Z).

A third channel accept completed (`0x773d3fd4…`) but vendor `local_balance=0x0` — unusable for vendor outbound until funded correctly.

### Remaining for contiguous A–B–D–C

Wait until unresolved RECEIVED decision deadlines pass → `cleanup-expired-hold` → re-run `python scripts/demo/run_e2e.py all`.

## P0-2 Public hosting — ready to deploy (approval required)

- Bundled sanitized evidence: `apps/web/public/recorded/e2e-20261213T143216Z/`
- `NEXT_PUBLIC_PROOFSLA_MODE=recorded` disables LIVE mutations in UI + `api.ts` guard
- Docs: `docs/HOSTED_RECORDED_DEPLOY.md`, `apps/web/vercel.json`, `.env.recorded.example`
- **Not publicly deployed** in this session (await human approval)

## P0-3 Mutation API isolation

| Control | Status |
|---|---|
| CORS localhost-only on FastAPI | PASS |
| No public Fiber RPC in frontend | PASS |
| Recorded mode blocks non-GET API client calls | PASS |
| Demo LIVE disabled when recorded host | PASS |
| Secrets / preimages not in `public/` | PASS (evidence JSON sanitized; keys stay in `secrets/`) |
| Public host must not point `NEXT_PUBLIC_API_URL` at live API | Documented |

## Recording

Script only (no fabricated video): `docs/DEMO_RECORDING_SCRIPT.md`.

## Verdict

**NOT READY** until: (1) contiguous live A–B–D–C after hold cleanup, (2) public recorded host published with approval, (3) demo video recorded by human.

---

## Update, 2026-12-18

This document is the 14 Dec snapshot above. Later state:

- **P0-2 public hosting:** done. Recorded-only deployment at https://proofsla-chi.vercel.app, verified in a fresh browser context. See `docs/HOSTED_RECORDED_DEPLOY.md` and `docs/submission/VALIDATION.md`.
- **Live regression:** the 14 Dec runs above are unchanged. A live judge-demo capture on 15 Dec produced A (paid), B (cancelled), C (unresolved Received), D (replay, no second payment); it is bundled sanitized under `apps/web/public/recorded/capture-20261215T061041Z/`. A single run with all of A–B–C–D passing after the fixes was not recorded.
- **Demo video:** a local cut exists; it is not published.
- The "NOT READY" verdict above is historical. Open items are listed in `docs/submission/VALIDATION.md` section 7.
