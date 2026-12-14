# ProofSLA — Security and Limitations

**Scope:** defensive review of this testnet research prototype. No exploitation, no external scanning.

## What was checked

| Check | Result |
|---|---|
| Private keys / probe keys committed to git | **PASS** — `secrets/` gitignored; `git ls-files secrets` empty |
| Secret pattern scan of tracked sources | **PASS** — 0 hits (`evidence/audit-20261214/security-scan.json`) |
| Preimages in application logs | Design: PreimageStore on disk; settle path must not log preimage (code review) |
| Mainnet enablement | **PASS** — `proofsla_mainnet_enabled=false`; `assert_testnet_only()` |
| CORS | Localhost origins only (`127.0.0.1:3000`, `localhost:3000`) |
| Demo endpoint | Local controlled `:8100` health/outage helpers — not third-party targeting |
| AuthN on financial mutations | **Absent by design** for local demo |

## Production security limitations (prototype)

1. **No authentication / authorization** on fund, settle, cancel, probe-run APIs.
2. **Demo identity switching** (Vendor/Buyer) is UI-only and must not be mistaken for login.
3. **Verifier preimages** stored on local filesystem under `secrets/preimages` — host compromise = settlement authority compromise.
4. **Buyer node retains `cancel_invoice`** — architecture is **not trustless** (documented product assumption).
5. **Probes are demo processes** with separately generated Ed25519 keys — not independent commercial monitors.
6. **SQLite DB** holds commitment state; file access = state tampering risk.
7. **Fiber RPC** bound to localhost in intended setup; exposing RPC publicly would be critical.
8. **Concurrent access** uses a simple settlement_lock flag — adequate for demo, not a distributed lock service.

## Hosting implications

**Do not** publicly host the FastAPI mutation surface against a funded Fiber channel.

Safe pattern:

- Host **recorded-only** frontend + static sanitized evidence.
- Keep API + Fiber nodes on operator machine / private network.
- Use video for live Fiber proof.

## Privacy

Do not commit `.env`, node keystores, preimages, or raw unsanitized RPC dumps containing secrets. Audit artifacts under `evidence/` must remain sanitized (no preimage hex).

## Evidence and dispute limitations

- **Demo probes** are separately keyed processes under the demo operator — not buyer-operated or neutral commercial monitors.
- **Missing / conflicting / stale evidence → `UNKNOWN`**, never `HEALTHY` (`availability-v1`). `UNKNOWN` cannot settle.
- **Dispute escalation / neutral arbitration** is proposed only — not implemented (`docs/JUDGE_FAQ.md` §4).
- **Hold windows** default to ~1 hour invoice expiry; monthly SLA rolling renewal is **not** implemented (`docs/fiber-integration.md`).

## Residual risks called out to judges

- Stuck offered TLC can halt live demos until expiry or new channel.
- Failed fund attempts historically left Open invoices (mitigated by offered_tlc precheck).
- Evaluate on stale observations recomputes UNKNOWN; terminal commitments now freeze stored verdict.
- Vendor liquidity is locked for the hold duration (and possibly until TLC expiry after cancel).

## Judge FAQ

See `docs/JUDGE_FAQ.md` for probe independence, expiry, commercial incentives, and dispute resolution.
