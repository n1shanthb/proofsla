#!/usr/bin/env bash
set -euo pipefail
# Fiber requires acceptor funding_amount >= 100 CKB (0x2540be400) even for one-way.
ACCEPT_FUNDING="0x2540be400"

python3 <<PY
import json, urllib.request

def rpc(url, method, params):
    req = urllib.request.Request(
        url,
        data=json.dumps({"id":1,"jsonrpc":"2.0","method":method,"params":params}).encode(),
        headers={"Content-Type":"application/json"},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)

vendor = rpc("http://127.0.0.1:8227/", "list_channels", [{}])
chs = (vendor.get("result") or {}).get("channels") or []
# Prefer newest negotiating channel only
pending = [c for c in chs if c["state"]["state_name"] == "NegotiatingFunding"]
pending.sort(key=lambda c: int(c["created_at"], 16), reverse=True)
print(f"pending={len(pending)}")
if not pending:
    raise SystemExit("no pending channels")
ch = pending[0]
cid = ch["channel_id"]
print(f"accepting {cid}")
resp = rpc("http://127.0.0.1:8237/", "accept_channel", [{
    "temporary_channel_id": cid,
    "funding_amount": "$ACCEPT_FUNDING",
}])
print(json.dumps(resp, indent=2))
if "error" in resp:
    raise SystemExit(1)
PY

sleep 3
echo "Vendor channels:"
curl -sS -X POST -H "Content-Type: application/json" \
  --data '{"id":1,"jsonrpc":"2.0","method":"list_channels","params":[{}]}' \
  "http://127.0.0.1:8227/" | python3 -m json.tool
echo "Buyer channels:"
curl -sS -X POST -H "Content-Type: application/json" \
  --data '{"id":1,"jsonrpc":"2.0","method":"list_channels","params":[{}]}' \
  "http://127.0.0.1:8237/" | python3 -m json.tool
