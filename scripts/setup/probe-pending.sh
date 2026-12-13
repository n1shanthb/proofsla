#!/usr/bin/env bash
set -euo pipefail
python3 <<'PY'
import json, urllib.request

def rpc(url, method, params):
    req = urllib.request.Request(
        url,
        data=json.dumps({"id":1,"jsonrpc":"2.0","method":method,"params":params}).encode(),
        headers={"Content-Type":"application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

for port, name in [(8227,"vendor"), (8237,"buyer")]:
    url = f"http://127.0.0.1:{port}/"
    print(f"=== {name} list_channels default ===")
    print(json.dumps(rpc(url, "list_channels", [{}]), indent=2)[:2000])
    print(f"=== {name} only_pending ===")
    print(json.dumps(rpc(url, "list_channels", [{"only_pending": True}]), indent=2)[:2000])
    print(f"=== {name} include_closed ===")
    print(json.dumps(rpc(url, "list_channels", [{"include_closed": True}]), indent=2)[:2000])
PY
echo "=== recent buyer warnings ==="
grep -iE 'OpenChannel|accept|pending|temp' /mnt/e/proofcla/infra/fiber/buyer/logs/fnn.log | tail -20
