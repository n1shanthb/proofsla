// Fresh-context verification of the public recorded host (local or deployed).
//
//   node scripts/demo/verify-public-deploy.mjs <baseUrl> [screenshotDir]
//
// Needs Playwright (any install). Set PLAYWRIGHT_DIR to a folder whose node_modules has it.
// Checks: routes render, no localhost/loopback requests, no non-GET requests, no failed assets,
// no console errors, no live-payment claims, mobile layout has no horizontal overflow.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const base = (process.argv[2] || "").replace(/\/$/, "");
const shotDir = process.argv[3];
if (!base) throw new Error("usage: verify-public-deploy.mjs <baseUrl> [screenshotDir]");
const req = createRequire(path.join(process.env.PLAYWRIGHT_DIR || process.cwd(), "package.json"));
const { chromium } = req("playwright");
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

const A = "4ec59686-af4f-4d40-9f48-2abdd97ec874"; // 15 Dec capture, scenario A (Paid)
const B = "86743519-7715-4e35-b1fa-6683da8876d2";
const C = "343fbabe-184d-4793-8ba3-8add3e21196b";
const D = "289ae72c-206b-4ad2-b24b-265d9cf2cb75";
const SCRIPTED_A = "6fccef38-f2ac-4c6f-b548-307cf78c9960";

const routes = [
  ["/", "landing"],
  ["/app", "overview"],
  ["/app/commitments", "commitments"],
  ["/app/commitments/new", "create"],
  [`/app/commitments/${A}`, "commitment-A"],
  [`/app/commitments/${B}`, "commitment-B"],
  [`/app/commitments/${C}`, "commitment-C"],
  [`/app/commitments/${D}`, "commitment-D"],
  [`/app/commitments/${SCRIPTED_A}`, "commitment-scripted-A"],
  ["/app/verification", "verification-list"],
  [`/app/verification/${A}`, "verification-A"],
  [`/app/verification/${C}`, "verification-C"],
  ["/app/settlements", "settlements"],
  [`/app/settlements/${A}`, "receipt-A"],
  [`/app/settlements/${D}`, "receipt-D"],
  [`/buyer/${A}`, "buyer-A"],
  [`/buyer/${C}`, "buyer-C"],
  ["/app/settings", "settings"],
  ["/demo", "demo"],
];

const problems = [];
const report = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });

async function visit(contextName, viewport) {
  const context = await browser.newContext({ viewport }); // fresh: no storage, no cache
  const page = await context.newPage();
  const requests = [];
  page.on("request", (r) => requests.push({ url: r.url(), method: r.method() }));
  page.on("requestfailed", (r) => problems.push(`${contextName}: request failed ${r.url()} ${r.failure()?.errorText}`));
  page.on("response", (r) => {
    if (r.status() >= 400) problems.push(`${contextName}: HTTP ${r.status()} ${r.url()}`);
  });
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${contextName}: console error ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`${contextName}: page error ${e.message}`));
  for (const [route, name] of routes) {
    const url = base + route;
    const res = await page.goto(url, { waitUntil: "networkidle" });
    if (!res || res.status() !== 200) problems.push(`${contextName}: ${route} -> ${res?.status()}`);
    await page.waitForTimeout(400);
    const text = await page.evaluate(() => document.body.innerText);
    if (/Application error|Unhandled Runtime Error|Backend unavailable|Failed to fetch|Unavailable\b/.test(text)) {
      problems.push(`${contextName}: ${route} shows an error state: ${text.slice(0, 160).replace(/\s+/g, " ")}`);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (viewport.width < 500 && overflow > 4) problems.push(`${contextName}: ${route} horizontal overflow ${overflow}px`);
    const overlay = await page.evaluate(() => !!document.querySelector("nextjs-portal, #__next-build-watcher"));
    if (overlay) problems.push(`${contextName}: ${route} Next.js dev overlay present`);
    const images = await page.evaluate(() =>
      [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src),
    );
    if (images.length) problems.push(`${contextName}: ${route} broken images ${images.join(",")}`);
    if (route === "/" || route.startsWith("/app") || route.startsWith("/buyer") || route === "/demo") {
      if (!(await page.locator("[data-testid=recorded-banner]").count()))
        problems.push(`${contextName}: ${route} missing recorded banner`);
    }
    report.push({ contextName, route, status: res?.status(), title: await page.title() });
    if (shotDir && contextName === "desktop") {
      await page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: false });
    }
    if (shotDir && contextName === "mobile" && ["landing", "buyer-A", "demo"].includes(name)) {
      await page.screenshot({ path: path.join(shotDir, `mobile-${name}.png`), fullPage: false });
    }
  }
  const host = new URL(base).host;
  for (const r of requests) {
    const u = new URL(r.url);
    if (["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(u.hostname) && u.host !== host) {
      problems.push(`${contextName}: loopback request ${r.method} ${r.url}`);
    }
    if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname) && !base.includes("localhost") && !base.includes("127.0.0.1")) {
      problems.push(`${contextName}: localhost request ${r.url}`);
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(r.method)) problems.push(`${contextName}: non-GET ${r.method} ${r.url}`);
    if (u.host !== host) problems.push(`${contextName}: third-party request ${r.url}`);
  }
  await context.close();
}

await visit("desktop", { width: 1440, height: 900 });
await visit("mobile", { width: 390, height: 844 });

// Recorded demo A-D buttons: click through, confirm no mutation calls and a recorded label.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const mutations = [];
  page.on("request", (r) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(r.method())) mutations.push(`${r.method()} ${r.url()}`);
  });
  await page.goto(base + "/demo", { waitUntil: "networkidle" });
  const titles = { A: "A · Qualifying breach", B: "B · Healthy service", C: "C · Conflicting evidence", D: "D · Replay & reconciliation" };
  const expected = { A: /SETTLED/, B: /CANCELLED/, C: /UNKNOWN/, D: /PAID/ };
  for (const s of ["A", "B", "C", "D"]) {
    await page.getByRole("button", { name: titles[s] }).click();
    await page.getByRole("button", { name: "Load recorded scenario" }).click();
    await page.getByText("Sanitized artifact loaded (not a new payment)").waitFor({ timeout: 15000 });
    const link = page.locator('a[href^="/app/commitments/"]').first();
    const href = await link.getAttribute("href");
    await link.click();
    await page.waitForURL("**" + href, { timeout: 15000 });
    await page.waitForFunction(
      () => document.querySelector("main") && !/Loading commitment/i.test(document.querySelector("main").innerText),
      null,
      { timeout: 20000 },
    );
    const body = await page.evaluate(() => document.querySelector("main").innerText);
    const ok = !!href && expected[s].test(body.replace(/\s+/g, " "));
    if (!ok) problems.push(`demo ${s}: commitment page via ${href} missing expected state`);
    report.push({ demo: s, commitmentPage: href, ok });
    if (shotDir && s === "A") await page.screenshot({ path: path.join(shotDir, "demo-scenario-A-commitment.png") });
    await page.goto(base + "/demo", { waitUntil: "networkidle" });
  }
  if (mutations.length) problems.push(`demo: mutation requests ${mutations.join(", ")}`);
  await context.close();
}

await browser.close();
console.log(JSON.stringify({ base, checked: report.length, problems }, null, 2));
if (process.env.VERBOSE) console.log(JSON.stringify(report, null, 2));
process.exit(problems.length ? 1 : 0);
