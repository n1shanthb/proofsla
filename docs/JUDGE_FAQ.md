# ProofSLA — Judge FAQ (critical objections)

This FAQ answers anticipated judging questions. **Implemented** behavior is separated from **proposed** future work. No untested financial mechanisms are claimed as shipped.

---

## 1. Probe independence

### Who controls the demonstration signing keys today?

| Key material | Controller in this prototype | Storage |
|---|---|---|
| `probe-a` / `probe-b` Ed25519 signing keys | The **same demo operator** who runs ProofSLA locally | `secrets/probes/*.ed25519` (gitignored) |
| Verifier settlement preimages | Demo operator / verifier process | `secrets/preimages/` (gitignored) |
| Vendor / buyer Fiber node keys | Demo operator (separately keyed nodes) | `secrets/` + Fiber data dirs |

The two probes are **separate processes with distinct keypairs**. They are **not** independent commercial monitoring organizations. Landing, verification UI, and README state this explicitly.

### Cryptographic authenticity ≠ organizational independence

- **Authenticity (implemented):** each observation carries an Ed25519 signature over a canonical message bound to `commitment_id`, `endpoint_id`, timestamps, and status. The verifier rejects invalid signatures and unexpected probe identities (`apps/api/app/commitments.py` ingest path).
- **Independence (not claimed today):** organizational independence requires keys held by the buyer and/or a neutral third party that the vendor cannot unilaterally instruct to fake “healthy” evidence.

Judges should treat the current dual-probe setup as a **demonstration of the evidence interface**, not as production-grade multi-party attestation.

### Proposed production architecture (not implemented)

1. **Buyer-operated probe** — buyer runs (or designates) a probe whose pubkey is bound into the commitment at creation; vendor cannot re-key it without a new commitment.
2. **Neutral third-party probe** — optional commercial monitor or ProofSLA-operated attestation service with disclosed SLA and keys outside the vendor’s host.
3. **Policy threshold** — e.g. BREACHED only when both buyer and neutral probes agree; disagreement → `UNKNOWN` (already the MVP pattern for conflict).
4. **Key ceremony** — pubkeys published in the commitment record; rotation requires explicit amendment.

### Missing evidence cannot mean HEALTHY

`availability-v1` (`apps/api/app/policy.py`):

- Insufficient samples per expected probe → **`UNKNOWN`**
- Stale / wrong commitment / wrong endpoint → discarded; may yield **`UNKNOWN`**
- Probe disagreement → **`UNKNOWN`**
- **`HEALTHY` only** when every required probe has enough fresh in-window samples and **none** meet the breach threshold
- **`BREACHED` only** when every required probe meets the breach threshold

Settlement (`authorize_settlement`) requires verdict **`BREACHED`**. `UNKNOWN` and `HEALTHY` cannot authorize payout. Unit tests in `tests/unit/test_policy.py` cover missing/conflict/stale → UNKNOWN.

---

## 2. Fiber hold expiry and monthly SLAs

### What Fiber v0.10.1 actually constrains

From Fiber hold-invoice docs and invoice API (pinned **v0.10.1**):

| Constraint | Meaning | ProofSLA usage today |
|---|---|---|
| Invoice `expiry` | Seconds after invoice timestamp; Open can become Expired | Default `0xe10` = **3600 s (1 hour)** in `fiber_client.new_hold_invoice` |
| Hold duration while Received | Bounded by **min(invoice expiry deadline, TLC expiry)** | Fiber holds TLC until settle, cancel, or timeout |
| `final_expiry_delta` | Final-hop TLC timeout (ms); min ~160 minutes, max 14 days | Omitted → Fiber default minimum (~160 min) |
| Node `tlc_expiry_delta` | Observed on our nodes as `0xdbba00` ≈ **4 hours** | Channel/routing related; not a monthly window |

**Invoice expiry ≠ application decision deadline ≠ TLC timelock.** ProofSLA keeps a separate `decision_deadline` on the commitment. App timeout does not restore capacity — cancel (or Fiber expiry) must clear offered TLC; Inflight may remain until TLC timelock (observed in audit).

### Rolling funded coverage for monthly SLAs (proposed, not implemented)

A calendar-month commercial SLA would be expressed as a **sequence of funded coverage windows**, each with:

1. Its own Fiber hold sized to that window’s capped rebate  
2. Invoice / TLC parameters long enough to cover the window **plus** the decision interval  
3. Explicit **renewal**: before window *N* ends, fund window *N+1* hold; only mark continuous coverage after Received readback  

**Not implemented:** automatic renewal, seamless month-long single hold, or UI for renewal workflows.

### Renewal failures and coverage gaps (documented risks)

| Failure | Effect |
|---|---|
| Renewal fund fails (liquidity / offered TLC stuck) | Gap: next window not FUNDED; must not claim continuous coverage |
| Invoice expires while Received | Fiber may release hold; commercial state must reconcile to EXPIRED/UNRESOLVED — never treat as Paid |
| Decision deadline passes without BREACHED | No settlement; cleanup via post-deadline cancel path |
| Cancel requested but TLC Inflight | Capacity not reusable until timelock — do not assume restore |

Claiming a long SLA is fully backed by one short hold is **forbidden** by product rules and this FAQ.

---

## 3. Commercial incentives

### Lead claim (accurate)

ProofSLA enables vendors to offer **independently verifiable, upfront funded rebates** using conditional Fiber payments — so enterprise buyers see money reserved before coverage, and compensation follows agreed evidence plus receiver **Paid** readback.

### Why vendors would adopt this

- Win RFPs that reject discretionary “best effort” credits  
- Differentiate against Parametrix-style / fiat prefunded refunds / Lightning hold patterns by showing **machine-checkable funding + deterministic evidence** on Fiber  
- Make sales engineering demos concrete: funded → breach → Paid  

### Liquidity cost (explicit)

Funding a hold **locks outbound channel liquidity** for the coverage + decision window (and possibly until TLC expiry after cancel). That is a real cost: opportunity cost of capital, channel management, and failed renewals. ProofSLA does not hide this.

### Pricing

**No public $699/month or validated ARR** appears in product UI or README. Any historical research numbers are **unvalidated hypotheses** and must not be presented as pricing.

---

## 4. Dispute resolution

### Implemented today

| Verdict | Settlement | Cancel (healthy path) | Meaning |
|---|---|---|---|
| `BREACHED` | Allowed if within decision deadline + Received hold | Blocked | Qualifying failure |
| `HEALTHY` | Blocked | Allowed | Sufficient agreeing healthy evidence |
| `UNKNOWN` | **Blocked** | **Blocked** (leave unresolved) | Incomplete, conflicting, or stale evidence |

`UNKNOWN` does **not** authorize settlement and does **not** imply successful SLA fulfillment. After `decision_deadline`, `cleanup-expired-hold` may cancel an unresolved hold — that is **expiry cleanup**, not a healthy success certificate.

### Proposed escalation (future, not implemented)

1. **Buyer escalation ticket** bound to commitment id + invoice hash + stored observations  
2. **Neutral dispute panel** (human or designated arbiter) reviews evidence package  
3. Outcomes: amend verdict under a new policy version, extend decision deadline via **new** funded hold, or confirm cleanup  
4. Interaction with Fiber: cannot invent Paid without preimage; cannot ignore TLC/invoice expiry — any extension requires a **new** hold window  

Until that exists, unresolved holds remain `UNKNOWN` / `UNRESOLVED` and must not be marketed as “SLA met.”

---

## Recording and hosting priority

1. Record the **genuine local testnet** demo (`docs/DEMO_RECORDING_SCRIPT.md`)  
2. Deploy **recorded-only** public UI (`docs/HOSTED_RECORDED_DEPLOY.md`) after approval  
3. Keep mutation API and Fiber RPC off the public internet (`docs/MUTATION_API_ISOLATION.md`)
