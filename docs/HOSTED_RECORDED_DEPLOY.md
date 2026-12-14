# Hosted recorded-evidence deployment (P0-2)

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
| `/api/recorded/*` sanitized JSON | Yes (bundled under `public/recorded/`) | Yes |
| FastAPI `:8000` | **No** | Yes (private) |
| Fiber nodes | **No** | Yes (localhost RPC) |
| Demo endpoint `:8100` | **No** | Yes |

Env for public host (`apps/web/.env.recorded.example`):

```
NEXT_PUBLIC_PROOFSLA_MODE=recorded
```

Do **not** set `NEXT_PUBLIC_API_URL` to any publicly reachable API.

## Client-side isolation (defense in depth)

`apps/web/src/lib/api.ts` refuses non-GET calls when `NEXT_PUBLIC_PROOFSLA_MODE=recorded` (HTTP 403 style `ApiError`).  
Demo LIVE mode is disabled in the UI when recorded host mode is active.

Hiding buttons alone is insufficient — the client guard blocks mutation attempts even if UI is bypassed. The mutation API itself must remain off the public internet.

## Vercel deploy (approval required before public publish)

From `apps/web`:

```powershell
cd apps/web
copy .env.recorded.example .env.local
# Ensure NEXT_PUBLIC_PROOFSLA_MODE=recorded
npm install
npm run build
npx vercel --yes
# or: vercel --prod  (only after human approval)
```

Project root for Vercel should be `apps/web` (see `vercel.json`).

Sanitized evidence is copied to `public/recorded/e2e-20261213T143216Z/` (and may be refreshed from `evidence/testnet/` before release).

## Local verification of hosted mode

```powershell
cd apps/web
$env:NEXT_PUBLIC_PROOFSLA_MODE='recorded'
npm run build
npx next start -p 3000
# Open /demo — LIVE disabled; recorded A–D load without API :8000
```

## Labels

- Banner on `/demo` states public recorded host.
- LIVE TESTNET card remains visible but disabled with explanation.
- Recorded artifacts are stamped `X-ProofSLA-Evidence: recorded-sanitized`.
