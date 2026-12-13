# ProofSLA Implementation Plan

Deadline: December 19, 2026, 5:29 AM IST · Target: Fiber Network Product Hackathon first place.

## Environment (discovered 2026-12-13)

| Tool | Status |
|------|--------|
| OS | Windows 10 + WSL2 Ubuntu |
| Docker Desktop | Installed; **daemon was not running** at start — prefer native FNN binaries |
| Python | 3.11.9 (Windows), 3.14.4 (WSL) |
| Node.js | v22.13.0 |
| Rust/Cargo | 1.99.1 |
| Disk | E: ample; C: constrained (~4.8 GB free) — keep node data on E: |

**Pinned runtime:** Fiber Network Node **v0.10.1** (`nervos/fiber:0.10.1` / `fnn_v0.10.1-*-portable`).

**Shortest reliable path to two testnet nodes:** native portable FNN in WSL (or Windows), separate data dirs under `infra/fiber/{vendor,buyer}`, RPC `8227`/`8237`, P2P `8228`/`8238`, unidirectional vendor→buyer channel (`one_way: true`) when peer accepts.

## Day 1 — Fiber technical gate — PASSED

Evidence: `evidence/testnet/gate-20261213T133444Z/SUMMARY.md`

Completed on public CKB testnet with Fiber **v0.10.1** (Windows native after WSL hung):

1. Scaffold + `AGENTS.md` + this plan.
2. FNN v0.10.1 binaries; separately keyed vendor/buyer accounts; faucet 10k CKB each.
3. Private one-way channel funded on-chain (`ChannelReady`); outpoint recorded.
4. Hold invoice: Open ≠ funded → Received → settle → Paid (payer `Success`).
5. Separate hold → Received → cancel → offered TLC cleared (capacity restored).
6. Lost-ack reconcile; duplicate settle rejected (`Invoice is already paid`).
7. Sanitized RPC evidence persisted (preimages redacted).

Notes:
- One-way channels require `public: false`.
- `FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=0` disables auto-accept; use ≥100 CKB (shannons).
- Prefer Windows `infra/fiber/winbin` + `scripts/setup/start-windows-nodes.ps1` on this host.

## Day 2 — Correctness engine — PASSED

- FastAPI + SQLite commitment lifecycle wired to live Windows Fiber nodes.
- Three state dimensions kept separate; FUNDED/PAID only after invoice readback.
- Dual Ed25519 probes + availability-v1 (HEALTHY/BREACHED/UNKNOWN).
- Capacity reuse after cancel proven; lost-ack reconcile without second payment.
- E2E A–D all PASS on public testnet (`scripts/demo/run_e2e.py`).
- Frontend prep: `docs/api.md`, `docs/openapi.json`, `docs/state-transitions.md`, `docs/frontend-integration.md`.
- Unit tests: `tests/unit` (10 passed). Mainnet remains disabled.

## Day 3 — Product

- Next.js vendor / buyer / verification / judge demo experiences.
- Wire every control to live API + Fiber readbacks.
- Explicit live vs recorded labels.

## Day 4 — Evidence & submission

- Reliability matrix (mandatory cases).
- Real benchmarks only.
- Docs: architecture, fiber-integration, threat-model, commercial-model, competitive-analysis, demo-guide, mainnet-readiness.
- 60-second demo narrative rehearsal.

## Success criteria for gate

All of: Received≠Open distinction proven; Paid after settle; Cancel restores measured payer capacity; no duplicate payout on replay; sanitized artifacts committed under `evidence/testnet/`.
