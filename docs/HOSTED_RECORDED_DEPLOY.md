# Hosted recorded-evidence deployment

**Status (18 Dec 2026): deployed.** Production alias: https://proofsla-chi.vercel.app (Vercel project `nalvis/proofsla`, Hobby plan, project root `apps/web`). Fresh-context verification of the live site is in [`submission/VALIDATION.md`](submission/VALIDATION.md).

## Goal

Public judges can open a **read-only recorded** ProofSLA UI without any access to:

- Live Fiber RPC
- Mutation API (`fund` / `settle` / `cancel` / `run-probes`)
- Preimages or probe signing keys
- Localhost services

## Architecture

| Layer | Public host | Local demo machine |
|---|---|---|
| Next.js UI | Yes (Vercel) | Yes |
| Sanitized recorded JSON, static under `public/recorded/` | Yes | Yes |
| FastAPI `:8000` | **No** | Yes (private) |
| Fiber nodes | **No** | Yes (localhost RPC) |
| Demo endpoint `:8100` | **No** | Yes |

Recorded data on the public host:

| Run | Used by | Source |
|---|---|---|
| `public/recorded/e2e-20261213T143216Z/` | Scripted-run commitments in the workspace, Fiber status snapshot, the 13 Dec cancel readback cited by guided-demo scenario B | `evidence/testnet/e2e-20261213T143216Z/` (the public `SUMMARY.json` uses a relative evidence path) |
| `public/recorded/capture-20261215T061041Z/scenarios.json` | Guided demo A–D, workspace, commitment, buyer, verification, settlement pages | Exported read-only from the local DB by `scripts/demo/export_recorded_capture.py`. Allowlisted fields only; no settlement lock, preimage or key material. |

## How recorded mode works

`NEXT_PUBLIC_PROOFSLA_MODE=recorded` is pinned in `apps/web/vercel.json` (`build.env`), so a Vercel build cannot silently fall back to live mode.

- `apps/web/src/lib/api.ts` selects `recordedApi` (`recorded-api.ts`) instead of the live client. It reads static files from `/recorded/...` on the CDN and never calls `127.0.0.1:8000`.
- Every mutating method (`fund`, `settle`, `cancel`, `run-probes`, ...) throws a 403 `ApiError`. Hiding buttons is not relied on.
- Re-evaluate and reconcile buttons show **stored** results, labelled as recorded replays.
- A banner on every app page, and on the landing page, says the site is recorded and read-only.
- Evidence files are served with `X-ProofSLA-Evidence: recorded-sanitized`.

Do **not** set `NEXT_PUBLIC_API_URL` to any publicly reachable API.

## Deploy

```powershell
cd apps/web
npm ci
npm run build        # recorded mode comes from vercel.json build.env; set it locally too
npx vercel deploy --prod
```

Requires `npx vercel login` and access to the Vercel scope. No paid plan is needed. Next.js is pinned to 15.5.31 because Vercel blocks deployments of earlier 15.x releases with known vulnerabilities.

## Verify a deployment

```powershell
$env:PLAYWRIGHT_DIR = "<path containing node_modules/playwright>"
node scripts/demo/verify-public-deploy.mjs https://proofsla-chi.vercel.app build/verify
```

The script opens a fresh browser context and checks 19 routes at 1440×900, 1366×768 and 390×844 plus guided-demo scenarios A–D. It fails on loopback or third-party requests, non-GET requests, failed assets, console errors, dev overlays, broken images, mobile overflow, or a missing recorded banner.

`scripts/demo/verify-guided-demo.mjs <baseUrl> [shotDir]` drives the guided replay at the same three viewports: four full autoplays (timed), rapid scenario switching, reset/restart/pause/next/skip, deep links and refresh, the buyer certificate, signed evidence, settlement receipts, reconciliation visibility, explorer URLs (plus a read-only `get_transaction` on public CKB testnet RPC), the read-only creation walkthrough, and no mutation requests or browser errors.

## Local verification of hosted mode

```powershell
cd apps/web
$env:NEXT_PUBLIC_PROOFSLA_MODE = 'recorded'
npm run build
npx next start -p 3000
# Open /demo. The guided replay plays A–D from static recorded JSON without the API on :8000.
# Without NEXT_PUBLIC_PROOFSLA_MODE=recorded, /demo also shows the live testnet runner for the local nodes.
```

## Known notes

- The production alias is public. Deployment-specific `*.vercel.app` URLs sit behind Vercel Authentication on this team, so share the alias.
- The Vercel project is under a team scope that also holds unrelated projects; this project is separate.
- `npm audit` reports a `postcss` finding nested in `next` that needs a major Next.js upgrade to clear. Not changed.
