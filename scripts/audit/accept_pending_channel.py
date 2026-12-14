"""Accept newest NegotiatingFunding channel on buyer (testnet only)."""
from __future__ import annotations

import json
import time
from urllib.request import Request, urlopen

VENDOR = "http://127.0.0.1:8227/"
BUYER = "http://127.0.0.1:8237/"
ACCEPT = "0x2540be400"  # 100 CKB minimum


def rpc(url: str, method: str, params=None):
    req = Request(
        url,
        data=json.dumps({"id": 1, "jsonrpc": "2.0", "method": method, "params": params or []}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode())


def main() -> None:
    vendor = rpc(VENDOR, "list_channels", [{}])
    chs = (vendor.get("result") or {}).get("channels") or []
    pending = [c for c in chs if c.get("state", {}).get("state_name") == "NegotiatingFunding"]
    if not pending:
        print("no pending")
        return
    pending.sort(key=lambda c: int(c.get("created_at") or "0x0", 16), reverse=True)
    cid = pending[0]["channel_id"]
    print("accepting", cid[:20])
    resp = rpc(BUYER, "accept_channel", [{"temporary_channel_id": cid, "funding_amount": ACCEPT}])
    print(json.dumps(resp, indent=2)[:800])
    for i in range(40):
        chs = (rpc(VENDOR, "list_channels", [{}]).get("result") or {}).get("channels") or []
        for c in chs:
            if c["channel_id"] == cid or c["channel_id"].startswith(cid[:16]):
                print(i, c["channel_id"][:18], c["state"]["state_name"], c.get("local_balance"), c.get("offered_tlc_balance"))
                if c["state"]["state_name"] == "ChannelReady":
                    return
        time.sleep(5)
    print("timeout")


if __name__ == "__main__":
    main()
