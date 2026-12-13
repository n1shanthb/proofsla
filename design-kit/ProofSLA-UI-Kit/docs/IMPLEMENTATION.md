# Implementation contract for Cursor

## Product and scope
ProofSLA helps independent AI API vendors in the US, UK and Western Europe offer capped, financially backed contractual rebates. Buyers verify funding before a defined service window. Signed evidence triggers a conditional Fiber settlement only if the policy is met. Healthy windows cancel and restore capacity; missing/conflicting evidence remains unresolved. This is a public CKB testnet research prototype, not insurance, a production financial service or validated commercial demand.

## Theme fidelity
- Preserve the approved violet/periwinkle visual language: dark indigo sidebar with restrained curved artwork; near-white/lavender canvas; violet primary gradient; white panels; deep indigo text; subtle purple borders. Use green only for verified positive states, amber for uncertainty, red for errors/breach (breach is not synonymous with payment failure).
- Use the token JSON and CSS. Sidebar 248 px, header 72 px, desktop padding 32 px, 16 px grid gaps. Body 14 px, small labels 12 px, page headings ~32 px, financial metrics ~30 px; use tabular numbers. Aim for coherent spacing, not pixel-perfect copying of image text.
- Use logo.svg for favicon/brand symbol; use matching wordmark for light/dark surfaces. Use simple line icons. Do not add crypto coins, fake logos, generic stock illustrations, distracting motion or excessive glass effects.
- Responsive: reduce sidebar width near 1000 px; on mobile use a drawer or scrollable nav with all routes reachable; stack grids and keep tables horizontally scrollable. Keyboard focus, semantic headings, contrast, form labels and reduced motion are mandatory.

## State and API contract
Read actual repository schema before implementation. Use typed centralized API client, error boundaries, abortable requests and explicit unavailable states. Never infer an on-chain transaction hash for a Fiber off-chain transfer.

| Claim | Required source |
|---|---|
| Funded coverage | `fiber_status === "RECEIVED"` AND `commercial_status` is `FUNDED` or `ACTIVE`; check coverage time and current readback |
| Paid rebate | `fiber_status === "PAID"` AND `commercial_status === "SETTLED"` |
| Cancelled / capacity restored | cancel response `capacity_restored` and refreshed `/fiber/status`; distinguish cancellation from restored capacity |
| Evidence outcome | `evidence_verdict` and evaluate `reasons` |
| Unresolved | `commercial_status === "UNRESOLVED"`; no paid claim |
| Replay | original invoice reconciled and `second_payment_created: false` if returned by supported operation |

These field names reflect the supplied backend handoff; check the real OpenAPI and adapt if needed. Use independently refreshed receiver data, preserve unknown outcomes, show verification timestamps and mark stale/cache results. If a required operation is missing, report it and add only the smallest safe backend extension. Do not expose private node RPC, keys, probe secrets or preimages. Do not claim demo role switching is authentication.

## Judge demo sequence
- A: POST /commitments → POST .../fund → verify Received → POST .../activate → controlled endpoint outage and signed probes → POST .../evaluate → settle if authorized → receiver Paid readback.
- B: separate funded commitment → healthy evidence → cancel → refreshed capacity and actual reuse evidence if available.
- C: separate funded commitment → conflicting observations → UNKNOWN / UNRESOLVED → no settlement authorization. Cleanup must follow actual policy and must never silently release payment.
- D: use original paid commitment → repeat settle request if supported → reconcile same invoice → check no second payment.
- Match actual E2E script `scripts/demo/run_e2e.py` and docs. Never trigger payments on page render, auto retry unknown transactions or create another invoice on lost acknowledgement. Disable concurrent runs and duplicate clicks; persist or recover scenario state after refresh. Do not expose arbitrary URL probing; use the project-owned controlled endpoint and configured allowed identifiers only.
- Live testnet and recorded evidence must be mutually explicit; recorded is read-only, based on actual sanitized evidence, never a fallback disguised as live. Make node unavailable visible. Do not claim a fabricated benchmark or fake proof.

## Safety and product copy
Use testnet CKB units, not USD equivalents unless clearly separate illustrative commercial examples. No customer logos, invented traction, real funds, mainnet enable button, insurance claims, or regulatory clearance. Explain two probes are separate demo processes, not independent commercial monitoring organizations. No secret leakage. Public verification shows only scoped sanitized data and never opens node RPC publicly. Preserve server-side policy checks for all actions.

## QA and completion gates
- Run current backend unit and E2E A–D tests; preserve existing evidence. Report exact command, exit status and measured results. Do not treat checkpoint reports as new test runs.
- Run typecheck, lint and production build. Run Playwright desktop/mobile workflows against real supported operations; verify every visible route, link, filter, CTA and form. Remove unsupported controls rather than leave decorative dead buttons.
- Check backend-down, node-down, loading, empty, invalid input, insufficient capacity, conflict, stale evidence, refresh during settlement, double-click, lost acknowledgement and recovery. Verify no fabricated green state appears.
- Check network requests and console; verify redaction and no private endpoints exposed. Record screenshots of all primary pages. Compare design against approved reference; fix layout, readability and spacing.
- Report remaining gaps, actual test results, startup instructions, local commit and screenshot locations. Keep mainnet disabled. No external publishing or unrelated project changes.
