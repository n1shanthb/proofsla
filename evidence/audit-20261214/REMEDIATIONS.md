# Audit remediations (2026-12-14)

## Defects preserved

1. **Historical evaluate overwrite risk** — stale re-evaluate on SETTLED could recompute UNKNOWN.
   - Fix: freeze stored verdict for terminal commercial states.
   - Regression: `api-samples.json` evaluate_freeze_check.

2. **Capacity mislabel** — UI called local balance “available”.
   - Fix: “Channel local balance” / “Offered TLC (held)”.

3. **Settle replay after deadline** — returned 400 `decision deadline expired` even when Fiber already Paid.
   - Fix: Paid short-circuit before deadline expiry mutation.
   - Regression: `failure-matrix.json` `replay_settle_idempotent` PASS.

4. **Fund orphan Open invoices** when outbound unusable despite large local_balance.
   - Fix: refuse fund when `offered_tlc_balance > 0` before `new_hold_invoice`.
   - Regression: liquidity probe message includes `not creating hold invoice`.

## Unfixed P0

- Live outbound liquidity stuck until TLC expiry / new channel.
- Hosted UI + demo video + formal submission fields.
