# ProofSLA business plan

CKBoost reference for customer, value, go-to-market and revenue questions.

**Status of everything below.** These are hypotheses from desk research and the shape of the prototype. No customer has been interviewed, no pilot exists, and no price has been tested. The product is a **public CKB testnet research prototype**. It is not insurance, not a licensed financial product, and not production financial infrastructure.

## 1. Customer profile

| | |
|---|---|
| Buyer of the software | Head of enterprise sales, sales engineering, or commercial operations at an independent AI inference or API provider |
| Company | Sells enterprise contracts (annual or monthly commits) to businesses; sits in the US, UK or Western Europe; has a stated uptime target; is not a hyperscaler |
| Counterparty | The vendor's enterprise customer, whose procurement or engineering team asks what happens if the API is down |
| Trigger | A procurement or security review asks for a firmer SLA than "credits on request", or an enterprise deal stalls on reliability risk |
| Not the customer | End developers on pay-as-you-go plans; hyperscalers; frontier labs |

## 2. Problem and value proposition

**Problem (from published terms, see [MARKET_RESEARCH.md](MARKET_RESEARCH.md)).** Where vendors publish SLA compensation at all, it is a service credit applied to future bills, capped, claimed by the customer within a short window (24 hours at Baseten, 30 days at Mistral and Google), and measured by the vendor's own records. The buyer must trust that the vendor will pay.

**Promise.** Performance promises, backed by money. Before a coverage window, the vendor funds a capped rebate as a Fiber hold invoice. The buyer can see the hold as `Received`. If agreed evidence shows a breach inside the decision window, the rebate settles. If the window is healthy, the hold is cancelled and the vendor's liquidity is released.

**What the vendor gets (hypothesis):** a concrete, checkable commitment to show in an enterprise sales process, with no change to its existing contract template, plus a cap on exposure (the rebate is fixed and pre-funded).

**What the buyer gets (hypothesis):** evidence that the money is reserved, a deterministic and inspectable rule for payout, and no claim to file.

**What it does not do:** it does not guarantee uptime, replace the contract, cover long windows with one short hold, or resolve disputes (see §8).

## 3. Competitors and alternatives

See [MARKET_RESEARCH.md §3](MARKET_RESEARCH.md). In short: vendor credit schedules (status quo), bespoke order-form SLAs, and Parametrix-style parametric SLA insurance, which covers the vendor's exposure through a licensed insurer. ProofSLA differs by being vendor-funded, pre-funded on a payment channel, and open to inspection. It is weaker than insurance on counterparty strength and regulatory standing, and is not a substitute for it.

## 4. Product-market fit hypothesis

> Independent inference vendors that lose or stall enterprise deals over reliability risk will pay a modest software fee to attach a funded, verifiable rebate to a coverage window, and their buyers will treat a visible funded hold as more credible than a credit clause.

What would have to be true, and is **not yet tested**:

1. Vendors will lock real liquidity (a hold per window) for credibility. The cost is real: see the liquidity limits in [VALIDATION.md §7](VALIDATION.md).
2. Buyers care about pre-funding enough to change vendor choice or deal terms.
3. Both sides will accept probe evidence and a deterministic policy. The demo probes are operator-controlled; buyer-operated or neutral probes are required before this is credible.
4. Procurement, legal and finance accept a CKB/Fiber settlement rail, or a fiat-facing front end that hides it. Neither is built.
5. Rebates small enough to be affordable are large enough to matter.

Suggested tests before any build-out: 10–15 customer discovery calls with enterprise sales leads at inference vendors; a priced waitlist; one design-partner pilot on testnet with real vendor and buyer probes.

## 5. Go-to-market (proposed, none executed)

1. **Design partners.** Find 2–3 independent inference vendors with an enterprise motion; offer a free testnet pilot against a controlled endpoint. No outreach has been made.
2. **Wedge motion.** Sales-engineering led. The unit of sale is one commitment, funded before a defined window, shown during an enterprise evaluation or renewal.
3. **Proof assets.** Public recorded demo, the evidence folders and this repository.
4. **Channel.** Sales-engineering and revenue-operations communities, and the CKB / Fiber ecosystem for infrastructure partners.
5. **Onboarding (target):** the vendor connects a Fiber node, picks an endpoint and policy, and registers probe identities; the buyer gets a verification link. Today this is a local operator-run setup.

## 6. Revenue model (hypothesis)

| Stream | Basis | Status |
|---|---|---|
| Software subscription | Per vendor, per year. $6,000 per year is a placeholder used in the sizing scenario. | Unvalidated |
| Per-commitment or volume tier | Fee per funded window above an included number | Idea only |
| Hosted neutral attestation (later) | Fee for operating a neutral probe | Not built |

ProofSLA's revenue is the software fee. The rebate is the vendor's money, and it is not ProofSLA revenue. ProofSLA takes no float or custody, and does not earn on the rebate. Sizing, with all inputs marked as assumptions: [TAM / SAM / SOM](MARKET_RESEARCH.md#5-sizing-scenario-tam--sam--som) ($18M / $3M / $120K).

**Sustainability.** At the SOM scenario (20 providers, $120K per year) the business would fund roughly one person plus infrastructure, not a team. That is a floor to test, not a plan to scale. A larger outcome would need higher price points, usage-based fees, or the later products listed in §8.

## 7. Operating costs (categories, no estimates)

Costs I have not priced. Listed so they are not forgotten:

- Hosting and monitoring infrastructure, including independently operated probes
- Fiber node operation and channel management; on mainnet, on-chain fees and locked capital
- Security review and key management, which the prototype does not yet have (see §9)
- Legal and regulatory review of the product's classification in each market. Today there is no such review.
- Sales and customer support

The prototype itself ran on a developer machine, free testnet CKB and free-tier hosting.

## 8. Roadmap

Proposed. Nothing in these rows is implemented unless marked.

| Stage | Item | State |
|---|---|---|
| Done | Funded commitment lifecycle on testnet: hold → Received → settle or cancel, with deterministic verification and restart-safe settlement | Built, tested (see [VALIDATION.md](VALIDATION.md)) |
| Done | Recorded public site and judge demo | Built |
| Next | Buyer-operated and neutral probes, with keys bound into the commitment | Proposed |
| Next | Authenticated API and multi-tenant accounts | Proposed |
| Next | Rolling monthly coverage as a sequence of funded windows, with explicit renewal and gap alerting | Proposed. Not implemented. |
| Next | Dispute escalation and neutral arbitration | Proposed. Not implemented. |
| Later | Customer discovery and design-partner pilots | Not started |
| Later | Fiat-facing experience, mainnet review, and legal analysis | Not started. Mainnet disabled. |

## 9. Commercial and technical risks

- **Demand is unproven.** The central risk. No evidence yet that vendors or buyers want this.
- **Liquidity cost.** Funded holds lock capital. Small vendors may not want this, and unresolved holds can starve later windows (as they did in the 14 Dec runs).
- **Trust assumptions.** Not trustless: the buyer node can cancel, the verifier holds preimages, probes are operator-controlled today.
- **Short holds.** One hold covers a short window. Monthly coverage needs renewals; a missed renewal is a gap.
- **Regulatory.** A pre-funded, evidence-triggered payment could be classified as insurance, a guarantee or a payment service in some jurisdictions. Not analyzed.
- **Rail adoption.** Enterprises must accept CKB/Fiber, or ProofSLA must hide it, which is not built.
- **Incumbents.** Vendors can improve their own credit terms. Parametrix-style insurers have capital and licenses.
- **Evidence disputes.** Without independent probes and an escalation path, a buyer has no recourse beyond the deterministic policy.
