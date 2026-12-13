#!/usr/bin/env bash
set -euo pipefail
ROOT="/mnt/e/proofcla"
BIN="$ROOT/infra/fiber/bin"
DIR="$ROOT/infra/fiber/buyer"
pass="$(tr -d '\n\r' < "$ROOT/secrets/buyer.password")"

# Stop buyer only
if [[ -f "$DIR/fnn.pid" ]]; then
  kill "$(cat "$DIR/fnn.pid")" 2>/dev/null || true
fi
pkill -f "fnn -c $DIR/config.yml" 2>/dev/null || true
sleep 2

# 100 CKB in shannons — enables auto-accept and meets minimum funding
export FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=10000000000
export FIBER_SECRET_KEY_PASSWORD="$pass"
export RUST_LOG=info

cd "$DIR"
nohup "$BIN/fnn" -c "$DIR/config.yml" -d "$DIR" > "$DIR/logs/fnn.log" 2>&1 &
echo $! > "$DIR/fnn.pid"
echo "buyer restarted pid=$(cat "$DIR/fnn.pid") auto_accept=100CKB"
sleep 4
curl -sS -X POST -H "Content-Type: application/json" \
  --data '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}' \
  "http://127.0.0.1:8237/" | python3 -c 'import sys,json; r=json.load(sys.stdin)["result"]; print("auto_accept", r.get("auto_accept_channel_ckb_funding_amount"), "min", r.get("open_channel_auto_accept_min_ckb_funding_amount"))'
