# ProofSLA

**Performance promises, backed by money.**

Enterprise commercial trust infrastructure for independently verifiable, financially backed service commitments — settled on Nervos Fiber (CKB testnet for this hackathon prototype).

## Status

**Day 1 Fiber technical gate: PASSED** — `evidence/testnet/gate-20261213T133444Z/`  
**Capacity reuse strengthen: PASSED** — `evidence/testnet/strengthen-20261213T142514Z/`  
**E2E scenarios A–D: PASSED** — `evidence/testnet/e2e-20261213T143216Z/`

### Commands
```powershell
# Ensure Windows Fiber nodes
powershell -File scripts/setup/start-windows-nodes.ps1

# Unit tests (mocked / local logic only)
python -m pytest tests/unit -q

# Live public-testnet e2e (real Fiber settlement)
python scripts/demo/run_e2e.py all
```

API docs: `docs/api.md`, OpenAPI: `docs/openapi.json`, Swagger: `http://127.0.0.1:8000/docs`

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
