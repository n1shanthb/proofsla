# Fiber technical gate evidence — PASSED

- Runtime: Fiber v0.10.1 (Windows native `fnn.exe`)
- Network: public CKB testnet
- Evidence dir: `evidence/testnet/gate-20261213T133444Z`
- Vendor pubkey: `0391c80d5ae7ee2e58789c95c243680e74c8c0b74dc757ef8c543f0fb14a9ba6e4`
- Buyer pubkey: `037ead909ac9442f776bc168107bce92c3d8c99ee088c20eb1a82402103388a1df`
- Channel id: `0x750e35d92dfc1a1ef2720fa71a299a50b9e4919ebe20b51c98ef340aa9f48544`
- Channel outpoint / funding ref: `0x34d8f088bc0b5e29b4a441655ac9102baae9a3bb2ddac5e70631c4014d9ddbbc00000000`
- Explorer: https://pudge.explorer.nervos.org/transaction/0x34d8f088bc0b5e29b4a441655ac9102baae9a3bb2ddac5e70631c4014d9ddbbc
- Settle payment_hash: `0x5cbb5281b045d1d130ccb5541287b2dd47afb05159bbfffada5dddb3ac1bd5d2`
- Cancel payment_hash: `0xef4a8ed3b75becabc256d50766c58d30fd7013f6538d3fed979f2fe9aacc017e`
- Hold amount: 1 CKB
- Channel: private one-way, vendor funds 500 CKB, buyer auto-accept 100 CKB

## Checklist

| Step | Result | Artifact |
|------|--------|----------|
| Open ≠ funded | PASS (`Open`) | `10-get_invoice-open.json` |
| Received before settle | PASS | `12-get_invoice-received.json` |
| Settle → Paid | PASS | `15-get_invoice-paid.json` |
| Payer payment Success | PASS | `16-vendor-get_payment.json` |
| Settle consumed 1 CKB | PASS (400→399) | `26-capacity-restore-check.txt` |
| Cancel path Received→Cancelled | PASS | `21` / `24` |
| Capacity restored (offered TLC cleared) | PASS (1→0 CKB offered) | `22` / `25` / `26` |
| Lost-ack reconcile, no 2nd payout | PASS (`Invoice is already paid`) | `27` / `28` / `29` |

Preimages redacted from committed evidence. Raw preimages remain only under gitignored `secrets/`.
