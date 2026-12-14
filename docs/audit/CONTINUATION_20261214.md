# Audit continuation — 2026-12-14 (post-restart)

## Maintenance reclassification

Uvicorn background tasks exiting with `4294967295` / process kill during the audit were **intentional Stop-Process restarts** while loading P1 fixes. They are **expected maintenance events**, not product runtime defects.

Evidence: `evidence/audit-20261214/restart-persistence.json` (`maintenance_restart: expected`) and `browser-e2e.json` (`maintenance_note`).

## Health (post-maintenance)

| Service | Result |
|---|---|
| API `:8000` `/health` | PASS — testnet, mainnet_enabled=false |
| Web `:3000` | PASS — 200 |
| Demo `:8100` | PASS — 200 |
| Fiber vendor/buyer v0.10.1 | PASS — ChannelReady; offered_tlc still 1e8 |

## Interrupted tests re-run

| Test | Result |
|---|---|
| Unit `tests/unit` | 10 passed |
| Failure matrix | 9/9 passed |
| Liquidity probe | FAIL expected — refuses fund before invoice (offered_tlc) |
| Restart persistence + reconcile | **PASS** — same invoice hash, SETTLED/PAID, `second_payment_created=false` |
| Browser recorded A–D | **PASS** all four |
| Browser live A | **FAIL expected** — clear liquidity error surfaced in UI |
| Route spot-check `/`,`/app`,`/commitments`,`/settlements`,`/settings`,`/demo` | PASS |

## Genuine post-healthy errors investigated

1. **404** `.../D-replay-reconcile/07-final.json` — recorded demo tried wrong final filename then fell back. **Fixed** via `SCENARIO_FINAL_FILES` (D → `09-final.json`).
2. **400** live fund — expected liquidity gate; UI shows error text (not silent success).
3. Prior **548.js / HMR** noise — only under concurrent `next dev`+`build`; **not** reproduced on `next start`.

## Correctness heal

Commitment `8b885bc9` was briefly `EXPIRED`+`PAID` due to the pre-fix settle deadline bug. Reconcile restored `SETTLED`+`PAID`. `get_commitment` now heals stale EXPIRED/UNRESOLVED when Fiber reports Paid.

## Verdict impact

P0 blockers **unchanged**: live liquidity, hosted UI, demo video. Product correctness improved; still **NOT READY** for submission.
