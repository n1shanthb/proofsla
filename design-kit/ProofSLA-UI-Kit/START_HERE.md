# ProofSLA — Gradient Tech frontend handoff

Selected direction: **Theme 7 / Gradient Tech**, based on the approved generated reference in `reference/selected-theme.png`. This kit extends that design into eleven desktop page references, responsive HTML/CSS, reusable vector assets and tokens. It is **not** the working ProofSLA application. All amounts, statuses and sample records in the reference pages are illustrative, and transaction controls are deliberately disabled. Do not copy these values into the application.

## Cursor: immediate assignment
1. Read this file, `docs/IMPLEMENTATION.md`, `docs/PAGE_SPEC.md`, `assets/tokens.json`, and the existing repository's `AGENTS.md`, `docs/api.md`, `docs/openapi.json`, `docs/state-transitions.md`, `docs/frontend-integration.md`.
2. Inspect `reference/selected-theme.png` (approved visual direction). Open `index.html` for the page library, then inspect `reference/pages/` for rendered previews. Use `assets/style.css` and the HTML as design references, not as a replacement backend or a production frontend.
3. Preserve working backend checkpoints `3c34dab` and `60752d3`, existing Windows native Fiber nodes, evidence files and public testnet. Inspect current frontend before making changes. Implement the selected theme in the existing framework; prefer reusable typed components over copied static markup.
4. Use actual API responses. Wire the vendor/buyer, verification, settlement and judge workflows to the existing lifecycle. Do not invent endpoints, fields, sample analytics, payment identifiers, or success statuses.
5. Run the complete verification checklist in `docs/IMPLEMENTATION.md`. Return actual test results, screenshots, a local checkpoint and a list of remaining blockers. No mainnet, real funds, external deployment or purchases without approval.

## Package map
- `reference/selected-theme.png`: approved generated concept; illustrative.
- `reference/theme-selection.png`: original eight-theme board.
- `reference/pages/`: screenshots of the eleven static HTML designs.
- `index.html`: offline preview launcher (extract the entire ZIP first).
- `pages/`: eleven browser-readable references with relative navigation.
- `assets/`: original shield logo, light/dark wordmarks, sidebar art, line icons, CSS, JSON tokens.
- `docs/`: implementation requirements and page-by-page specifications.

The HTML is intentionally static. The final product must be functional. Brand artwork is a new approximation of the shield in the selected generated concept, not an exact vector tracing. Typography uses locally installed Inter or system fallback; no fonts are bundled. The backend contract is authoritative whenever a reference differs from it.
