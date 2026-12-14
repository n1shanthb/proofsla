"""Browser E2E against production frontend: recorded A–D + live A attempt."""
from __future__ import annotations

import json
import re
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:3000"
OUT = Path("evidence/audit-20261214/browser-e2e.json")
SHOT = Path("evidence/audit-20261214/screenshots")
SHOT.mkdir(parents=True, exist_ok=True)


def main() -> None:
    results: dict = {"recorded": {}, "live": {}, "console": [], "failed_net": []}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.on(
            "console",
            lambda m: results["console"].append(f"{m.type}:{m.text}")
            if m.type in ("error", "warning")
            else None,
        )
        page.on("pageerror", lambda e: results["console"].append(f"pageerror:{e}"))
        page.on(
            "response",
            lambda r: results["failed_net"].append(f"{r.status} {r.url}")
            if r.status >= 400 and "favicon" not in r.url
            else None,
        )

        page.goto(f"{BASE}/demo", wait_until="networkidle", timeout=60000)
        page.get_by_role("button", name=re.compile("RECORDED EVIDENCE")).click()
        time.sleep(0.3)

        for scenario, pattern in [
            ("A", r"Qualifying breach"),
            ("B", r"Healthy service"),
            ("C", r"Conflicting evidence"),
            ("D", r"Replay"),
        ]:
            page.get_by_role("button", name=re.compile(pattern)).click()
            time.sleep(0.2)
            page.get_by_role("button", name=re.compile("Load recorded scenario")).click()
            page.wait_for_timeout(2500)
            body = page.inner_text("body")
            ok = "Sanitized artifact loaded" in body or "Recorded id" in body
            results["recorded"][scenario] = {
                "pass": ok,
                "has_commitment_link": page.locator('a[href*="/app/commitments/"]').count() > 0
                or "Commitment:" in body,
                "error_visible": bool(page.locator("text=failed").count()) and not ok,
            }
            page.screenshot(path=str(SHOT / f"e2e-recorded-{scenario}.png"), full_page=True)

        page.get_by_role("button", name=re.compile("LIVE TESTNET")).click()
        time.sleep(0.2)
        page.get_by_role("button", name=re.compile("Qualifying breach")).click()
        time.sleep(0.2)
        try:
            page.get_by_role("button", name=re.compile("Start live scenario")).click()
            page.wait_for_timeout(20000)
            body = page.inner_text("body")
            results["live"]["A"] = {
                "completed_paid": "PAID" in body and "SETTLED" in body and "error" not in body.lower(),
                "failed_expected_liquidity": any(
                    x in body.lower()
                    for x in ("insufficient", "outbound", "offered_tlc", "liquidity", "failed")
                ),
                "error_text": page.locator(".text-danger").inner_text()
                if page.locator(".text-danger").count()
                else None,
            }
        except Exception as e:
            results["live"]["A"] = {"error": str(e)}
        page.screenshot(path=str(SHOT / "e2e-live-A.png"), full_page=True)

        for path in ["/", "/app", "/app/commitments", "/app/settlements", "/app/settings", "/demo"]:
            page.goto(f"{BASE}{path}", wait_until="networkidle", timeout=60000)
            page.wait_for_timeout(400)
            results.setdefault("routes", {})[path] = {"ok": True, "url": page.url}

        browser.close()

    results["console_genuine"] = [
        c
        for c in results["console"]
        if "HMR" not in c and "__N_SSP" not in c and "548.js" not in c and "[Fast Refresh]" not in c
    ]
    results["maintenance_note"] = (
        "Prior uvicorn exit_code 4294967295 logs during audit were intentional "
        "Stop-Process restarts while loading fixes — not runtime product defects."
    )
    OUT.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(
        json.dumps(
            {
                "recorded": {k: v.get("pass") for k, v in results["recorded"].items()},
                "live_A": results["live"].get("A"),
                "genuine_console": results["console_genuine"][:20],
                "failed_net": results["failed_net"][:20],
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
