"""Query testnet CKB capacity for vendor/buyer addresses via JSON-RPC."""
from __future__ import annotations

import json
from pathlib import Path
from urllib.request import Request, urlopen

OUT = Path("evidence/audit-20261214/ckb-capacity.json")
RPCS = ["https://testnet.ckb.dev/rpc", "https://testnet.ckbapp.dev/rpc"]


def call(url: str, method: str, params):
    req = Request(
        url,
        data=json.dumps({"id": 1, "jsonrpc": "2.0", "method": method, "params": params}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(req, timeout=60) as r:
        data = json.loads(r.read().decode())
    if data.get("error"):
        raise RuntimeError(str(data["error"]))
    return data["result"]


def address_to_script_args(address: str) -> str | None:
    # Prefer bech32 decode via ckb library if available; else use node lock from Fiber
    return None


def main() -> None:
    vendor = Path("secrets/vendor.address").read_text(encoding="utf-8").strip()
    buyer = Path("secrets/buyer.address").read_text(encoding="utf-8").strip()
    # Fiber node_info gives default_funding_lock_script.args for this node
    def fiber_lock(rpc: str):
        req = Request(
            rpc,
            data=json.dumps({"id": 1, "jsonrpc": "2.0", "method": "node_info", "params": []}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode())["result"]["default_funding_lock_script"]

    v_lock = fiber_lock("http://127.0.0.1:8227/")
    b_lock = fiber_lock("http://127.0.0.1:8237/")

    results = {"vendor_address": vendor, "buyer_address": buyer, "attempts": []}
    for url in RPCS:
        try:
            tip = call(url, "get_tip_header", [])
            for role, lock in (("vendor", v_lock), ("buyer", b_lock)):
                # get_cells_capacity with lock script search
                search = {
                    "script": lock,
                    "script_type": "lock",
                    "script_search_mode": "exact",
                    "with_data": False,
                }
                try:
                    cap = call(url, "get_cells_capacity", [search])
                except Exception as e:
                    # indexer style
                    try:
                        cap = call(
                            url,
                            "get_cells_capacity",
                            [{"script": lock, "script_type": "lock"}],
                        )
                    except Exception as e2:
                        results["attempts"].append({"url": url, "role": role, "error": str(e2)})
                        continue
                shannons = int(cap.get("capacity", "0x0"), 16) if isinstance(cap, dict) else 0
                results["attempts"].append(
                    {
                        "url": url,
                        "role": role,
                        "capacity_shannons": shannons,
                        "capacity_ckb": shannons / 1e8,
                        "block_number": (cap or {}).get("block_number") if isinstance(cap, dict) else None,
                        "tip": tip.get("number") if isinstance(tip, dict) else None,
                    }
                )
            break
        except Exception as e:
            results["attempts"].append({"url": url, "error": str(e)})

    OUT.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
