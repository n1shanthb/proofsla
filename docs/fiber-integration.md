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

## Trust assumptions

- Verifier holds settlement preimages; buyer node can still `cancel_invoice`.
- Architecture is **not** trustless.
