# ProofSLA — Agent Instructions

Authoritative project invariants for all Cursor/agent sessions. Treat the product specification as binding; this file preserves the non-negotiables.

## Product

- **Name:** ProofSLA
- **Tagline:** Performance promises, backed by money.
- **Category:** Enterprise commercial trust infrastructure.
- **MVP market:** Independent AI inference / API providers (US, UK, Western Europe).
- **Customer:** Head of enterprise sales / sales engineering / commercial ops.

ProofSLA lets a provider fund a capped rebate as a Fiber hold invoice before a coverage window. Independently verified contractual breach → buyer settlement. Healthy window → cancel hold and restore payer capacity.

## What this is NOT

Do not build: uptime dashboards, wallets, payment gateways, insurance products, escrow marketplaces, staking platforms, AI chatbots, generic smart-contract platforms, or multi-chain payment systems.

Monitoring is an evidence input only. The product is the funded commitment lifecycle.

## Fiber / network invariants

- **Mandatory environment:** public CKB **testnet** only until explicitly approved otherwise.
- Prefer stable **Fiber v0.10.1**. Do not adopt RCs without documented necessity.
- Use native Fiber JSON-RPC. Verify methods, params, and units against official docs and pinned source — never invent SDKs/RPCs.
- Separately keyed **vendor** and **buyer** nodes; separate DBs, RPC ports, invoice namespaces, evidence stores.
- Reject cross-network config mismatches. Mainnet remains disabled in app config.
- Invoice states: **Open ≠ funded**. Display funded coverage only after **Received** (and bound field validation).
- Invoice expiry ≠ application decision deadline ≠ TLC timelock. Do not assume app timeout restores capacity — **cancel** and verify capacity restoration.
- Paid rebates consume outbound liquidity; do not assume auto-replenish.
- Never claim a long SLA window is fully backed by one short hold.
- Free testnet assets only. No CKB purchases, real-value transfers, or mainnet channels without explicit human approval.

## Architecture

Modular monolith:

| Area | Stack |
|------|--------|
| Web | Next.js, TypeScript, Tailwind, shadcn/ui |
| API | Python, FastAPI, Pydantic, SQLite + migrations |
| Fiber | Native JSON-RPC settlement adapter with sender/receiver readbacks |
| Evidence | Two separately keyed probe processes, Ed25519 signatures, deterministic verifier |
| Infra | Docker Compose where practical; env-based config; structured logs |
| Tests | Pytest, API integration, Playwright critical paths, real testnet integration |

No LLM for contractual breach determination.

## Commitment model

Versioned commitment fields: id, vendor, buyer, endpoint, service/model, coverage start/end, decision deadline, fixed rebate, asset/network, policy version, expected probe identities, invoice hash, funding status, evidence verdict, settlement status, timestamps.

Separate state dimensions (never collapse to one boolean):

1. Commercial commitment lifecycle
2. Evidence verdict (`HEALTHY` | `BREACHED` | `UNKNOWN`)
3. Fiber payment lifecycle (`Open` / `Received` / `Paid` / `Cancelled` / `Expired`)

Bind policy + invoice identifiers to prevent reuse across commitments.

## Evidence & settlement

- Controlled demo endpoint only — never induce outages against third parties.
- Two probes with separate signing keys; disclose they are demo processes, not independent commercial monitors.
- Conflicting / stale / incomplete / invalid evidence → never settle.
- Verifier generates unique preimage per commitment; vendor does not control it; buyer does not initially possess it.
- Release preimage only to a scoped buyer settlement adapter after valid `BREACHED` within the decision window.
- Verifier must not hold general-purpose wallet keys.
- Document trust assumption: recipient node retains `cancel_invoice` capability. Architecture is **not** trustless.
- Lost acknowledgement: reconcile original invoice/payment; never auto-create a second payment; preserve uncertainty if unsettled.
- Persistence must prevent duplicate settlement across restarts. Never log settlement secrets.

## Product UX

Enterprise SaaS / premium B2B fintech — not a crypto hackathon dashboard. First meaningful screen = funded service commitment. Buyer sees funded status from real Fiber Received/Paid readbacks. Judge demo mode must drive live + explicitly labeled recorded/replay paths.

## Engineering non-negotiables

- Independent new codebase (no Nalvis / NexOps reuse).
- Real testnet evidence; no fabricated measurements; no mocked payments presented as real.
- No hardcoded success status; no secrets in Git.
- No unauthorized purchases, outreach, publishing, or production deployment.
- Stop at operations requiring real funds, credentials, external authorization, or irreversible actions — report the blocker precisely.
- Do not silently switch to local simulation and describe it as public testnet. Local harnesses must be labeled.

## Day-order priority

1. Fiber technical gate (nodes, channel, hold settle, cancel + capacity restore) with sanitized evidence.
2. Correctness engine (commitments, probes, verifier, settlement, reconciliation).
3. Product UI wired to real backend.
4. Reliability matrix, docs, demo narrative — no major new features late.

## Mandatory Fiber gate checklist

Obtain faucet CKB → configure two nodes → fund & verify channel → hold invoice → send → verify Received → settle → verify Paid both sides → separate hold → Received → cancel → verify restored payer capacity → lost-ack reconciliation. Persist sanitized RPC responses under `evidence/testnet/`.

## Regulatory

Testnet research prototype only. Not insurance, not a regulated guarantee, not production financial infrastructure.
