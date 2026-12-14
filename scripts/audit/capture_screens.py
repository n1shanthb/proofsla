from __future__ import annotations

import json
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:3000"
API = "http://127.0.0.1:8000"
OUT = Path("evidence/audit-20261214/screenshots")
OUT.mkdir(parents=True, exist_ok=True)
SIZES = [(1440, 900), (1920, 1080), (1024, 768), (390, 844)]


def resolve_commitment_id() -> str | None:
    with urlopen(f"{API}/commitments", timeout=30) as r:
        items = json.loads(r.read().decode())
    if not items:
        return None
    preferred = next(
        (c for c in items if c.get("commercial_status") == "SETTLED"),
        items[0],
    )
    return preferred.get("id")


def main() -> None:
    console_errors: list[str] = []
    failed_net: list[str] = []
    cid = resolve_commitment_id()
    print("commitment", cid)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.on(
            "console",
            lambda msg: console_errors.append(f"{msg.type}:{msg.text}")
            if msg.type in ("error", "warning")
            else None,
        )
        page.on("pageerror", lambda exc: console_errors.append(f"pageerror:{exc}"))
        page.on(
            "response",
            lambda r: failed_net.append(f"{r.status} {r.url}") if r.status >= 400 else None,
        )

        routes = {
            "01-landing": "/",
            "02-overview": "/app",
            "03-commitments": "/app/commitments",
            "04-create": "/app/commitments/new",
            "05-detail": f"/app/commitments/{cid}" if cid else "/app/commitments",
            "06-buyer": f"/buyer/{cid}" if cid else "/app",
            "07-verification": f"/app/verification/{cid}" if cid else "/app/verification",
            "08-settlements": "/app/settlements",
            "09-receipt": f"/app/settlements/{cid}" if cid else "/app/settlements",
            "10-demo": "/demo",
            "11-settings": "/app/settings",
        }

        for name, path in routes.items():
            page.set_viewport_size({"width": 1440, "height": 900})
            page.goto(f"{BASE}{path}", wait_until="networkidle", timeout=60000)
            page.wait_for_timeout(800)
            page.screenshot(path=str(OUT / f"{name}-1440x900.png"), full_page=True)
            print("shot", name, path)

        for name in ("01-landing", "10-demo", "06-buyer"):
            path = routes[name]
            for w, h in SIZES:
                page.set_viewport_size({"width": w, "height": h})
                page.goto(f"{BASE}{path}", wait_until="networkidle", timeout=60000)
                page.wait_for_timeout(400)
                page.screenshot(path=str(OUT / f"{name}-{w}x{h}.png"), full_page=True)

        Path("evidence/audit-20261214/browser-console.json").write_text(
            json.dumps({"console": console_errors[:100], "failed_net": failed_net[:100]}, indent=2),
            encoding="utf-8",
        )
        browser.close()
    print("done")


if __name__ == "__main__":
    main()
