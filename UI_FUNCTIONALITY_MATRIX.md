# ProofSLA — UI Functionality Matrix

**Audit date:** 2026-12-14  
**Frontend mode audited:** production (`next build` + `next start -p 3000`)  
**Screenshots:** `evidence/audit-20261214/screenshots/` (+ prior `evidence/frontend-screenshots/`)

Legend: **PASS** / **FAIL** / **PARTIAL** / **NOT IMPLEMENTED** / **NOT APPLICABLE** / **UNVERIFIED**

## Routes

| # | Route | Load | Nav highlight | Backend wire | Notes |
|---|---|---|---|---|---|
| 1 | `/` Landing | PASS | N/A | N/A (static marketing) | Claims carefully scoped to testnet prototype |
| 2 | `/app` Overview | PASS | PASS | PASS `/commitments` + `/fiber/status` | Fiber-down still shows commitments |
| 3 | `/app/commitments` | PASS | PASS | PASS | Search + tabs work; DRAFT/OPEN orphans visible |
| 4 | `/app/commitments/new` | PASS | PASS | PASS create | Live channel stats; fund blocked today |
| 5 | `/app/commitments/[id]` | PASS | PASS | PASS | Actions gated by state |
| 6 | `/buyer/[id]` | PASS | PARTIAL (role toggle) | PASS | Certificate layout; demo identity switch |
| 7 | `/app/verification` + `/[id]` | PASS | PASS | PASS evaluate/observations | Read-only verify must not rewrite terminal (API freeze PASS) |
| 8 | `/app/settlements` | PASS | PASS | PASS filtered list | |
| 9 | `/app/settlements/[id]` | PASS | PASS | PASS + reconcile | Receipt shows Fiber PAID |
| 10 | `/demo` | PASS | PASS | PASS recorded; FAIL live fund | Mode separation visible |
| 11 | `/app/settings` | PASS | PASS | PASS health/fiber | |

## Interaction inventory

### Global shell
| Interaction | Result |
|---|---|
| Sidebar links | PASS |
| Active route matching | PASS |
| Vendor/Buyer toggle | PASS (demo identity only — not auth) |
| Testnet / Fiber footer | PASS |
| Mobile nav open | PASS (button present; 390px screenshots) |

### Landing
| Interaction | Result |
|---|---|
| CTAs to workspace / demo | PASS |
| External Nervos/Fiber refs | PASS (links present) |
| Unsupported revenue claims | PASS (none asserted as fact) |

### Overview
| Interaction | Result |
|---|---|
| KPI committed / active / settled / unresolved | PASS (client aggregate) |
| Featured commitment | PASS |
| Inspect / create CTAs | PASS |
| Refresh on load | PASS |
| Fiber unavailable partial error | PASS (code path present; live Fiber was up) |

### Commitments list
| Interaction | Result |
|---|---|
| Tabs All/Active/Settled/Cancelled/Unresolved | PASS |
| Search | PASS |
| Open row | PASS |
| Empty state | UNVERIFIED (list non-empty) |
| Create button | PASS |

### Create commitment
| Interaction | Result |
|---|---|
| Form fields | PASS |
| Submit create | PASS (API) |
| Fund after create | FAIL today (outbound liquidity) |
| Copy controls | PARTIAL (ids shown; copy buttons where present) |
| Channel local / offered labels | PASS after relabel |

### Commitment detail / actions
| Interaction | Result |
|---|---|
| Fund / Activate / Evaluate / Settle / Cancel / Refresh / Reconcile | PARTIAL — controls present; live fund FAIL; settle replay on prior SETTLED PASS after fix |
| Double-click settle | PASS via API idempotency (failure matrix) |
| Back navigation | PASS |

### Buyer certificate
| Interaction | Result |
|---|---|
| Funded/paid messaging | PASS (`isFundedCoverage` / `isPaidRebate`) |
| Verify CTA | PASS |
| Receipt link | PASS |

### Verification
| Interaction | Result |
|---|---|
| Observation list | PASS |
| Evaluate | PASS |
| Historical freeze | PASS |

### Settlements / receipt
| Interaction | Result |
|---|---|
| Receipt Fiber PAID | PASS on settled id |
| Reconcile | PASS `second_payment_created=false` |
| Invoice hash vs chain tx | PASS (presented as payment/invoice identifiers, not L1 tx) |

### Judge demo
| Interaction | Result |
|---|---|
| LIVE vs RECORDED mode cards | PASS |
| Scenario A–D select | PASS |
| Load recorded A–D | PASS (`browser-e2e.json`) |
| Live A | FAIL expected (liquidity; error text shown) |
| Technical evidence panel | PASS |
| Silent live→recorded fallback | PASS (none; live errors surface) |
| Recorded D final artifact path | PASS after `09-final.json` fix (no speculative 07 404) |

### Settings
| Interaction | Result |
|---|---|
| Health / network / mainnet flag | PASS |
| Fiber vendor/buyer status | PASS |

## Console / network (production)

After switching to `next start`, page screenshots are styled and content-complete. Earlier `next dev` + concurrent `next build` produced 500/`548.js` errors — treated as environment defect, not product logic.

Recorded asset fetch: `GET /api/recorded/e2e-20261213T143216Z/SUMMARY.json` PASS.

## UI → API → field → claim

| UI | Endpoint | Field | Claim | Result |
|---|---|---|---|---|
| Overview KPIs | `GET /commitments` | commercial/fiber/amounts | counts & committed CKB | PASS |
| Channel panel | `GET /fiber/status` | local_balance, offered_tlc | local vs offered (not “available”) | PASS |
| Status chips | commitment | commercial_status, evidence_verdict, fiber_status | three dimensions | PASS |
| Funded badge | helpers | RECEIVED+FUNDED/ACTIVE | funded coverage | PASS |
| Paid badge | helpers | PAID+SETTLED | paid rebate | PASS |
| Demo recorded | `/api/recorded/*` | SUMMARY + scenario JSON | historical evidence | PASS |
| Demo live | POST fund/settle… | Fiber readbacks | live settlement | FAIL (liquidity) |

## Responsive visual check

| Size | Landing | Demo | Buyer |
|---|---|---|---|
| 1440×900 | PASS | PASS | PASS |
| 1920×1080 | PASS | PASS | PASS |
| 1024×768 | PASS | PASS | PASS |
| 390×844 | PASS | PASS | PASS |

Gradient Tech cues (indigo sidebar, violet accents): PASS on audited pages. No full redesign performed.
