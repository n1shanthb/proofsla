# Architecture trust model

Companion to `AGENTS.md` and `docs/JUDGE_FAQ.md`. Distinguishes **shipped** vs **proposed**.

## Shipped (testnet prototype)

```
Vendor Fiber node  --hold-->  Buyer Fiber node
        ^                         ^
        |                         |
   fund / send              Received / Paid / Cancel readbacks
        |
   ProofSLA API (verifier preimage store, availability-v1)
        ^
   Demo probes A/B (operator-controlled Ed25519 keys)
```

| Trust boundary | Assumption |
|---|---|
| Fiber Received/Paid | Independent node RPC readbacks; UI must not invent status |
| Preimage | Verifier-scoped; not in vendor wallet; never logged |
| Buyer cancel | Buyer (recipient) node can cancel — **not trustless** |
| Probes | Signatures authentic; **org independence not provided** |
| UNKNOWN | Unresolved; no settle; no healthy cancel |

## Proposed (not shipped)

- Buyer-held and/or neutral third-party probe keys bound at commitment creation  
- Explicit multi-window renewal for long commercial SLAs  
- Human/neutral dispute desk after UNKNOWN, interacting with deadlines via **new** holds only  
- Authenticated APIs and production key custody  

## Non-goals

Uptime dashboards, wallets, insurance products, escrow marketplaces, claiming full decentralization.
