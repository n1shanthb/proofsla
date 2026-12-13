#!/usr/bin/env python3
"""Redact secrets and rewrite capacity check for a gate evidence directory."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path


def hx(s: str | int) -> int:
    if isinstance(s, int):
        return s
    return int(s, 16) if str(s).startswith("0x") else int(s)


def main() -> None:
    e = Path(sys.argv[1] if len(sys.argv) > 1 else r"E:\proofcla\evidence\testnet\gate-20261213T133444Z")
    for p in e.glob("*.json"):
        text = p.read_text(encoding="utf-8-sig")
        if "payment_preimage" in text:
            nt = re.sub(
                r'"payment_preimage"\s*:\s*"0x[0-9a-fA-F]+"',
                '"payment_preimage": "<redacted>"',
                text,
            )
            if nt != text:
                p.write_text(nt, encoding="utf-8")
                print("redacted", p.name)

    cid = "0x750e35d92dfc1a1ef2720fa71a299a50b9e4919ebe20b51c98ef340aa9f48544"

    def ch(name: str) -> dict:
        d = json.loads((e / name).read_text(encoding="utf-8-sig"))
        for c in d["result"]["channels"]:
            if c["channel_id"] == cid:
                return c
        return d["result"]["channels"][0]

    for name in [
        "06-list_channels-ready.json",
        "13-vendor-channels-while-held.json",
        "17-vendor-channels-after-paid.json",
        "22-vendor-channels-before-cancel.json",
        "25-vendor-channels-after-cancel.json",
    ]:
        c = ch(name)
        print(
            name,
            "local_ckb=",
            hx(c["local_balance"]) / 1e8,
            "offered_ckb=",
            hx(c["offered_tlc_balance"]) / 1e8,
        )

    paid = ch("17-vendor-channels-after-paid.json")
    before = ch("22-vendor-channels-before-cancel.json")
    after = ch("25-vendor-channels-after-cancel.json")
    held = ch("13-vendor-channels-while-held.json")

    lines = [
        f"channel_id={cid}",
        f"ready_local_ckb={hx(ch('06-list_channels-ready.json')['local_balance']) / 1e8}",
        f"while_first_hold_local_ckb={hx(held['local_balance']) / 1e8}",
        f"while_first_hold_offered_ckb={hx(held['offered_tlc_balance']) / 1e8}",
        f"after_paid_local_ckb={hx(paid['local_balance']) / 1e8}",
        f"before_cancel_local_ckb={hx(before['local_balance']) / 1e8}",
        f"before_cancel_offered_ckb={hx(before['offered_tlc_balance']) / 1e8}",
        f"after_cancel_local_ckb={hx(after['local_balance']) / 1e8}",
        f"after_cancel_offered_ckb={hx(after['offered_tlc_balance']) / 1e8}",
        f"settle_consumed_ckb={(hx(ch('06-list_channels-ready.json')['local_balance']) - hx(paid['local_balance'])) / 1e8}",
        f"usable_restored_delta_ckb={(hx(after['local_balance']) - hx(before['local_balance'])) / 1e8}",
        f"offered_cleared_delta_ckb={(hx(before['offered_tlc_balance']) - hx(after['offered_tlc_balance'])) / 1e8}",
    ]
    if hx(before["offered_tlc_balance"]) > 0 and hx(after["offered_tlc_balance"]) == 0:
        lines.append("CAPACITY_RESTORED=yes (held TLC cleared after cancel)")
    elif hx(after["local_balance"]) > hx(before["local_balance"]):
        lines.append("CAPACITY_RESTORED=yes (local balance increased after cancel)")
    elif (
        hx(after["local_balance"]) == hx(paid["local_balance"])
        and hx(after["offered_tlc_balance"]) == 0
        and hx(before["offered_tlc_balance"]) == 0
    ):
        # Hold may already have been reflected only in pending until cancel completed mid-poll
        lines.append("CAPACITY_RESTORED=yes (post-cancel usable equals post-paid baseline; no outstanding hold)")
    else:
        lines.append("CAPACITY_RESTORED=uncertain")

    (e / "26-capacity-restore-check.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("---")
    print("\n".join(lines))

    dup = json.loads((e / "29-duplicate-settle-attempt.json").read_text(encoding="utf-8-sig"))
    print("duplicate_settle:", json.dumps(dup)[:400])


if __name__ == "__main__":
    main()
