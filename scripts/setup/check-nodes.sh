#!/usr/bin/env bash
set -euo pipefail
for port in 8227 8237; do
  echo "=== RPC $port ==="
  curl -sS -X POST -H "Content-Type: application/json" \
    --data '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}' \
    "http://127.0.0.1:${port}/" | python3 -m json.tool | head -60
done
ROOT="/mnt/e/proofcla"
CLI="$ROOT/infra/fiber/bin/ckb-cli"
for role in vendor buyer; do
  addr="$(tr -d '\n\r' < "$ROOT/secrets/${role}.address")"
  echo "=== balance $role ==="
  "$CLI" --url https://testnet.ckbapp.dev/ wallet get-capacity --address "$addr"
done
