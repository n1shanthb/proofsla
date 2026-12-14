# ProofSLA — Official Submission Checklist

**Hackathon:** Show Me the Use Case — Fiber Network Product Hackathon  
**Announcement:** https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371  
**Deadline:** 2026-12-19 05:29 IST  
**Do not submit or accept terms without explicit human approval.**

## Mandatory materials

| Item | Status | Notes |
|---|---|---|
| Project summary | PARTIAL | README + landing; needs concise submission blurb |
| Target audience | PARTIAL | Independent AI inference/API providers; HoS/SE/commercial ops |
| Market research | PARTIAL | Prior research in repo conversation/docs; formal pack incomplete |
| Product-market fit assessment | PARTIAL | Hypothesis only — must stay labeled |
| User acquisition strategy | MISSING | Need short GTM note |
| Team name and members | MISSING | Manual |
| Hosted product interface | **MISSING (P0)** | Prefer recorded-only host |
| Demonstration video | **MISSING (P0)** | Show recorded + clip of prior/live Fiber |
| Technical breakdown | PARTIAL | `docs/*`, IMPLEMENTATION_PLAN |
| Fiber integration explanation | PARTIAL | `docs/fiber-integration.md` + this audit |
| Future roadmap | PARTIAL | Latency policies, auth, multi-channel |
| Go-to-market strategy | MISSING | Manual |
| Code access for judges | PARTIAL | Local git repo; ensure remote readable when submitting |
| Optional AI allowance claim | UNVERIFIED | Confirm CKBoost/form field manually |
| Independent development claim | PASS | New ProofSLA codebase for this hackathon |

## CKBoost / form fields

Quest point values and inaccessible fields: **not invented**. Operator must open CKBoost/submission UI and confirm required quests manually.

## Technical readiness gates

| Gate | Status |
|---|---|
| Fiber gate evidence | PASS (`gate-20261213…`) |
| E2E A–D prior live | PASS (`e2e-20261213T143216Z`) |
| Fresh live A–D this week | **FAIL / blocked** (liquidity) |
| UI production build | PASS |
| Recorded judge demo | PASS |
| Unit tests | PASS (10) |
| No false funded/paid claims | PASS (helpers + API) |
| Secrets not in git | PASS |
| Unresolved P0 | YES — liquidity, hosting, video |

## Commercial claim hygiene

Allowed: independently verifiable, financially backed commitments via Fiber hold invoices on testnet.  
Disallowed unless evidenced: customers, revenue, production readiness, audits, regulatory clearance, world-first, full decentralization, commercial independent monitors, stablecoin production settlement.  
**Do not publish $699/mo, ARR, or any list price** — no validated pricing.

## Competitive note (high level)

Public Fiber hackathon projects (Blitz, Pa-Mine, Sesh, ZeroBreak, Fiber PayLink, Meterline) show strong payments/UX angles. ProofSLA’s differentiator is **funded commercial SLA lifecycle + evidence policy**, not a general wallet. Remaining weakness vs top submissions: incomplete public host + video + interrupted live demo reliability.

## Before clicking submit

- [ ] Outbound liquidity restored and live A–D re-evidenced  
- [ ] Hosted recorded UI URL works without localhost API  
- [ ] Demo video uploaded  
- [ ] README/submission text claim-checked  
- [ ] Team + GTM fields filled  
- [ ] Human reviews terms  
- [ ] No mainnet / no real-value transfers  
