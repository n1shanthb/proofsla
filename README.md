# ProofSLA

**Performance promises, backed by money.**

Enterprise commercial trust infrastructure for independently verifiable, financially backed service commitments — settled on Nervos Fiber (CKB testnet for this hackathon prototype).

## Status

**Day 1 Fiber technical gate: PASSED** on public CKB testnet (Fiber v0.10.1).  
Evidence: `evidence/testnet/gate-20261213T133444Z/SUMMARY.md`.

Day 2 correctness engine in progress (FastAPI commitment state machine, policy, probes).

## Stack

- **Web:** Next.js · TypeScript · Tailwind · shadcn/ui
- **API:** FastAPI · Pydantic · SQLite
- **Settlement:** Fiber Network Node v0.10.1 (public CKB testnet)
- **Evidence:** Dual Ed25519-signed probes + deterministic verifier

## Quick links

- Fiber docs: https://www.fiber.world/docs
- Hold invoices: https://www.fiber.world/docs/concept/payments/hold-invoice
- Testnet faucet: https://faucet.nervos.org
- Hackathon: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371

## Safety

Testnet-only research prototype. Not insurance. Not production financial infrastructure. No real-value settlement.
