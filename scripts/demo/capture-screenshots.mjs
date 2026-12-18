// Capture product screenshots (1440x900) from the public recorded host.
//   PLAYWRIGHT_DIR=<dir with node_modules/playwright> node scripts/demo/capture-screenshots.mjs <baseUrl> [outDir]
// Pages show recorded, sanitized testnet evidence. No payment state is created or altered.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const base = (process.argv[2] || "").replace(/\/$/, "");
const out = process.argv[3] || "docs/screenshots";
if (!base) throw new Error("usage: capture-screenshots.mjs <baseUrl> [outDir]");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_DIR || process.cwd(), "package.json"))("playwright");
fs.mkdirSync(out, { recursive: true });

const A = "4ec59686-af4f-4d40-9f48-2abdd97ec874"; // 15 Dec capture: breach -> receiver Paid
const C = "343fbabe-184d-4793-8ba3-8add3e21196b"; // 15 Dec capture: funded hold (Received), UNKNOWN evidence

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();

async function ready() {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(
    () => {
      const t = (document.querySelector("main") || document.body).innerText;
      return !/Loading (commitment|evidence|receipt|buyer|overview|settings|commitments|verification|settlements)/i.test(t);
    },
    null,
    { timeout: 20000 },
  );
  await page.waitForTimeout(400);
}
async function shot(route, name, prep) {
  await page.goto(base + route, { waitUntil: "networkidle" });
  await ready();
  if (prep) await prep();
  await page.screenshot({ path: path.join(out, name) });
  console.log("captured", name, route);
}

await shot("/", "01-landing.png");
await shot("/app", "02-vendor-dashboard.png");
await shot("/app/commitments/new", "03-commitment-creation.png");
await shot(`/app/commitments/${C}`, "04-funded-commitment.png");
await shot(`/buyer/${A}`, "05-buyer-verification.png");
await shot(`/app/verification/${A}`, "06-signed-evidence.png");
await shot(`/app/settlements/${A}`, "07-settlement-receipt.png");
await shot("/demo?scenario=A", "08-judge-demo.png", async () => {
  await page.getByTestId("play-demo").click();
  // Mid-replay: the 1 CKB has reached the hold and the probes are reporting.
  await page.waitForFunction(() => Number(document.querySelector('[data-testid="stage"]')?.dataset.index) >= 5, null, {
    timeout: 20000,
  });
  await page.getByTestId("ctl-play").click();
  await page.waitForTimeout(700);
});
await browser.close();
