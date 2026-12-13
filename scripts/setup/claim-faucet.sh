#!/usr/bin/env bash
set -euo pipefail
ROOT="/mnt/e/proofcla"
FAUCET_API="https://faucet-api.nervos.org/claim_events"
AMOUNT="${1:-10000}"

claim() {
  local role="$1"
  local addr
  addr="$(tr -d '\n\r' < "$ROOT/secrets/${role}.address")"
  echo "Claiming ${AMOUNT} CKB for ${role}: ${addr}"
  resp="$(curl -sS -X POST "$FAUCET_API" \
    -H "Content-Type: application/json" \
    -H "User-Agent: Mozilla/5.0 ProofSLA-setup" \
    -H "Origin: https://faucet.nervos.org" \
    -H "Referer: https://faucet.nervos.org/" \
    -d "{\"claim_event\":{\"address_hash\":\"${addr}\",\"amount\":\"${AMOUNT}\"}}")"
  echo "$resp" | tee "$ROOT/evidence/testnet/faucet-${role}-claim.json"
  echo
}

claim vendor
claim buyer

echo "Checking balances via CKB testnet RPC..."
for role in vendor buyer; do
  addr="$(tr -d '\n\r' < "$ROOT/secrets/${role}.address")"
  /mnt/e/proofcla/infra/fiber/bin/ckb-cli --url https://testnet.ckbapp.dev/ wallet get-capacity --address "$addr" \
    | tee "$ROOT/evidence/testnet/balance-${role}-pre.txt" || true
done
