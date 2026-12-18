// End-to-end checks for the guided replay and the public recorded workspace.
//
//   PLAYWRIGHT_DIR=<dir with node_modules/playwright> node scripts/demo/verify-guided-demo.mjs <baseUrl> [shotDir]
//
// Read-only: drives recorded pages only. Also confirms the funding transactions exist on
// CKB testnet through a public JSON-RPC read (get_transaction); nothing is sent or signed.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const base = (process.argv[2] || "").replace(/\/$/, "");
const shotDir = process.argv[3];
if (!base) throw new Error("usage: verify-guided-demo.mjs <baseUrl> [shotDir]");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_DIR || process.cwd(), "package.json"))("playwright");
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

const CAPTURE = "capture-20261215T061041Z";
const IDS = {
  A: "4ec59686-af4f-4d40-9f48-2abdd97ec874",
  B: "86743519-7715-4e35-b1fa-6683da8876d2",
  C: "343fbabe-184d-4793-8ba3-8add3e21196b",
  D: "289ae72c-206b-4ad2-b24b-265d9cf2cb75",
};
const SCRIPTED = { A: "6fccef38-f2ac-4c6f-b548-307cf78c9960", D: "8b885bc9-cc96-4d29-81ae-e3b4483f4536" };
const FUNDING_TX = {
  capture: "0x010aa1e975e3b2fb984e465614a528f7c5958dbd297bdf0071e821bbe10c873b",
  scripted: "0x34d8f088bc0b5e29b4a441655ac9102baae9a3bb2ddac5e70631c4014d9ddbbc",
};
const FINAL_STEP = { A: "settled_paid", B: "cancelled", C: "final_state", D: "reconciled" };
const VIEWPORTS = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "390x844", width: 390, height: 844 },
];

const problems = [];
const results = [];
const host = new URL(base).host;
const fail = (msg) => problems.push(msg);
const pass = (name, detail = "") => results.push({ check: name, ok: true, detail });
function check(cond, name, detail = "") {
  if (cond) pass(name, detail);
  else fail(`${name}${detail ? `: ${detail}` : ""}`);
}

const capture = await (await fetch(`${base}/recorded/${CAPTURE}/scenarios.json`)).json();
const clock = (s) => {
  let v = s.replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  if (!/Z$/.test(v)) v += "Z";
  return `${new Date(v).toISOString().slice(11, 23)} UTC`;
};

const browser = await chromium.launch({ channel: "chrome", headless: true });

function instrument(page, ctx) {
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["GET", "HEAD", "OPTIONS"].includes(r.method())) fail(`${ctx}: mutation request ${r.method()} ${r.url()}`);
    if (u.host !== host) fail(`${ctx}: third-party request ${r.url()}`);
    const isPageOrAsset = /^\/(app|recorded|buyer|demo|_next)(\/|$)/.test(u.pathname);
    if (/\/(fund|settle|cancel|activate|probes|reconcile|commitments)\b/.test(u.pathname) && !isPageOrAsset)
      fail(`${ctx}: API-like request ${r.url()}`);
  });
  page.on("requestfailed", (r) => {
    if (!/net::ERR_ABORTED/.test(r.failure()?.errorText ?? "")) fail(`${ctx}: request failed ${r.url()} ${r.failure()?.errorText}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) fail(`${ctx}: HTTP ${r.status()} ${r.url()}`);
  });
  page.on("console", (m) => {
    if (m.type() === "error") fail(`${ctx}: console error ${m.text()}`);
  });
  page.on("pageerror", (e) => fail(`${ctx}: page error ${e.message}`));
}

const stage = (page) => page.getByTestId("stage");
const attr = (page, name) => stage(page).getAttribute(name);

async function noWindowsPaths(page, ctx) {
  const text = await page.evaluate(() => document.body.innerText);
  if (/[A-Za-z]:\\[A-Za-z]/.test(text)) fail(`${ctx}: Windows filesystem path visible`);
}

async function fullReplay(page, vp, s) {
  await page.getByTestId(`scenario-card-${s}`).click();
  await page.waitForFunction((id) => new URL(location.href).searchParams.get("scenario") === id, s);
  check((await attr(page, "data-index")) === "-1", `${vp}: ${s} selection starts clean`);
  check((await page.getByTestId("outcome-panel").count()) === 0, `${vp}: ${s} no stale outcome after select`);
  const t0 = Date.now();
  await page.getByTestId("play-demo").click();
  await page.waitForFunction(() => document.querySelector('[data-testid="stage"]')?.dataset.finished === "true", null, {
    timeout: 40000,
  });
  const secs = (Date.now() - t0) / 1000;
  check(secs >= 11 && secs <= 21, `${vp}: ${s} autoplay duration`, `${secs.toFixed(1)}s`);
  const key = await page.getByTestId("current-step").getAttribute("data-step-key");
  check(key === FINAL_STEP[s], `${vp}: ${s} final step`, key);
  const panel = page.getByTestId("outcome-panel");
  await panel.waitFor({ timeout: 5000 });
  check((await panel.getAttribute("data-scenario")) === s, `${vp}: ${s} outcome matches scenario`);
  check((await page.getByTestId("outcome-commitment").innerText()).trim() === IDS[s], `${vp}: ${s} outcome commitment id`);
  const outcomeText = await panel.innerText();
  const buyer = await page.getByTestId("node-buyer-status").innerText();
  const receipt = await panel.getByRole("link", { name: /View receipt/ }).count();
  if (s === "A" || s === "D") {
    check(/Paid 1 CKB/.test(buyer), `${vp}: ${s} buyer node Paid`, buyer);
    check(receipt === 1, `${vp}: ${s} receipt action present`);
  } else {
    check(/No payout/.test(buyer), `${vp}: ${s} buyer node no payout`, buyer);
    check(receipt === 0, `${vp}: ${s} no receipt action`);
  }
  if (s === "B") {
    const note = await page.getByTestId("capacity-note").innerText();
    check(/not demonstrated/.test(note), `${vp}: B does not claim restoration for 15 Dec run`);
  }
  if (s === "C") check(/ACTIVE · RECEIVED · UNKNOWN/.test(outcomeText), `${vp}: C preserves actual statuses`);
  if (s === "D") {
    const reconciled = capture.scenarios.D.events.find((e) => e.kind === "reconciled");
    check(reconciled.detail.second_payment_created === false, `artifact: D second_payment_created false`);
    const tl = await page.getByTestId("timeline").innerText();
    check(/second_payment_created: false/.test(tl), `${vp}: D timeline shows second_payment_created: false`);
  }
  const actions = [
    ["link", "View buyer certificate", `/buyer/${IDS[s]}`],
    ["link", "Inspect evidence", `/app/verification/${IDS[s]}`],
    ["button", "Replay"],
    ["button", /Try another scenario/],
    ["button", "Expand raw technical evidence"],
  ];
  for (const [role, name, href] of actions) {
    const loc = panel.getByRole(role, { name, exact: typeof name === "string" });
    const ok = (await loc.count()) === 1 && (!href || (await loc.getAttribute("href")) === href);
    check(ok, `${vp}: ${s} action ${name}`);
  }
  // Timeline timestamps must be the recorded event times.
  const times = await page.locator('[data-testid="timeline"] .font-mono').allInnerTexts();
  const recorded = new Set([
    ...capture.scenarios[s].events.map((e) => clock(e.created_at)),
    ...capture.scenarios[s].observations.map((o) => clock(o.observed_at)),
    clock(capture.scenarios[s].commitment.updated_at),
  ]);
  const invented = times.filter((t) => t !== "—" && !recorded.has(t));
  check(invented.length === 0, `${vp}: ${s} timeline times all recorded`, invented.join(","));
  if (shotDir) await page.screenshot({ path: path.join(shotDir, `${vp}-demo-${s}-result.png`) });
}

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await context.newPage();
  instrument(page, vp.name);
  await page.goto(`${base}/demo`, { waitUntil: "networkidle" });

  // First viewport content.
  const fold = await page.evaluate(() => {
    const vis = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight && r.width > 0;
    };
    return {
      play: vis('[data-testid="play-demo"]'),
      disclosure: vis('[data-testid="replay-disclosure"]'),
      amount: vis('[data-testid="hero-amount"]'),
      cards: ["A", "B", "C", "D"].every((s) => vis(`[data-testid="scenario-card-${s}"]`)),
      liveCard: /LIVE TESTNET/.test(document.body.innerText),
    };
  });
  check(fold.play && fold.disclosure && fold.amount && fold.cards, `${vp.name}: first viewport has play, disclosure, 1 CKB, 4 cards`, JSON.stringify(fold));
  check(!fold.liveCard, `${vp.name}: no disabled live card on public build`);
  check(/1 CKB/.test(await page.getByTestId("hero-amount").innerText()), `${vp.name}: 1 CKB rebate visible`);
  if (shotDir) await page.screenshot({ path: path.join(shotDir, `${vp.name}-demo-idle.png`) });

  for (const s of ["A", "B", "C", "D"]) await fullReplay(page, vp.name, s);

  // Mid-animation screenshot.
  await page.getByTestId("scenario-card-A").click();
  await page.getByTestId("play-demo").click();
  await page.waitForTimeout(5600);
  if (shotDir) await page.screenshot({ path: path.join(shotDir, `${vp.name}-demo-A-mid.png`) });

  // Rapid switching during playback: nothing from the old run may survive or advance.
  for (const s of ["B", "C", "D", "B", "D"]) {
    await page.getByTestId(`scenario-card-${s}`).click();
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(3200);
  check(
    (await attr(page, "data-scenario")) === "D" && (await attr(page, "data-index")) === "-1" && (await attr(page, "data-playing")) === "false",
    `${vp.name}: rapid switching leaves clean scenario D`,
  );
  check((await page.getByTestId("outcome-panel").count()) === 0, `${vp.name}: no stale outcome after rapid switching`);
  check(/Reconciled/.test(await page.getByTestId("timeline").innerText()), `${vp.name}: timeline belongs to D after switching`);
  check(new URL(page.url()).searchParams.get("scenario") === "D", `${vp.name}: URL follows selection`);

  // Reset during animation.
  await page.getByTestId("play-demo").click();
  await page.waitForTimeout(4000);
  const midIndex = Number(await attr(page, "data-index"));
  await page.getByTestId("ctl-reset").click();
  await page.waitForTimeout(2600);
  check(
    midIndex > 0 && (await attr(page, "data-index")) === "-1" && (await attr(page, "data-playing")) === "false",
    `${vp.name}: reset during animation clears run`,
    `mid index ${midIndex}`,
  );
  check((await page.getByTestId("current-step").getAttribute("data-step-key")) === "idle", `${vp.name}: reset shows idle step`);

  // Restart during animation, then pause / next / skip.
  await page.getByTestId("play-demo").click();
  await page.waitForTimeout(3500);
  await page.getByTestId("ctl-restart").click();
  await page.waitForTimeout(600);
  check(Number(await attr(page, "data-index")) <= 0, `${vp.name}: restart rewinds`);
  await page.getByTestId("ctl-play").click(); // pause
  const pausedAt = await attr(page, "data-index");
  await page.waitForTimeout(2500);
  check((await attr(page, "data-index")) === pausedAt && (await attr(page, "data-playing")) === "false", `${vp.name}: pause holds position`);
  await page.getByTestId("ctl-next").click();
  check(Number(await attr(page, "data-index")) === Number(pausedAt) + 1, `${vp.name}: next advances one step`);
  await page.getByTestId("ctl-skip").click();
  check((await attr(page, "data-finished")) === "true", `${vp.name}: skip to result`);

  // Raw evidence.
  await page.getByTestId("raw-toggle").click();
  const raw = await page.getByTestId("raw-json").innerText();
  check(raw.includes(IDS.D) && raw.includes("signature_hex"), `${vp.name}: raw evidence shows D signed data`);
  await noWindowsPaths(page, `${vp.name} /demo`);

  // Deep links and refresh.
  await page.goto(`${base}/demo?scenario=C`, { waitUntil: "networkidle" });
  check((await page.getByTestId("scenario-card-C").getAttribute("aria-checked")) === "true", `${vp.name}: deep link selects C`);
  await page.reload({ waitUntil: "networkidle" });
  check((await attr(page, "data-scenario")) === "C" && (await attr(page, "data-index")) === "-1", `${vp.name}: refresh keeps C, clean state`);
  await page.goto(`${base}/demo?scenario=D&view=result`, { waitUntil: "networkidle" });
  await page.getByTestId("outcome-panel").waitFor({ timeout: 8000 });
  check((await page.getByTestId("outcome-panel").getAttribute("data-scenario")) === "D", `${vp.name}: result deep link opens D outcome`);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByTestId("outcome-panel").waitFor({ timeout: 8000 });
  pass(`${vp.name}: result deep link survives refresh`);
  await page.goto(`${base}/demo?scenario=Z`, { waitUntil: "networkidle" });
  check((await attr(page, "data-scenario")) === "A", `${vp.name}: invalid scenario falls back to A`);
  await context.close();
}

// Workspace pages (desktop, fresh context).
{
  const vp = "workspace";
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  instrument(page, vp);
  const mainText = async () => {
    await page.waitForFunction(() => !/Loading/.test(document.querySelector("main")?.innerText ?? "Loading"), null, { timeout: 20000 });
    await page.waitForTimeout(300);
    return page.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " "));
  };

  // Landing CTA.
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  const cta = page.getByRole("link", { name: /Try interactive demo/ }).first();
  check((await cta.getAttribute("href")) === "/demo", "landing: Try interactive demo -> /demo");
  check((await page.locator("[data-testid=recorded-banner]").count()) === 1, "landing: single recorded banner");

  // Overview.
  await page.goto(`${base}/app`, { waitUntil: "networkidle" });
  let t = await mainText();
  check((await page.getByRole("link", { name: /Start guided demo/ }).count()) >= 1, "overview: Start guided demo CTA");
  check(/Historical totals/.test(t) && /not balances held today/.test(t), "overview: historical totals labelled");
  check(/Channel snapshot/.test(t) && /point-in-time/i.test(t), "overview: channel snapshot labelled separately");
  check((await page.locator("[data-testid=recorded-banner]").count()) === 1, "overview: single recorded banner");

  // Verification listing statuses.
  await page.goto(`${base}/app/verification`, { waitUntil: "networkidle" });
  t = await mainText();
  check(!/Awaiting funding/.test(t), "verification list: no 'Awaiting funding' on funded/cancelled records");
  check(/Hold cancelled — no payout/.test(t), "verification list: cancelled shows 'Hold cancelled'");
  check(/Funded — evidence inconclusive, no payout/.test(t), "verification list: C shows inconclusive");

  // Signed evidence.
  await page.goto(`${base}/app/verification/${IDS.A}`, { waitUntil: "networkidle" });
  t = await mainText();
  check((t.match(/HTTP 503/g) ?? []).length >= 4 && /sig [0-9a-f]{12}/.test(t), "evidence A: 4 signed 503 observations");
  check(/Evaluated at 15 Dec 2026, 06:10:47 UTC/.test(t) && /all_probes_breach_threshold/.test(t), "evidence A: original evaluation time + reason");
  let explorer = await page.getByTestId("funding-explorer-link").getAttribute("href");
  check(explorer === `https://pudge.explorer.nervos.org/transaction/${FUNDING_TX.capture}`, "evidence A: explorer URL strips output index", explorer);
  await noWindowsPaths(page, "evidence A");

  // Buyer certificate with original times + replay viewed at.
  await page.goto(`${base}/buyer/${IDS.A}`, { waitUntil: "networkidle" });
  t = await mainText();
  check(/Compensation paid/.test(t) && /Receiver Paid \(recorded\): 15 Dec 2026, 06:10:48 UTC/.test(t), "buyer A: paid with recorded time");
  check(!/Replay viewed at/.test(t), "buyer A: no replay time before replay");
  await page.getByRole("button", { name: /Show recorded verification/ }).click();
  await page.getByTestId("replay-viewed-at").waitFor({ timeout: 8000 });
  t = await mainText();
  check(/Evidence evaluated \(recorded\): 15 Dec 2026, 06:10:47 UTC/.test(t), "buyer A: original evaluation time preserved after replay");

  // Settlement receipts + reconciliation visibility.
  await page.goto(`${base}/app/settlements/${IDS.A}`, { waitUntil: "networkidle" });
  t = await mainText();
  check(/Recorded: receiver-confirmed Paid/.test(t) && /Receiver Paid recorded at 15 Dec 2026, 06:10:48 UTC/.test(t), "receipt A: paid + recorded time");
  check((await page.getByRole("button", { name: /reconciliation/ }).count()) === 0, "receipt A: no reconcile action without artifact");
  explorer = await page.getByTestId("funding-explorer-link").getAttribute("href");
  check(explorer === `https://pudge.explorer.nervos.org/transaction/${FUNDING_TX.capture}`, "receipt A: explorer URL", explorer);
  if (shotDir) await page.screenshot({ path: path.join(shotDir, "receipt-A.png") });

  await page.goto(`${base}/app/settlements/${IDS.D}`, { waitUntil: "networkidle" });
  await mainText();
  await page.getByRole("button", { name: "Show recorded reconciliation" }).click();
  const rec = await page.getByTestId("reconcile-result").innerText();
  check(/second_payment_created:\s*false/.test(rec) && /Invoice Paid/.test(rec), "receipt D: recorded reconciliation false", rec.replace(/\s+/g, " "));

  await page.goto(`${base}/app/settlements/${SCRIPTED.A}`, { waitUntil: "networkidle" });
  await mainText();
  check((await page.getByRole("button", { name: /reconciliation/ }).count()) === 0, "receipt scripted A: no reconcile action");
  explorer = await page.getByTestId("funding-explorer-link").getAttribute("href");
  check(explorer === `https://pudge.explorer.nervos.org/transaction/${FUNDING_TX.scripted}`, "receipt scripted A: explorer URL", explorer);
  await page.goto(`${base}/app/settlements/${SCRIPTED.D}`, { waitUntil: "networkidle" });
  await mainText();
  check((await page.getByRole("button", { name: "Show recorded reconciliation" }).count()) === 1, "receipt scripted D: reconcile action present");

  // Commitment detail cancelled B.
  await page.goto(`${base}/app/commitments/${IDS.B}`, { waitUntil: "networkidle" });
  t = await mainText();
  check(/Hold cancelled/.test(t) && /output #0/.test(t), "commitment B: cancelled + parsed out point");

  // Create walkthrough: no dead ends, no submission.
  await page.goto(`${base}/app/commitments/new`, { waitUntil: "networkidle" });
  t = await mainText();
  check(/Read-only walkthrough/i.test(t), "create: labelled read-only walkthrough");
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Continue to funding \(walkthrough\)/ }).click();
  await page.getByTestId("walkthrough-fund").waitFor();
  t = await mainText();
  check(/06:10:44\.530 UTC/.test(t), "create: funding step shows recorded Open time");
  await page.getByRole("button", { name: /Next: confirm Received/ }).click();
  await page.getByTestId("walkthrough-received").waitFor();
  t = await mainText();
  check(/06:10:46\.282 UTC/.test(t), "create: confirm step shows recorded Received time");
  check((await page.getByRole("link", { name: /Watch the full run in the guided demo/ }).getAttribute("href")) === "/demo?scenario=A", "create: ends at guided demo link");
  check(!/Step failed|403|disabled on the public host/i.test(t), "create: no error dead end");
  await context.close();
}

await browser.close();

// The funding transactions the explorer links point to exist on CKB testnet (read-only RPC).
for (const [name, tx] of Object.entries(FUNDING_TX)) {
  try {
    const res = await fetch("https://testnet.ckb.dev/rpc", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_transaction", params: [tx] }),
    });
    const body = await res.json();
    const status = body?.result?.tx_status?.status;
    check(status === "committed", `testnet: funding tx ${name} committed`, `${tx} ${status}`);
  } catch (e) {
    fail(`testnet: could not query ${name} ${tx}: ${e}`);
  }
}

console.log(JSON.stringify({ base, passed: results.length, problems }, null, 2));
if (process.env.VERBOSE) console.log(JSON.stringify(results, null, 2));
process.exit(problems.length ? 1 : 0);
