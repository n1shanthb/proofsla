# Phase 3.1 — Visual fidelity overhaul

Gradient Tech shell and page layouts brought closer to `design-kit/ProofSLA-UI-Kit` references while preserving Phase 1–3 backend/Fiber invariants.

## Checkpoint chain (this run)

| Commit | Change |
|---|---|
| `460fad7` | Indigo sidebar shell + exact nav active matching |
| `3ac73cc` | PageHeader / MetricCard / Stepper / KeyValue |
| `8690409` | Landing two-column hero |
| `5b1ba4e` | Overview KPI + split panels |
| `706de79` | Commitments data table |
| `da98cac` | Create wizard stepper + summary |
| `8d5df9b` | Commitment detail centerpiece |
| `58ebb41` | Buyer certificate |
| `72adee9` | Verification evidence chain |
| `e8913ef` | Settlements table + receipt |
| `758073a` | Judge demo actors + flow |
| `c511007` | Settings panels |
| `d9b731a` | Verification Card focus fix |
| `7229cbc` | Resilient Fiber status loading |

## Desktop screenshots (1440×900)

`evidence/frontend-screenshots/phase-3.1/v31-01-landing.png` … `v31-11-settings.png`

Prior Phase 3 captures remain in `evidence/frontend-screenshots/` (01–11) for before/after comparison.

## Visual fixes delivered

- Deep indigo sidebar (`#211D59`) with wordmark, gradient active nav, network panel
- Desktop keeps sidebar through tablet (compact icons 768–1023); mobile drawer — not horizontal tabs at ~958px
- Overview no longer stays highlighted on nested `/app/*` routes
- Dense tables / split grids instead of oversized stacked cards
- Buyer certificate, evidence chain, financial receipt, judge actors

## Tests

- `npm run build` — success
- `npm run lint` — clean (prior run)
- `pytest tests/unit` — 10 passed

## Known limitations

- Fiber nodes were down during final screenshot pass → capacity/pubkey panels show unavailable; commitments still render from API
- Live judge scenarios need Fiber + demo `:8100`
- Next.js Dev Tools badge appears only in `next dev`, not production build
