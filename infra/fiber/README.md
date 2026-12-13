# Fiber testnet nodes (ProofSLA)

Pinned runtime: **Fiber Network Node v0.10.1**.

| Role | Data dir | RPC | P2P |
|------|----------|-----|-----|
| Vendor (payer) | `infra/fiber/vendor` | `127.0.0.1:8227` | `127.0.0.1:8228` |
| Buyer (receiver) | `infra/fiber/buyer` | `127.0.0.1:8237` | `127.0.0.1:8238` |

Keys and passwords live under `secrets/` (gitignored). Node `ckb/key` files encrypt on first start.

Do not expose RPC beyond localhost. Mainnet is disabled for this prototype.

Sanitized gate evidence: `evidence/testnet/`.
