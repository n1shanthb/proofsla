# ProofSLA — Fiber Evidence Report

**Network:** public CKB testnet only  
**Fiber version:** 0.10.1  
**Topology:** direct private one-way channel vendor → buyer  
**Audit date:** 2026-12-14

## Identities (public identifiers only)

| Role | Node | RPC (local) | Notes |
|---|---|---|---|
| Vendor | separate keyed Windows fnn | `127.0.0.1:8227` | pubkey prefix `0391c80d…` |
| Buyer | separate keyed Windows fnn | `127.0.0.1:8237` | pubkey prefix `037ead90…` |

Mainnet disabled in `Settings.proofsla_mainnet_enabled` / `assert_testnet_only()`.

## Channel

- Channel id (vendor view): `0x750e35d92dfc1a1ef2720fa71a299a50b9e4919ebe20b51c98ef340aa9f48544`
- Prior funding outpoint recorded in gate evidence under `evidence/testnet/gate-20261213T133444Z/`
- State at audit: `ChannelReady`
- `local_balance`: `0x938580c00` (≈396 CKB) — **not** spendable outbound while offered TLC stuck
- `offered_tlc_balance`: `0x5f5e100` (100_000_000 shannons) — blocks new sends

## Semantics verified in code + prior evidence

| Invariant | Status |
|---|---|
| Open ≠ funded | PASS — commercial stays DRAFT/UNRESOLVED until Received |
| FUNDED only after buyer invoice Received | PASS |
| PAID only after settle + Paid readback | PASS (prior e2e A/D) |
| Cancel ≠ automatic capacity restore | PASS — capacity_restored requires offered TLC clear readback |
| Replay settle no second payment | PASS after 2026-12-14 fix (Paid short-circuit before deadline) |
| Invoice hash ≠ L1 tx hash in UI | PASS — UI treats as Fiber payment/invoice id |
| Amount units | shannons; 1 CKB = 1e8 used in demos |
| Asset / currency | Fiber `Fibt` / testnet config |

## Checkpoint evidence

### Gate (`3c34dab` era) — `evidence/testnet/gate-20261213T133444Z/`
Hold → Received → Paid; separate cancel → capacity restore; lost-ack notes. Sanitized RPC persisted.

### Strengthen capacity reuse — `evidence/testnet/strengthen-20261213T142514Z/`
Reuse after cancel demonstrated.

### E2E A–D — `evidence/testnet/e2e-20261213T143216Z/`
```json
{"A":"PASS","B":"PASS","C":"PASS","D":"PASS"}
```
Scripted via `scripts/demo/run_e2e.py` (not browser). Artifacts include scenario folders `A-breach-settle` … `D-replay-reconcile`.

### Audit live reattempt — `evidence/testnet/e2e-20261214T053513Z/`
Scenario A **FAIL**: insufficient outbound liquidity (stuck Inflight/offered TLC). Invoice from stuck path cancelled earlier; TLC still pending until ~2026-12-15T13:12:57Z.

### Audit API probes — `evidence/audit-20261214/`
- `api-samples.json` — evaluate freeze on SETTLED preserves BREACHED
- `failure-matrix.json` — 9/9 including replay settle idempotent
- Liquidity probe after remediation refuses **before** creating Open invoice when offered_tlc > 0

## Browser live A–D

**NOT COMPLETED** this audit due to P0 liquidity. Recorded Scenario A loaded successfully in production UI (`/demo`).

## Capacity restoration & reuse

| Check | Result |
|---|---|
| Prior B cancel restored offered TLC | PASS (2026-12-13 evidence) |
| Current offered TLC cleared | **FAIL / blocked** |
| Fresh capacity reuse today | **UNVERIFIED** |

## Remediation applied during audit

1. Do not create hold invoices while `offered_tlc_balance > 0`.
2. Settle replay consults Fiber Paid before decision-deadline expiry mutation.

## Required next Fiber step

Restore usable outbound without spending real funds:

1. Wait for pending TLC expiry, confirm `offered_tlc_balance == 0`, then re-run `python scripts/demo/run_e2e.py all`, **or**
2. Open a new testnet channel with faucet CKB (human-approved), keep mainnet disabled.

Then capture a new sanitized evidence directory and update this report.
