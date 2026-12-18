# ProofSLA Fiber system design

CKBoost question 13: how ProofSLA uses Fiber, and how the system is put together.

**Scope.** Public CKB **testnet** research prototype on Fiber Network Node **v0.10.1**. Not insurance, not a regulated guarantee, not production financial infrastructure. Mainnet is disabled in code (`assert_testnet_only()`).

![Fiber system design](03-fiber-system-design.png)

*Graphic: prototype architecture. Both signing processes are operator-controlled; buyer-operated or neutral monitoring is not implemented.*

## 1. What ProofSLA uses Fiber for

A vendor promises a capped rebate if a service misses a contractual availability policy. ProofSLA makes that promise **funded before the coverage window starts**: the vendor sends a Fiber payment to the buyer's node against a **hold invoice**. The payment stays conditional on the buyer's node until it is either settled or cancelled. Settlement needs a payment preimage that the vendor does not have.

Fiber features used:

- Hold invoices (`new_invoice` with a caller-supplied `payment_hash`, `settle_invoice`, `cancel_invoice`).
- Payment sending and status readback (`send_payment`, `get_payment`, `get_invoice`).
- Channel and TLC state (`list_channels`: `local_balance`, `offered_tlc_balance`) to check capacity before and after a hold.
- A private one-way vendor → buyer channel.

Methods, params and units were checked against the [Fiber hold-invoice docs](https://www.fiber.world/docs/concept/payments/hold-invoice) and the pinned [v0.10.1 release](https://github.com/nervosnetwork/fiber/releases/tag/v0.10.1). Calls go over native JSON-RPC (`apps/api/app/fiber_client.py`); no SDK is used. Amounts are shannons (1 CKB = 10⁸ shannons).

## 2. Architecture

```mermaid
flowchart LR
  subgraph VS["Vendor side"]
    VN["Vendor Fiber node<br/>RPC 8227, own DB and key"]
  end
  subgraph OP["Operator machine (private)"]
    API["ProofSLA API<br/>FastAPI + SQLite"]
    VER["Deterministic verifier<br/>availability-v1"]
    PS["Preimage store<br/>secrets dir, gitignored"]
    PA["probe-a<br/>Ed25519 key A"]
    PB["probe-b<br/>Ed25519 key B"]
    EP["Controlled demo endpoint<br/>port 8100"]
  end
  subgraph BS["Buyer side"]
    BN["Buyer Fiber node<br/>RPC 8237, own DB and key"]
  end
  WEB["Next.js web app"]

  PA -->|"signed observations"| API
  PB -->|"signed observations"| API
  PA -.->|"HTTP checks"| EP
  PB -.->|"HTTP checks"| EP
  API --> VER
  VER --- PS
  API -->|"new_invoice, send_payment"| VN
  VN -->|"hold payment over channel"| BN
  API -->|"get_invoice readback"| BN
  VER -->|"BREACHED only: scoped release"| API
  API -->|"settle_invoice"| BN
  WEB --> API
```

Boundaries that matter:

| Component | Holds | Does not hold |
|---|---|---|
| Vendor node | Vendor channel funds, vendor key | The preimage |
| Buyer node | Receiving side of the channel, buyer key, `cancel_invoice` capability | The preimage until a valid breach |
| Verifier / preimage store | One unique preimage per commitment | General wallet keys |
| Probes | Their own Ed25519 signing key | Fiber keys, preimages |
| Public web host | Sanitized recorded JSON | Any key, RPC endpoint, preimage, or mutation API |

## 3. Vendor and buyer node configuration

| Setting | Value used |
|---|---|
| Runtime | Fiber Network Node v0.10.1, Windows native build |
| Network | Public CKB testnet (`FIBER_CHAIN=testnet`, currency `Fibt`) |
| Vendor RPC | `127.0.0.1:8227`, separate DB, separate key |
| Buyer RPC | `127.0.0.1:8237`, separate DB, separate key |
| Vendor pubkey | `0391c80d5ae7ee2e58789c95c243680e74c8c0b74dc757ef8c543f0fb14a9ba6e4` |
| Buyer pubkey | `037ead909ac9442f776bc168107bce92c3d8c99ee088c20eb1a82402103388a1df` |
| Channel | Private one-way (`is_public: false`). Vendor `local_balance` 400 CKB, buyer `remote_balance` 0 at `ChannelReady`. |
| Primary channel | `0x750e35d92dfc1a1ef2720fa71a299a50b9e4919ebe20b51c98ef340aa9f48544`, `ChannelReady` |
| Funding output | [`0x34d8f088…ddbbc:0`](https://pudge.explorer.nervos.org/transaction/0x34d8f088bc0b5e29b4a441655ac9102baae9a3bb2ddac5e70631c4014d9ddbbc) |
| Demo rebate | 1 CKB (`0x5f5e100` shannons) per commitment |
| Assets | Faucet testnet CKB only |

Operational notes are in [`docs/fiber-integration.md`](../fiber-integration.md). Node templates and start scripts: [`infra/fiber/testnet-config.template.yml`](../../infra/fiber/testnet-config.template.yml), [`scripts/setup/`](../../scripts/setup/). Node keys, passwords and data directories are gitignored.

Config guards: the API refuses to start against a non-testnet network, and the web app and API reject cross-network configuration. Vendor and buyer have separate RPC ports, databases and invoice namespaces.

## 4. Conditional hold invoice lifecycle

1. **Create.** The verifier generates a unique preimage for the commitment and keeps it in the preimage store. The API creates the invoice on the buyer node with only the preimage hash (`new_invoice` with `payment_hash`). The invoice hash and the policy are bound to the commitment id, so an invoice cannot be reused for another commitment.
2. **Send.** The vendor node calls `send_payment` for the invoice.
3. **Read back.** The API polls `get_invoice` on the buyer node. Only a `Received` readback moves the commitment to `FUNDED`.
4. **Activate.** Coverage starts. Probes run and sign observations.
5. **Decide.** The verifier computes a verdict from the signed observations.
6. **Resolve.** One of three paths:
   - `BREACHED` inside the decision window: the verifier releases the preimage to the scoped settlement adapter, which calls `settle_invoice`. The commitment is `SETTLED` only after the buyer node reports `Paid`.
   - `HEALTHY`: the hold is cancelled with `cancel_invoice`. The API then reads channel state and only reports capacity restored if offered TLC cleared.
   - `UNKNOWN`: nothing is settled and nothing is cancelled as a "success". After the decision deadline an explicit `cleanup-expired-hold` call can cancel the hold; that is expiry cleanup, not a healthy verdict.

State diagram: [`docs/state-transitions.md`](../state-transitions.md).

## 5. Open, Received, Paid, Cancelled

| Fiber invoice state | Meaning in ProofSLA | What the UI may claim |
|---|---|---|
| `Open` | Invoice exists. Nothing is reserved. | "Invoice exists. Not funded." Never "funded coverage". |
| `Received` | The buyer node holds the conditional payment. | "Funded hold" (needs the bound-field checks too). Not a completed payout. |
| `Paid` | Settlement completed. The receiver confirms. | "Rebate paid" only with commercial `SETTLED` and receiver `Paid`. |
| `Cancelled` | The invoice was cancelled. | "Hold cancelled". Capacity is restored only when offered TLC reads back as cleared. |
| `Expired` | The invoice expired before it was resolved. | Never treated as paid or as a healthy outcome. |

Three clocks stay separate: Fiber **invoice expiry** (default 3600 s here), the **TLC timelock** (observed node `tlc_expiry_delta` ≈ 4 h), and the application **decision deadline** stored on the commitment. An application timeout does not by itself free capacity; cancel does, and the cancel is verified by readback.

## 6. Signed monitoring evidence

- Two probe processes, `probe-a` and `probe-b`, each with its own Ed25519 key.
- Each observation is signed over a canonical JSON message of `probe_id`, `commitment_id`, `endpoint_id`, `observed_at`, `response_status`, `latency_ms` and `observation_id` (`observation_message` in `crypto_util.py`). The API rejects invalid signatures and unexpected probe identities (failure-matrix case `invalid_signature_rejected`).
- The recorded 15 Dec capture includes the signatures and public keys; open [the verification page](https://proofsla-chi.vercel.app/app/verification/4ec59686-af4f-4d40-9f48-2abdd97ec874) or [`scenarios.json`](../../apps/web/public/recorded/capture-20261215T061041Z/scenarios.json).

**Limitation.** Both probes are demo processes run by the same operator against a controlled endpoint. Signatures prove who signed; they do not make the monitors commercially independent. Buyer-operated or neutral probes are proposed, not built ([`docs/JUDGE_FAQ.md`](../JUDGE_FAQ.md) §1).

## 7. Deterministic verification

Policy `availability-v1` ([`apps/api/app/policy.py`](../../apps/api/app/policy.py)) is plain code with no model in the loop:

Defaults (`apps/api/app/config.py`): 2 required samples per probe, breach threshold HTTP status ≥ 500, evidence max age 120 s. Observations for another commitment or endpoint, from an unexpected probe, outside the coverage window or stale are discarded and recorded as reasons.

| Verdict | Condition |
|---|---|
| `BREACHED` | Every expected probe has the required number of fresh in-window samples, and each probe's latest samples are all ≥ 500. |
| `HEALTHY` | Every expected probe has the required samples and no probe is in breach. |
| `UNKNOWN` | Anything else: probes disagree, a probe is missing or has too few samples, evidence is stale, or coverage has not started. |

Missing evidence can never produce `HEALTHY`. Unit tests cover breach, healthy, disagreement, stale, missing and wrong-commitment/endpoint cases ([`tests/unit/test_policy.py`](../../tests/unit/test_policy.py)).

## 8. Outcomes

| Outcome | Verdict | Fiber result | Recorded example |
|---|---|---|---|
| Breach | `BREACHED` | `Received` → `Paid`, receiver confirms | Scenario A |
| Healthy | `HEALTHY` | `Received` → `Cancelled`; in the 13 Dec run offered TLC went 1 CKB → 0 | Scenario B |
| Conflict | `UNKNOWN` | Stays `Received`. Settle is rejected. | Scenario C |
| Replay | `BREACHED` | Second settle request returns `already_paid`; `second_payment_created=false` | Scenario D |

## 9. Restart recovery and replay protection

- Commitment state, invoice hash, observations and events live in SQLite. After an API restart, the same commitment reads back `SETTLED` / `PAID`, the same invoice hash, and a reconcile that reports `second_payment_created=false` ([`restart-persistence.json`](../../evidence/audit-20261214/restart-persistence.json)).
- A settle request first reads the invoice back from Fiber. If it is already `Paid`, the API returns `already_paid` and sends nothing.
- Lost acknowledgement: reconcile uses the original invoice hash and payment hash. It never creates a second payment. If the state cannot be resolved it stays `UNRESOLVED`.
- A per-commitment `settlement_lock` flag in SQLite blocks a concurrent second settle. This is adequate for a single-process demo, not a distributed lock.
- Preimages are stored per commitment under `secrets/preimages/` (gitignored, mode 0600 where the OS supports it) and are never logged or exported.

## 10. Funding references and sanitized payment evidence

| Evidence | Location |
|---|---|
| Technical gate: hold → Received → settle → Paid; separate hold → Received → cancel → capacity restored; lost-ack reconcile | [`evidence/testnet/gate-20261213T133444Z/`](../../evidence/testnet/gate-20261213T133444Z/) |
| Capacity reuse after cancel | [`evidence/testnet/strengthen-20261213T142514Z/`](../../evidence/testnet/strengthen-20261213T142514Z/) |
| Scripted A–D, all PASS | [`evidence/testnet/e2e-20261213T143216Z/`](../../evidence/testnet/e2e-20261213T143216Z/) |
| Later runs, including failures | [`evidence/testnet/e2e-20261214T060430Z/`](../../evidence/testnet/e2e-20261214T060430Z/), [`…T060607Z`](../../evidence/testnet/e2e-20261214T060607Z/) |
| Live judge-demo capture A–D, signed observations | [`apps/web/public/recorded/capture-20261215T061041Z/scenarios.json`](../../apps/web/public/recorded/capture-20261215T061041Z/scenarios.json) |
| Channel funding transaction | [Explorer](https://pudge.explorer.nervos.org/transaction/0x34d8f088bc0b5e29b4a441655ac9102baae9a3bb2ddac5e70631c4014d9ddbbc) |

Preimages are redacted from committed evidence. RPC dumps were sanitized before commit. Payment hashes, invoice hashes, public keys and channel ids are public identifiers and are kept.

![Technical validation](04-testnet-validation.png)

*Graphic: summary of the audit reports at baseline `b0c5917` (docs update `010753c`). It is not an independent rerun. A later live capture on 15 Dec is described in [VALIDATION.md](VALIDATION.md).*

## 11. Technical limitations

- **Not trustless.** The buyer (recipient) node keeps `cancel_invoice`. The verifier holds preimages on its local disk. Compromise of either breaks the guarantee.
- **Short holds.** A hold is bounded by invoice expiry and TLC expiry (hours here). A long SLA is **not** backed by one short hold. Rolling renewal for monthly coverage is proposed, not implemented, and a failed renewal is a coverage gap.
- **Liquidity.** A hold reserves outbound channel liquidity for its duration. A paid rebate consumes outbound capacity; nothing replenishes it automatically. After a cancel, a payment can stay in flight until its TLC times out, so capacity may not return immediately.
- **Unresolved holds block liquidity.** `UNKNOWN` leaves a `Received` hold in place until cleanup. This blocked fresh live runs on 14 Dec ([VALIDATION.md](VALIDATION.md)).
- **No authentication** on the local API. It must not be exposed publicly. The public Vercel site serves recorded files only.
- **Probes are operator-controlled.** See §6.
- **Testnet only.** Free faucet CKB. No real-value settlement.
