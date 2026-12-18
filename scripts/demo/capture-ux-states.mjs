// Capture key public pages at three viewports for before/after UX comparison.
//   PLAYWRIGHT_DIR=<dir with node_modules/playwright> node scripts/demo/capture-ux-states.mjs <baseUrl> <outDir>
// Read-only: recorded pages only; no payment state is created or altered.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const base = (process.argv[2] || "").replace(/\/$/, "");
const out = process.argv[3];
if (!base || !out) throw new Error("usage: capture-ux-states.mjs <baseUrl> <outDir>");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_DIR || process.cwd(), "package.json"))("playwright");
fs.mkdirSync(out, { recursive: true });

const A = "4ec59686-af4f-4d40-9f48-2abdd97ec874";
const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1366", width: 1366, height: 768 },
  { name: "390", width: 390, height: 844 },
];
const ROUTES = [
  ["landing", "/"],
  ["overview", "/app"],
  ["demo", "/demo"],
  ["verification-list", "/app/verification"],
  ["create", "/app/commitments/new"],
  ["receipt-A", `/app/settlements/${A}`],
];

const browser = await chromium.launch({ channel: "chrome", headless: true });
for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await context.newPage();
  for (const [name, route] of ROUTES) {
    await page.goto(base + route, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, `${vp.name}-${name}.png`) });
    console.log("captured", vp.name, name);
  }
  await context.close();
}
await browser.close();
