# Phase 3 — Product frontend deliverable

Theme: **Gradient Tech (Theme 7)** violet/periwinkle identity from `design-kit/ProofSLA-UI-Kit/`.

Preserve checkpoints: `3c34dab` (gate), `60752d3` (Phase 2). Backend and Windows-native Fiber config unchanged except one additive read API.

## Route inventory

| Route | Purpose |
|---|---|
| `/` | Product landing |
| `/app` | Vendor overview (live Fiber + commitments) |
| `/app/commitments` | Commitment list + filters |
| `/app/commitments/new` | Guided create → fund → Received confirm |
| `/app/commitments/[id]` | Commitment detail + lifecycle |
| `/app/verification` | Commitment picker for evidence |
| `/app/verification/[id]` | Evidence panel + signed observations |
| `/app/settlements` | Paid / cancelled / unresolved |
| `/app/settlements/[id]` | Settlement receipt |
| `/buyer/[id]` | Buyer-facing commitment view |
| `/demo` | Judge scenarios A–D (LIVE / RECORDED) |
| `/app/settings` | Network, API health, demo identity notes |
| `/api/recorded/[...path]` | Serves sanitized `evidence/testnet` JSON |

## API integration inventory

All via typed client `apps/web/src/lib/api.ts` → `NEXT_PUBLIC_API_URL` (default `http://127.0.0.1:8000`):

| Frontend call | Backend |
|---|---|
| `health` | `GET /health` |
| `fiberStatus` | `GET /fiber/status` |
| `listCommitments` / `getCommitment` | `GET /commitments`, `GET /commitments/{id}` |
| `createCommitment` | `POST /commitments` |
| `fund` / `activate` / `refresh` | matching `POST ...` |
| `evaluate` | `POST /commitments/{id}/evaluate` |
| `listObservations` | `GET /commitments/{id}/observations` (**new**, Phase 3) |
| `settle` / `cancel` / `reconcile` | matching `POST ...` |
| `runProbes` | `POST /demo/run-probes` |
| `setDemoMode` | demo app `POST /admin/mode/{mode}` on `:8100` |

State bindings use `isFundedCoverage` / `isPaidRebate` from actual `fiber_status` + `commercial_status` (never a UI-only success flag).

## Local startup

```powershell
# Fiber nodes (Windows-native) — already configured from Phase 1/2
# API
cd E:\proofcla\apps\api
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Demo endpoint (for live probes)
cd E:\proofcla
python -m scripts.demo_service   # or existing demo entry on :8100

# Web
cd E:\proofcla\apps\web
copy .env.local.example .env.local   # if needed
npx next dev -p 3000
```

Env (`apps/web/.env.local`):

- `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000`
- `NEXT_PUBLIC_DEMO_URL=http://127.0.0.1:8100`

## Live demo instructions

1. Ensure Fiber vendor/buyer nodes + channel ready; API `:8000`; demo `:8100`; web `:3000`.
2. Open `/demo` → select **LIVE** (explicit — never auto-falls back to recorded).
3. Run scenarios A–D one at a time; wait for step completion; use retry/reset on failure.
4. Confirm Received / Paid / capacity via commitment detail and Fiber status — not UI optimism.

## Recorded replay instructions

1. Open `/demo` → **RECORDED**.
2. Pick scenario A–D → **Load recorded scenario**.
3. Artifacts load from `evidence/testnet/<run>/` via `/api/recorded/...`.
4. Labels state these are sanitized prior testnet artifacts — not newly executed payments.

## Screenshots

`evidence/frontend-screenshots/01-landing.png` … `11-settings.png`

## Known limitations

- Role switcher is a **demo identity** label, not authentication.
- Live A–D through the UI require running Fiber + API + demo; recorded mode works offline for evidence inspection.
- Playwright E2E suite not added in this checkpoint; browser QA + unit tests + production build verified.
- Capacity restore for scenario B still depends on Fiber offered TLC readback (same Phase 2 semantics).
- No production deploy; mainnet remains disabled.

## Test results (this checkpoint)

- `python -m pytest tests/unit` → **10 passed**
- `npm run lint` → **clean**
- `npm run build` → **success** (Next.js 15.2.4)
- Browser: all 11 primary routes rendered against live API; recorded scenario A loaded successfully
- Additive API: `GET /commitments/{id}/observations` returned 4 stored observations for a settled breach commitment
