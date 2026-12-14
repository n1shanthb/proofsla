# Fiber integration notes

Pinned runtime: **Fiber Network Node v0.10.1**.

## Public testnet gate (2026-12-13)

Passed. Evidence: `evidence/testnet/gate-20261213T133444Z/`.

| Check | Result |
|-------|--------|
| Separately keyed vendor/buyer nodes | Pass |
| Faucet-funded testnet CKB | Pass (10,000 CKB each) |
| Private one-way channel `ChannelReady` | Pass |
| On-chain funding outpoint | `0x34d8f088…ddbbc:0` |
| Hold invoice Open ≠ funded | Pass |
| Received before settle | Pass |
| Settle → Paid + payer Success | Pass |
| Cancel → offered TLC cleared | Pass |
| Duplicate settle rejected | Pass (`Invoice is already paid`) |

## Operational notes

- One-way channels must set `public: false`.
- `FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=0` **disables** auto-accept; use `10000000000` (100 CKB) minimum.
- Usable capacity while held = `local_balance` with non-zero `offered_tlc_balance`; cancel clears offered TLC.
- Never display funded coverage on invoice `Open` alone.
- Host path used for gate: Windows native `infra/fiber/winbin` + `scripts/setup/start-windows-nodes.ps1` (WSL hung mid-session).

## Hold expiry vs TLC timelock vs app deadlines

Pinned against Fiber v0.10.1 hold-invoice docs ([Hold Invoice](https://www.fiber.world/docs/concept/payments/hold-invoice), [Invoice API](https://www.fiber.world/docs/api-reference/payments/invoice)):

| Clock | Role | ProofSLA today |
|---|---|---|
| Invoice `expiry` | Validity of the invoice (seconds) | Default **`0xe10` = 3600 s (1 hour)** in `FiberClient.new_hold_invoice` |
| Hold while `Received` | Bounded by **earlier of** invoice expiry deadline and TLC expiry | Settle, cancel, or Fiber timeout releases |
| `final_expiry_delta` | Final-hop TLC timeout (ms); min ~160 min, max 14 days | Omitted → node default minimum |
| Node `tlc_expiry_delta` | Observed `0xdbba00` (~4 h) on our testnet nodes | Channel parameter; not a monthly SLA |
| Commitment `decision_deadline` | Application authorization window for BREACHED settle | Independent of invoice expiry; must not be conflated |

**Cancel ≠ immediate capacity restore.** Invoice may be `Cancelled` while vendor payment remains Inflight/Committed until TLC timelock (see audit `tlc-root-cause.json`).

### Rolling monthly coverage (proposed only)

A month-long commercial SLA would be a **sequence of funded windows**, each with its own hold sized and timed for that window + decision interval. Automatic renewal is **not implemented**. A failed renewal is a **coverage gap** — never claim continuous backing from a prior short hold.

See `docs/JUDGE_FAQ.md` §2.

## Trust assumptions

- Verifier holds settlement preimages; buyer node can still `cancel_invoice`.
- Architecture is **not** trustless.
- Demo probe keys are operator-controlled; cryptographic authenticity ≠ organizational independence (`docs/JUDGE_FAQ.md` §1).
