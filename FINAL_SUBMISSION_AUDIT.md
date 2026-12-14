# ProofSLA — Final Submission Readiness Audit

**Audited checkpoint tag:** `audit-20261214` (see latest `git rev-parse audit-20261214^{commit}`)  
**Audit date:** 2026-12-14 (continued after intentional API restarts)  
**Deadline:** 2026-12-19 05:29 IST  
**Overall verdict:** **NOT READY** for first-place submission (unresolved P0 blockers remain).

## Executive verdict

ProofSLA has a real public-CKB-testnet Fiber v0.10.1 integration, a working modular monolith (FastAPI + Next.js), **browser-verified recorded judge demo A–D**, restart-safe payment reconciliation, and prior live e2e A–D evidence from 2026-12-13. It is **not** submission-ready today because:

1. Live outbound Fiber liquidity is blocked by a stuck offered/Inflight TLC (fresh live A–D **FAIL**; UI correctly surfaces the error).
2. Mandatory hackathon materials are incomplete (hosted UI, demo video, formal submission narrative pack / CKBoost quests).
3. Public hosting of the mutation API would expose unauthenticated settle/fund endpoints.

**Note:** Uvicorn `exit_code=4294967295` during the audit = intentional maintenance restarts while loading fixes — **not** runtime defects. See `docs/audit/CONTINUATION_20261214.md`.

Internal judge scorecard (1–5, **not** the official rubric): see § Judging scorecard.

## Delta since checkpoints

| Checkpoint | Meaning |
|---|---|
| `3c34dab` | Fiber technical gate |
| `60752d3` | Full backend lifecycle + scripted e2e A–D |
| `f19cbc6`…`ab9c082` | Phase 3 / 3.1 Gradient Tech frontend |
| `e0e56a8` | Windows Fiber RPC → `testnet.ckb.dev` |
| Audit remediations | Verdict freeze; capacity labels; settle replay; offered_tlc fund gate; Paid-over-EXPIRED heal; recorded D final path |

## Environment verified

| Item | Result |
|---|---|
| OS | Windows 10 |
| Python | 3.11.9 |
| Node | present; Next.js 15 production build **PASS** |
| Fiber | **v0.10.1** vendor+buyer nodes up |
| Network | public CKB **testnet** (`mainnet_enabled=false`) |
| API | `127.0.0.1:8000` |
| Web prod | `npx next start -p 3000` |
| Unit tests | **10 passed** |
| Secrets in git | **none** (`secrets/` gitignored; scan hits=0) |

## Scenario results (this audit)

| Scenario | Browser live | Scripted live (today) | Browser recorded | Prior live (2026-12-13) |
|---|---|---|---|---|
| A Qualifying breach | **FAIL** (liquidity; error shown) | **FAIL** insufficient outbound | **PASS** | PASS |
| B Healthy cancel | blocked | blocked | **PASS** | PASS |
| C Conflict UNKNOWN | blocked | blocked | **PASS** | PASS |
| D Replay reconcile | API on prior SETTLED **PASS** | n/a | **PASS** | PASS |

Restart persistence (`evidence/audit-20261214/restart-persistence.json`): **PASS** — invoice hash + SETTLED/PAID survive API restart; settle replay `second_payment_created=false`.

Evidence roots:

- Prior live: `evidence/testnet/e2e-20261213T143216Z/`
- Failed live reattempt: `evidence/testnet/e2e-20261214T053513Z/`
- Audit artifacts: `evidence/audit-20261214/`

## Findings

### P0 — Submission / correctness blockers

#### P0-1 Live outbound liquidity stuck (blocks fresh Fiber demos)
- **Location:** Fiber channel `0x750e35d9…`; vendor `offered_tlc_balance=0x5f5e100`; send error max outbound liquidity 0.
- **Expected:** New hold fund → Received with usable outbound.
- **Observed:** `fund` fails; live e2e A FAIL (`e2e-20261214T053513Z`).
- **Repro:** `python scripts/demo/run_e2e.py A` or UI Live demo A while offered TLC pending (~until 2026-12-15 13:12 UTC) or open new channel.
- **Evidence:** liquidity probe + Fiber status JSON in `evidence/audit-20261214/`.
- **Remediation:** Wait for TLC expiry **or** open/fund a new testnet channel (faucet CKB only). Do not destroy existing funded evidence.

#### P0-2 Missing mandatory submission surfaces
- **Expected:** Hosted product interface + demonstration video + complete submission narrative (audience, PMF, GTM, roadmap, Fiber explanation, team).
- **Observed:** Local app only; no hosted URL; no demo video; no dedicated submission pack beyond README stubs.
- **Remediation (user actions):** Record video of recorded+prior live evidence; host static/recorded frontend safely; complete CKBoost/form fields manually.

#### P0-3 Mutation API must not be publicly exposed
- **Location:** `apps/api/app/main.py` — unauthenticated `POST /commitments/{id}/fund|settle|cancel` etc.; CORS localhost-only today.
- **Expected:** Hosted judge UX without public payment initiation.
- **Observed:** Correct for local prototype; unsafe if API is tunnelled publicly with live Fiber.
- **Remediation:** Host **recorded-only** frontend (static + `/api/recorded`); keep Fiber API private. Document in `SECURITY_AND_LIMITATIONS.md`.

### P1 — Major weaknesses (partially remediated)

#### P1-1 Evaluate could overwrite historical BREACHED → UNKNOWN — **FIXED**
- **Location:** `apps/api/app/commitments.py` `evaluate_commitment`
- **Evidence:** freeze check returns `historical_frozen:SETTLED` with stored BREACHED preserved (`evidence/audit-20261214/api-samples.json`).
- **Commit:** `8a36f88`

#### P1-2 UI labeled local balance as available capacity — **FIXED**
- **Location:** overview + create pages
- **Commit:** `a84bcdd`

#### P1-3 Settle replay after decision deadline returned 400 instead of already_paid — **FIXED**
- **Location:** `authorize_settlement` deadline gate ran before Paid short-circuit.
- **Evidence:** failure matrix `replay_settle_idempotent` now PASS (`evidence/audit-20261214/failure-matrix.json`).

#### P1-4 Fund created Open invoices before detecting unusable outbound — **FIXED**
- **Location:** `fund_commitment` liquidity precheck.
- **Observed:** orphan DRAFT/OPEN rows from failed sends.
- **Fix:** refuse fund when `offered_tlc_balance > 0` before `new_hold_invoice`.
- **Regression:** liquidity probe returns explicit refusal; browser live A shows same message.

#### P1-5 Concurrent `next build` while `next dev` corrupted runtime (500 / missing chunk) — **RECLASSIFIED**
- **Observed only** under overlapping `next dev`+`build`.
- **Not reproduced** on production `next start`. Treat as operator maintenance hazard, not shipping defect when using prod start.

#### P1-6 Stale EXPIRED commercial over Fiber Paid — **FIXED**
- **Cause:** pre-fix settle path wrote EXPIRED before Paid short-circuit.
- **Heal:** reconcile + `get_commitment` restore SETTLED when invoice is Paid.
- **Evidence:** restart-persistence + manual reconcile of `8b885bc9`.

#### P1-7 Recorded scenario D console 404 on `07-final.json` — **FIXED**
- **Location:** `apps/web/src/lib/recorded.ts` `SCENARIO_FINAL_FILES` (D → `09-final.json`).

#### P1-8 Fresh-checkout / submission docs
- README expanded; remaining gaps are hosted URL, video, team/GTM fields (P0-2).

### P2 — Polish

- Orphan DRAFT/OPEN commitments from failed funds clutter table.
- Buyer/vendor role switcher is demo identity UX — must stay labeled non-auth.
- Landing commercial claims are mostly careful; keep hypothesis language on pricing/ARR if added.
- Responsive: production screenshots captured at 1440/1920/1024/390 for landing/demo/buyer.

### P3 — Optional

- Multi-channel routing; latency/throughput policies; authN for commercial deployment; CI Playwright suite.

## UI → API claim tracing (summary)

Full matrix: `UI_FUNCTIONALITY_MATRIX.md`.

| UI claim | Source | Result |
|---|---|---|
| Fiber version / testnet | `GET /fiber/status`, `GET /health` | PASS |
| Commitment commercial/evidence/fiber chips | `GET /commitments` fields | PASS (three dimensions kept) |
| Funded coverage | `isFundedCoverage` = RECEIVED + FUNDED/ACTIVE | PASS |
| Paid rebate | PAID + SETTLED | PASS |
| Overview “committed” sum | client aggregate of list | PASS (not a fake `/overview`) |
| Channel local / offered labels | fiber local_balances | PASS after relabel |
| Recorded demo | `/api/recorded/...` static evidence | PASS (Scenario A loaded id `6fccef38-…`) |
| Live demo payments | live API + Fiber | FAIL today (liquidity) |

No hardcoded “PAID/FUNDED success” found in UI types helpers.

## Security snapshot

See `SECURITY_AND_LIMITATIONS.md`. Secrets not committed. Preimage store on disk under `secrets/` (gitignored). CORS localhost-only. Mainnet disabled. Demo identity ≠ authentication.

## Performance

See `docs/audit/PERFORMANCE_RESULTS.json`. Fresh live success sample size = **0** this audit. Prior e2e A–D = 4/4 PASS on 2026-12-13. Do not claim network-wide reliability.

## Hosting recommendation

Safest: **static/recorded Next.js frontend** (Vercel/static) serving sanitized `evidence/testnet/e2e-20261213T143216Z` via `/api/recorded` or copied public assets; **no** public Fiber API; video shows local live Fiber. Optional private live demo by appointment.

## Required user actions before READY

1. Restore outbound liquidity (wait TLC expiry ~2026-12-15 13:12 UTC **or** new channel with faucet CKB).
2. Re-run live e2e A–D + browser live demo; archive new evidence.
3. Produce demo video.
4. Host recorded-only UI; verify deep links.
5. Complete CKBoost/official form fields (team, GTM, etc.) — do not auto-accept terms.
6. Expand README/submission narrative with verified claims only.

## Judging scorecard (internal 1–5)

| Criterion (mapped to hackathon themes) | Score | Note |
|---|---|---|
| Real Fiber use case clarity | 5 | Hold-invoice funded SLA is clear |
| Product completeness | 3 | UI complete; live path blocked today |
| Fiber integration depth | 4 | Real v0.10.1 testnet; stuck liquidity |
| Evidence quality | 4 | Strong prior artifacts; fresh live incomplete |
| Failure recovery | 4 | Idempotent settle/reconcile improved |
| UX / enterprise polish | 4 | Gradient Tech shell solid |
| Commercial potential | 3 | Hypothesis-stage; honest positioning |
| Documentation / reproducibility | 3 | Works locally; README/hosting gaps |
| Submission readiness | 2 | Hosting + video + live unblock missing |

**Weighted internal average ≈ 3.6 / 5 — competitive prototype, not yet a clean first-place packet.**
