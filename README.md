<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/wordmark-white.svg">
    <img src="apps/web/public/brand/wordmark.svg" alt="ProofSLA" height="56">
  </picture>
</p>

<p align="center"><strong>Performance promises, backed by money.</strong></p>

<p align="center">
  <a href="https://proofsla-chi.vercel.app"><img src="docs/screenshots/01-landing.png" alt="ProofSLA landing page: a funded service commitment" width="900"></a>
</p>

<p align="center">
  <a href="https://proofsla-chi.vercel.app"><strong>Live recorded demo</strong></a> ·
  <a href="https://proofsla-chi.vercel.app/demo">Interactive demo</a> ·
  <a href="docs/submission/VALIDATION.md">Validation</a> ·
  <a href="docs/submission/FIBER_SYSTEM_DESIGN.md">Fiber design</a> ·
  <a href="docs/submission/CKBOOST_LINKS.md">CKBoost link map</a>
</p>

> **Testnet research prototype.** Public CKB testnet only, Fiber Network Node v0.10.1, free faucet assets. Not insurance, not a regulated guarantee, not a licensed financial product, and not production financial infrastructure. The public website replays **recorded** testnet evidence; it cannot start a payment.

## 1. Overview

ProofSLA lets an API vendor **fund a capped rebate before a coverage window** as a Fiber **hold invoice**. If agreed, signed evidence shows a contractual breach inside the decision window, the rebate settles to the buyer. If the window is healthy, the hold is cancelled and the vendor's channel liquidity is released. If the evidence is missing, stale or conflicting, nothing settles.

Monitoring is only an input. The product is the funded commitment lifecycle, and three states are kept apart so one flag never stands for all of them:

| Dimension | Values |
|---|---|
| Commercial commitment | created, funded, active, settled, cancelled, … |
| Evidence verdict | `HEALTHY`, `BREACHED`, `UNKNOWN` |
| Fiber payment | `Open`, `Received`, `Paid`, `Cancelled`, `Expired` |

## 2. Live deployment

**https://proofsla-chi.vercel.app** is a **recorded-evidence** site. It serves sanitized records of past public-testnet runs and exposes no Fiber RPC, no mutation API, no keys and no preimages. A banner on every page says so. A replay is not a newly executed payment.

Checked in a fresh browser context on 18 Dec 2026: 19 routes at desktop and mobile widths, scenarios A–D, no loopback or third-party requests, no non-GET requests, no failed assets, no dev overlays. Details: [VALIDATION.md](docs/submission/VALIDATION.md#1-latest-results-re-run-18-dec-2026).

## 3. Demo video

Not published yet. A local cut exists but has not been uploaded. A public link will be added here when it is.

## 4. The real-world problem

Where AI inference and API vendors publish SLA compensation at all, it is a **service credit applied to future bills**, capped (25–50% of the month's bill in the schedules I read), claimed by the customer inside a short window (24 hours at Baseten, 30 days at Mistral and Google), and measured from the vendor's own records. The buyer has to trust that the vendor will pay. A reviewer in procurement has no way to see that money stands behind the promise. Source terms and dates are in [MARKET_RESEARCH.md](docs/submission/MARKET_RESEARCH.md).

## 5. Value proposition

- **Vendor:** a concrete, checkable commitment for enterprise sales and renewals, with a fixed, pre-funded cap on exposure.
- **Buyer:** a visible `Received` hold before coverage starts, a deterministic payout rule they can inspect, and no claim to file.
- **Honest limit:** the vendor pays a real liquidity cost, because a hold locks outbound channel capacity for its duration.

## 6. Target customers

Head of enterprise sales, sales engineering, or commercial operations at **independent AI inference and API providers** in the US, UK and Western Europe that sell enterprise contracts. Not hyperscalers, not frontier labs, not pay-as-you-go developers. See [BUSINESS_PLAN.md](docs/submission/BUSINESS_PLAN.md).

## 7. Market research

Desk research on 15 providers' public SLA and compensation terms: six publish a tiered credit schedule (five I read directly on the provider's page; Azure's tiers come from secondary sources), one (OpenAI Scale Tier) publishes an SLA without public credit amounts, and the remainder state no public uptime commitment or only quote one for a dedicated enterprise product. The graphic below says "five"; that is the first-hand count. This shows friction in contract text. It does **not** show demand for ProofSLA.

![Market research summary](docs/submission/01-market-research.png)

Full table, sources and limits: [MARKET_RESEARCH.md](docs/submission/MARKET_RESEARCH.md).

## 8. TAM / SAM / SOM (illustrative assumptions)

![TAM SAM SOM](docs/submission/02-tam-sam-som.png)

| | Assumption | Result |
|---|---|---|
| TAM | 3,000 global eligible providers × $6,000/yr | $18M |
| SAM | 500 US, UK and Western European providers × $6,000/yr | $3M |
| SOM | 20 paying providers × $6,000/yr (three-year objective) | $120K |

The provider counts and the $6,000 price are **placeholders, not measurements**. No customer traction is implied.

## 9. Competition and differentiation

| Alternative | Difference |
|---|---|
| Vendor SLA credits | Paid after a claim, as credit, from the vendor's own measurements. ProofSLA funds before the window and pays on signed evidence. |
| Parametric SLA insurance (for example [Parametrix](https://www.parametrixinsurance.com)) | A licensed insurer covers the vendor's exposure. Stronger counterparty and regulation than ProofSLA. ProofSLA is vendor-funded, has no insurer, and is not a substitute. |
| Monitoring and status pages | Evidence only. They move no money. |

## 10. Product-market-fit hypothesis

Independent inference vendors that stall enterprise deals over reliability risk will pay a modest software fee to attach a funded, verifiable rebate to a coverage window, and their buyers will find a visible funded hold more credible than a credit clause. **Untested.** The assumptions and the tests that would check them are in [BUSINESS_PLAN.md §4](docs/submission/BUSINESS_PLAN.md#4-product-market-fit-hypothesis).

## 11. Technical validation

| Check | Result |
|---|---|
| Unit tests | 10 passed (re-run 18 Dec 2026) |
| Public deployment, fresh browser | 0 problems, 19 routes × desktop and mobile, scenarios A–D |
| Failure matrix | 9 of 9 expected outcomes |
| Restart persistence | Settled state and invoice hash survive an API restart; no second payment |
| Live testnet, 13 Dec | Gate, capacity reuse and scripted A–D all pass |
| Live testnet, 14 Dec | A, B and D each pass in different runs; **no single post-fix run has all four**. Three runs failed on starved liquidity. |
| Live judge-demo capture, 15 Dec | A paid, B cancelled, C unresolved `Received`, D replay with no second payment |

![Testnet validation](docs/submission/04-testnet-validation.png)

*The graphic summarizes the 14 Dec audit at `b0c5917`. The later runs, failures and blockers are in [VALIDATION.md](docs/submission/VALIDATION.md), which governs where they differ.*

## 12. Product screenshots

Real captures from the public deployment at 1440×900. Full gallery: [docs/screenshots](docs/screenshots/README.md).

| Funded commitment (Fiber `Received`, evidence `UNKNOWN`) | Signed evidence inspection |
|---|---|
| ![Funded commitment](docs/screenshots/04-funded-commitment.png) | ![Signed evidence](docs/screenshots/06-signed-evidence.png) |
| **Buyer verification (recorded breach)** | **Settlement receipt (receiver-confirmed `Paid`)** |
| ![Buyer verification](docs/screenshots/05-buyer-verification.png) | ![Settlement receipt](docs/screenshots/07-settlement-receipt.png) |

## 13. Onboarding and go-to-market (proposed)

Design-partner pilots with two or three independent inference vendors, sales-engineering led, one funded window per evaluation or renewal. Target onboarding: connect a Fiber node, choose an endpoint and policy, register probe identities, share a buyer verification link. Today the setup is local and operator-run. No outreach has been made. See [BUSINESS_PLAN.md](docs/submission/BUSINESS_PLAN.md).

## 14. Revenue model and sustainability (hypothesis)

A per-vendor software subscription (the $6,000/yr placeholder above), possibly with per-commitment tiers. The rebate is the vendor's money, not ProofSLA revenue, and ProofSLA takes no custody or float. At the SOM scenario the business is small; it is a floor to test, not a growth plan. Pricing and demand are **not validated**.

## 15. Fiber integration and architecture

![Fiber system design](docs/submission/03-fiber-system-design.png)

Native Fiber JSON-RPC, no SDK. Separately keyed **vendor** and **buyer** nodes with separate databases, RPC ports and invoice namespaces:

| Step | Fiber call | ProofSLA rule |
|---|---|---|
| Create | `new_invoice` with a verifier-generated `payment_hash` | The vendor never holds the preimage. Invoice and policy are bound to one commitment. |
| Fund | `send_payment`, then `get_invoice` | **`Open` is not funded.** Only a `Received` readback marks funded. |
| Breach | `settle_invoice` | Preimage released only to a scoped settlement adapter after `BREACHED` inside the decision window. Counts as paid only when the receiver reads `Paid`. |
| Healthy | `cancel_invoice`, then `list_channels` | Capacity is reported restored only if offered TLC clears on readback. |
| Conflict | none | `UNKNOWN` never settles. |
| Lost acknowledgement | `get_invoice`, `get_payment` | Reconcile the original payment; never create a second one. |

Invoice expiry, the application decision deadline and the TLC timelock are three different clocks. Full design, state semantics and limits: [FIBER_SYSTEM_DESIGN.md](docs/submission/FIBER_SYSTEM_DESIGN.md).

## 16. Technical implementation

| Area | Stack |
|---|---|
| Web | Next.js 15.5, TypeScript, Tailwind, a custom "Gradient Tech" component kit |
| API | Python 3.11, FastAPI, Pydantic, SQLite |
| Settlement | Fiber Network Node **v0.10.1** JSON-RPC, public testnet |
| Evidence | Two separately keyed demo probe processes, Ed25519 signatures, deterministic `availability-v1` policy (no LLM) |
| Public host | Vercel, recorded-only (`NEXT_PUBLIC_PROOFSLA_MODE=recorded`) |
| Tests | pytest, a deployment verification script (Playwright), scripted live testnet scenarios |

## 17. Reproducible local setup

Requires Python 3.11, Node 22+, and Fiber v0.10.1 binaries. Windows commands shown, since that is what was used.

**Run the public recorded site locally (no Fiber needed):**

```powershell
cd apps/web
npm ci
$env:NEXT_PUBLIC_PROOFSLA_MODE = 'recorded'
npm run build
npx next start -p 3000      # open http://127.0.0.1:3000/demo
```

**Unit tests:**

```powershell
python -m pip install -r apps/api/requirements.txt pytest
python -m pytest tests/unit -q
```

**Live testnet stack** (needs faucet CKB, two Fiber nodes and a funded channel; see [`docs/fiber-integration.md`](docs/fiber-integration.md)):

```powershell
powershell -File scripts/setup/start-windows-nodes.ps1       # vendor :8227, buyer :8237
cd apps/api; python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
cd apps/web; npm run build; npx next start -p 3000            # live mode: no recorded flag
python scripts/demo/run_e2e.py all                            # needs usable outbound liquidity
```

Start from `.env.example` (and `apps/web/.env.recorded.example` for the recorded site) and never commit `.env` or `secrets/`. Do not expose the local API: it has no authentication.

## 18. Security, trust model and limits

- **Not trustless.** The buyer node keeps `cancel_invoice`. The verifier stores preimages on local disk; compromising it compromises settlement authority.
- **Probes are operator-controlled demonstration processes**, separately keyed but run by one operator. They are not commercially independent monitors.
- **Missing, stale or conflicting evidence never settles** and never counts as healthy.
- **Holds are short** (one-hour invoice expiry by default). Rolling monthly coverage is **proposed, not implemented**.
- **Dispute resolution is proposed, not implemented.**
- **Liquidity is finite.** A hold locks outbound capacity, a paid rebate consumes it, and an unresolved hold starved three runs on 14 Dec.
- **No authentication** on the local API. The public site has no API.
- **Mainnet is disabled** in configuration. Free testnet assets only.
- **Regulatory:** testnet research prototype. Not insurance, not a guarantee, not a licensed financial product.
- Secret scan: 0 hits on the tree and on all 31 prior commits. `npm audit` reports one high and one moderate finding in a `postcss` copy nested in Next.js; the fix needs a major upgrade.

More: [SECURITY_AND_LIMITATIONS.md](SECURITY_AND_LIMITATIONS.md), [docs/JUDGE_FAQ.md](docs/JUDGE_FAQ.md).

## 19. Roadmap

Proposed, in this order: buyer-operated and neutral probes with keys bound into the commitment; authenticated multi-tenant API; rolling monthly coverage with renewal and gap alerts; dispute escalation; customer discovery and design-partner pilots; legal review and a fiat-facing experience. Mainnet only with explicit human approval. Table with states: [BUSINESS_PLAN.md §8](docs/submission/BUSINESS_PLAN.md#8-roadmap).

## 20. Team

Solo founder: **Nishanth** ([@n1shanthb](https://github.com/n1shanthb)). Design, engineering, research and demo production by one person with AI coding assistance. No other team members, advisors or customers are claimed.

## 21. Supporting evidence

| What | Where |
|---|---|
| Testnet run evidence (sanitized RPC and API readbacks) | [`evidence/testnet/`](evidence/testnet/) |
| Audit evidence | [`evidence/audit-20261214/`](evidence/audit-20261214/) |
| Validation record, including failures | [`docs/submission/VALIDATION.md`](docs/submission/VALIDATION.md) |
| Fiber design | [`docs/submission/FIBER_SYSTEM_DESIGN.md`](docs/submission/FIBER_SYSTEM_DESIGN.md) |
| Market research | [`docs/submission/MARKET_RESEARCH.md`](docs/submission/MARKET_RESEARCH.md) |
| Business plan | [`docs/submission/BUSINESS_PLAN.md`](docs/submission/BUSINESS_PLAN.md) |
| Screenshot gallery | [`docs/screenshots/`](docs/screenshots/README.md) |
| CKBoost question map | [`docs/submission/CKBOOST_LINKS.md`](docs/submission/CKBOOST_LINKS.md) |
| Audit reports | [`FINAL_SUBMISSION_AUDIT.md`](FINAL_SUBMISSION_AUDIT.md), [`FIBER_EVIDENCE_REPORT.md`](FIBER_EVIDENCE_REPORT.md) |
| Audited baseline | commit `b0c5917`, tag `audit-20261214` |
| Fiber docs | [fiber.world/docs](https://www.fiber.world/docs), [hold invoices](https://www.fiber.world/docs/concept/payments/hold-invoice) |

## 22. Honest status

What is true today: the funded-commitment lifecycle works end to end on public testnet, with the failures and liquidity limits listed above. What is not: demand, pricing, independent monitoring, monthly coverage, dispute handling, authentication, or any production readiness. The earlier "NOT READY" verdict in [`FINAL_SUBMISSION_AUDIT.md`](FINAL_SUBMISSION_AUDIT.md) is the 14 Dec state, kept as history.
