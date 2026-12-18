# ProofSLA technical validation

CKBoost technical-evidence reference. Everything here is on **public CKB testnet with Fiber v0.10.1** or is a local software test, and each row says which. Failures and blockers are listed with the passes.

![Testnet validation summary](04-testnet-validation.png)

*Graphic: summary of the 14 Dec audit at baseline `b0c5917`. It does not include the later 14–15 Dec runs below. Where they differ, this document governs.*

## 1. Latest results (re-run 18 Dec 2026)

| Check | Result | How to reproduce |
|---|---|---|
| Python unit tests (policy, Ed25519, preimage binding) | **10 passed** | `python -m pytest tests/unit -q` |
| Web type-check | pass (exit 0) | `cd apps/web && npx tsc --noEmit` |
| Web lint | no warnings or errors | `cd apps/web && npx next lint` |
| Production build, Next.js 15.5.31, recorded mode | builds | `npm run build` with `NEXT_PUBLIC_PROOFSLA_MODE=recorded` |
| Public deployment, fresh browser context | **0 problems** across 19 routes × 1440×900, 1366×768 and 390×844, plus guided-demo scenarios A–D | `scripts/demo/verify-public-deploy.mjs` |
| Guided demo and workspace flows, production deployment | **267 checks passed, 0 problems** | `scripts/demo/verify-guided-demo.mjs` |

The deployment check, run against `https://proofsla-chi.vercel.app`, asserts: no loopback or third-party requests, no non-GET requests, no failed assets or console errors, no Next.js dev overlay, no broken images, no horizontal overflow on mobile, the recorded-evidence banner present on every route, and each of A–D opening its recorded evidence page with the expected status.

The guided-demo check runs at all three viewports. It covers:

- the first screen (Play button, recorded disclosure, 1 CKB amount and four scenario cards visible, no disabled live card);
- four full autoplays, each timed between 11 and 21 seconds, with the expected final step, outcome, commitment ID and actions;
- every timeline timestamp matching a recorded event;
- rapid scenario switching and reset during playback, with no stale state or timer;
- restart, pause, next and skip-to-result controls;
- deep links and refresh;
- the buyer certificate's original times, plus "Replay viewed at";
- signed evidence;
- reconciliation offered only where a stored artifact exists;
- explorer URLs with the output index stripped;
- the read-only creation walkthrough;
- no mutation requests, browser errors or Windows paths.

It also confirms, by a read-only `get_transaction` call to public CKB testnet RPC, that both channel funding transactions are `committed`.

What these do **not** show: unit tests and the deployment check do not exercise Fiber. Fiber evidence is in §2.

## 2. Live public-testnet scenarios

Four scenarios are driven by `scripts/demo/run_e2e.py` against real Fiber nodes. Each folder contains the sanitized RPC and API readbacks.

| Run | A breach → paid | B healthy → cancel | C conflict → no pay | D replay → no 2nd payment | Notes |
|---|---|---|---|---|---|
| [`e2e-20261213T143216Z`](../../evidence/testnet/e2e-20261213T143216Z/) | PASS | PASS | PASS | PASS | First fully passing run |
| [`e2e-20261213T142939Z`](../../evidence/testnet/e2e-20261213T142939Z/) | FAIL (settle 500) | FAIL | PASS | FAIL (settle 500) | Earlier run, before the fix. Kept. |
| [`e2e-20261214T053513Z`](../../evidence/testnet/e2e-20261214T053513Z/) | FAIL at fund | – | – | – | `max outbound liquidity 0` |
| [`e2e-20261214T060430Z`](../../evidence/testnet/e2e-20261214T060430Z/) | PASS | FAIL | PASS | PASS | B: cancel worked; the `capacity_restored` check was a false negative, fixed later |
| [`e2e-20261214T060607Z`](../../evidence/testnet/e2e-20261214T060607Z/) | PASS | PASS (including reuse fund) | PASS | FAIL | D could not fund: C's unresolved holds still occupied both channels |
| [`e2e-20261214T061828Z`](../../evidence/testnet/e2e-20261214T061828Z/) | – | – | – | FAIL | Same liquidity starvation |

**No single run after the fixes has A–B–C–D all passing.** The only all-pass run is the 13 Dec one. The 14 Dec results show that A, B and D each passed against the fixed code, in different runs.

### Live judge-demo capture, 15 Dec 2026

A later capture drove the judge-demo flow live against the local API and testnet nodes. The four commitments, signed observations and events were exported read-only and sanitized to [`capture-20261215T061041Z/scenarios.json`](../../apps/web/public/recorded/capture-20261215T061041Z/scenarios.json). The public site's workspace, commitment, buyer, verification and settlement pages show these four commitments. The **guided demo** (`/demo`) replays the same four 15 Dec commitments step by step; every step it shows is a stored event, signed observation or final readback from that file. Scenario B's cancel readback in this capture shows offered TLC `0x0` before and after, so the demo says capacity restoration is not demonstrated by that run and cites the 13 Dec scripted readback (`B-healthy-cancel/06-cancel.json`, offered TLC `0x5f5e100` → `0x0`) instead.

| Scenario | Commercial | Evidence | Fiber | Commitment id |
|---|---|---|---|---|
| A breach | SETTLED | BREACHED | PAID | `4ec59686-af4f-4d40-9f48-2abdd97ec874` |
| B healthy | CANCELLED | HEALTHY | CANCELLED | `86743519-7715-4e35-b1fa-6683da8876d2` |
| C conflict | ACTIVE | UNKNOWN | RECEIVED (not settled) | `343fbabe-184d-4793-8ba3-8add3e21196b` |
| D replay | SETTLED | BREACHED | PAID, reconcile event, no second payment | `289ae72c-206b-4ad2-b24b-265d9cf2cb75` |

The capture ran over a further private channel (`0xe76dd4c9…`, vendor balance 20 CKB at the time of the cancel readback), not the gate channel. Its commitments use short coverage windows (about two hours) and `127.0.0.1` demo endpoints, so they are demonstration windows, not production-length coverage.

This capture is database state, not a full RPC transcript, so it carries less raw Fiber evidence than the `evidence/testnet/` folders. In B, offered TLC read 0 at both capacity samples, so **B in this capture does not itself demonstrate capacity restoration**; that is shown in §3.

## 3. Hold, cancel and capacity restoration

- **Gate (13 Dec).** [`gate-20261213T133444Z`](../../evidence/testnet/gate-20261213T133444Z/): `Open` is not funded; `Received` before settle; settle → invoice `Paid` and payer payment `Success`; a separate hold → `Received` → `cancel_invoice` → `Cancelled`. [`26-capacity-restore-check.txt`](../../evidence/testnet/gate-20261213T133444Z/26-capacity-restore-check.txt): offered TLC 1.0 CKB while held, 0.0 after cancel, `CAPACITY_RESTORED=yes`. After the paid hold, local balance fell 400 → 399 CKB (the 1 CKB rebate consumed).
- **Reuse after cancel (13 Dec).** [`strengthen-20261213T142514Z`](../../evidence/testnet/strengthen-20261213T142514Z/SUMMARY.md): offered 0 → 1 CKB while held → 0 after cancel; a new payment over the same channel then succeeded and settled `Paid` (`CAPACITY_REUSE=PASS`).
- **Cancel ≠ immediate restore.** An earlier scenario C left a `Received` hold. After `cancel_invoice` the invoice read `Cancelled` while the vendor TLC stayed `Committed` until its timelock. [`tlc-root-cause.json`](../../evidence/audit-20261214/tlc-root-cause.json) documents this. It is Fiber behavior, and ProofSLA reports capacity restored only from channel readbacks.

## 4. Lost acknowledgement and duplicate payments

- Gate scenario: reconcile from the original invoice and payment hash (`Paid` / `Success`), then a protocol-level duplicate settle is rejected (`Invoice is already paid`): files `27`–`29` in the gate folder.
- Application level: a second settle returns `already_paid` and `second_payment_created: false` (`e2e-20261214T060430Z/D-replay-reconcile/07-settle-replay.json`; failure matrix case `replay_settle_idempotent`).
- Failure matrix, 9 of 9 expected outcomes ([`failure-matrix.json`](../../evidence/audit-20261214/failure-matrix.json)): unknown commitment 404; settle on a missing or unfunded commitment rejected; missing observations → `UNKNOWN`; invalid signature rejected; replayed settle idempotent; reconcile reports no second payment; Fiber status reachable.

## 5. Restart persistence

[`restart-persistence.json`](../../evidence/audit-20261214/restart-persistence.json): an API process restart left the settled commitment `SETTLED` / `PAID` / `BREACHED` with the same invoice hash. Reconcile before and after both reported invoice `Paid`, payment `Success`, `second_payment_created: false`, and a settle attempt after restart returned `already_paid`.

## 6. Recorded browser scenarios

[`browser-e2e.json`](../../evidence/audit-20261214/browser-e2e.json): recorded scenarios A–D passed in a browser with a link to each commitment and no visible error; routes `/`, `/app`, `/app/commitments`, `/app/settlements`, `/app/settings`, `/demo` loaded. The same file shows one **live** browser attempt on 14 Dec that did **not** complete, because the nodes had no usable outbound liquidity (§7). The current public check is §1.

## 7. Known operational blockers and limits

- **Liquidity is finite and easily starved.** A paid rebate consumes outbound balance. An unresolved (`UNKNOWN`) hold keeps liquidity offered until its decision deadline plus cleanup. This failed three 14 Dec runs.
- **Post-deadline cleanup exists** (`POST /commitments/{id}/cleanup-expired-hold`) and refuses before the deadline. A cancelled hold's TLC can still persist until its timelock.
- **Second channel.** A second private channel (`0x51756827…`, 100 CKB) was opened on 14 Dec to work around a stuck TLC. A third channel was accepted but had no vendor balance and is unusable.
- **The public site does not run live Fiber.** It serves the 15 Dec capture (used by the guided demo and the workspace pages), the 13 Dec scripted run (`e2e-20261213T143216Z`, also listed in the workspace), and a 13 Dec Fiber status snapshot, all labelled recorded. A visitor cannot create a payment. Replay is not a new payment.
- **No live node is claimed to be running now.** Current channel liquidity was not re-checked for this submission.
- **Probes are operator-controlled** demo processes, not independent monitors.
- **Not implemented:** rolling monthly coverage, dispute resolution, authenticated multi-tenant API, buyer-operated probes.
- **Dependency note:** `npm audit` reports 1 high and 1 moderate finding in a `postcss` copy nested in `next`; the available fix requires a major Next.js upgrade and was not made.
- **Scope of evidence.** Everything is testnet, from one operator, on one machine. It supports "the mechanism works end to end on testnet", not demand or production readiness.

## 8. Evidence index and audited commits

| What | Where |
|---|---|
| Testnet runs | [`evidence/testnet/`](../../evidence/testnet/) |
| Audit evidence (failure matrix, restart, security scan, TLC root cause) | [`evidence/audit-20261214/`](../../evidence/audit-20261214/) |
| Audit report | [`FINAL_SUBMISSION_AUDIT.md`](../../FINAL_SUBMISSION_AUDIT.md), [`FIBER_EVIDENCE_REPORT.md`](../../FIBER_EVIDENCE_REPORT.md) |
| P0 remediation status | [`docs/P0_CLOSURE_STATUS.md`](../P0_CLOSURE_STATUS.md) |
| Audited baseline | commit `b0c5917`, tag `audit-20261214` |
| Remediation | `7440cbe` |
| Docs | `010753c` |
| This submission | tag `submission-20261218` (`git rev-parse submission-20261218`) |
| Secret scan | audit scan: 0 pattern hits. Re-run on the full history before publishing: 31 commits, no sensitive paths, no key or preimage values. |
