#!/usr/bin/env bash
set -euo pipefail
BUYER_PUBKEY="03308fc836f7451986e5335213ea8248926bacf5d544d9429987f1526a296eb78c"
EVIDENCE="/mnt/e/proofcla/evidence/testnet/channel-open-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$EVIDENCE"

rpc() {
  local url="$1" method="$2" params="$3"
  curl -sS -X POST -H "Content-Type: application/json" \
    --data "{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"${method}\",\"params\":${params}}" \
    "$url"
}

echo "connect"
CONN="$(rpc http://127.0.0.1:8227/ connect_peer "[{\"pubkey\":\"${BUYER_PUBKEY}\",\"address\":\"/ip4/127.0.0.1/tcp/8238\",\"save\":true}]")"
echo "$CONN" | tee "$EVIDENCE/connect.json"
sleep 2

echo "open private one-way 500 CKB"
OPEN="$(rpc http://127.0.0.1:8227/ open_channel "[{\"pubkey\":\"${BUYER_PUBKEY}\",\"funding_amount\":\"0xba43b7400\",\"one_way\":true,\"public\":false}]")"
echo "$OPEN" | tee "$EVIDENCE/open.json"
echo "$OPEN" | python3 -c 'import sys,json; d=json.load(sys.stdin); raise SystemExit(1 if "error" in d else 0)'

echo "waiting ChannelReady"
for i in $(seq 1 90); do
  CHANS="$(rpc http://127.0.0.1:8227/ list_channels "[{}]")"
  printf '%s\n' "$CHANS" > "$EVIDENCE/poll-latest.json"
  READY_FLAG="$(printf '%s' "$CHANS" | python3 -c '
import sys,json
chs=(json.load(sys.stdin).get("result") or {}).get("channels") or []
for c in chs:
    print(c["channel_id"][:18], c["state"]["state_name"], c["state"].get("state_flags"), c.get("channel_outpoint"))
print("yes" if any(c["state"]["state_name"]=="ChannelReady" for c in chs) else "no")
')"
  echo "poll $i"
  echo "$READY_FLAG"
  if echo "$READY_FLAG" | grep -qx yes || echo "$READY_FLAG" | tail -1 | grep -qx yes; then
    printf '%s\n' "$CHANS" > "$EVIDENCE/ready.json"
    echo "READY evidence=$EVIDENCE"
    exit 0
  fi
  sleep 10
done
echo "TIMEOUT evidence=$EVIDENCE" >&2
exit 1
