#!/usr/bin/env bash
set -euo pipefail
ROOT="/mnt/e/proofcla"
echo "== processes =="
pgrep -af fnn || echo "no-fnn"
echo "== evidence =="
ls -la "$ROOT/evidence/testnet/" || true
echo "== balances =="
for role in vendor buyer; do
  addr="$(tr -d '\n\r' < "$ROOT/secrets/${role}.address")"
  echo -n "$role ($addr): "
  "$ROOT/infra/fiber/bin/ckb-cli" --url https://testnet.ckbapp.dev/ wallet get-capacity --address "$addr" || true
done
echo "== rpc ping =="
for port in 8227 8237; do
  if curl -sS -m 3 -X POST -H "Content-Type: application/json" \
    --data '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}' \
    "http://127.0.0.1:${port}/" | python3 -c 'import sys,json; d=json.load(sys.stdin); print(d["result"]["version"], d["result"]["pubkey"][:16]+"...")'; then
    :
  else
    echo "RPC $port DOWN"
  fi
done
