"""Inspect testnet wallet capacity and attempt feasibility of a second channel."""
from __future__ import annotations

import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUT = Path("evidence/audit-20261214/wallet-channel-probe.json")
VENDOR = "http://127.0.0.1:8227/"
BUYER = "http://127.0.0.1:8237/"
EXPIRY_HEX = "0x1a279d5b021"


def rpc(url: str, method: str, params=None):
    req = Request(
        url,
        data=json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params or []}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(req, timeout=60) as r:
        data = json.loads(r.read().decode())
    if data.get("error"):
        return {"error": data["error"]}
    return data.get("result")


def read_addr(path: str) -> str | None:
    p = Path(path)
    if not p.exists():
        return None
    return p.read_text(encoding="utf-8").strip()


def ckb_capacity(address: str) -> dict:
    # Prefer testnet.ckb.dev; ckbapp.dev may TLS-fail on this host
    for url in ("https://testnet.ckb.dev/rpc", "https://testnet.ckbapp.dev/rpc"):
        try:
            # Use ckb-cli if present
            cli = Path("infra/fiber/bin/ckb-cli.exe")
            if not cli.exists():
                cli = Path("infra/fiber/bin/ckb-cli")
            if cli.exists():
                r = subprocess.run(
                    [str(cli), "--url", url.replace("/rpc", "/"), "wallet", "get-capacity", "--address", address],
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                return {"rpc": url, "stdout": r.stdout[-500:], "stderr": r.stderr[-300:], "code": r.returncode}
        except Exception as e:
            continue
    return {"error": "ckb-cli unavailable or all RPCs failed"}


def main() -> None:
    exp = int(EXPIRY_HEX, 16)
    # Fiber TLC expiry often absolute ms epoch
    exp_iso = None
    try:
        exp_iso = datetime.fromtimestamp(exp / 1000.0, tz=timezone.utc).isoformat()
    except Exception:
        exp_iso = "unparsed"

    v_addr = read_addr("secrets/vendor.address")
    b_addr = read_addr("secrets/buyer.address")
    v_info = rpc(VENDOR, "node_info")
    b_info = rpc(BUYER, "node_info")

    payload = {
        "tlc_expiry_hex": EXPIRY_HEX,
        "tlc_expiry_utc_if_ms_epoch": exp_iso,
        "now_utc": datetime.now(timezone.utc).isoformat(),
        "vendor_address_present": bool(v_addr),
        "buyer_address_present": bool(b_addr),
        "vendor_capacity": ckb_capacity(v_addr) if v_addr else None,
        "buyer_capacity": ckb_capacity(b_addr) if b_addr else None,
        "vendor_auto_accept": (v_info or {}).get("auto_accept_channel_ckb_funding_amount")
        if isinstance(v_info, dict)
        else None,
        "buyer_auto_accept": (b_info or {}).get("auto_accept_channel_ckb_funding_amount")
        if isinstance(b_info, dict)
        else None,
        "buyer_pubkey": (b_info or {}).get("pubkey") if isinstance(b_info, dict) else None,
        "note": (
            "Second channel: open_channel from vendor with faucet CKB if on-chain capacity sufficient. "
            "Do not force-close existing channel. Stuck TLC remains on channel 0x750e35… until expiry."
        ),
    }
    OUT.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(json.dumps({
        "expiry_utc": exp_iso,
        "vendor_cap_code": (payload["vendor_capacity"] or {}).get("code"),
        "vendor_cap_out": ((payload["vendor_capacity"] or {}).get("stdout") or "")[:200],
        "buyer_auto": payload["buyer_auto_accept"],
    }, indent=2))


if __name__ == "__main__":
    main()
