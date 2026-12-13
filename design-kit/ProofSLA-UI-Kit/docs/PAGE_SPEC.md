# Page map and functional requirements

Suggested Next.js route names; adapt to existing application. Reference filenames match the offline gallery. No reference sample values are production records.

| Reference | Suggested route | Required behavior |
|---|---|---|
| landing | `/` | Explain funded-before-coverage offer; link to demo and buyer view; label testnet. No invented customers. |
| overview | `/app` | Real aggregate capacity, committed/active/settled/unresolved values, recent events; clear loading and empty states. |
| commitments | `/app/commitments` | Default workspace matching approved theme; actual list, supported filters/search, create action and link to detail. |
| create | `/app/commitments/new` | Schema-backed inputs, validation, amount/asset/window/policy review, fund explicitly, confirm Received before activation. |
| detail | `/app/commitments/[id]` | Prominent rebate and funded status; policy, parties, actual time bounds, lifecycle, separate commercial/evidence/Fiber states; authorized actions only. |
| buyer | `/buyer/[id]` | Buyer-centered offer; inspect recipient, amount, condition, release authority, coverage, live verification time and payout. No discretionary vendor approval after a valid breach. |
| verification | `/app/verification/[id]` | Probe identities, signatures, observations, reasons, evidence verdict, invoice and actual sender/receiver readbacks; expandable sanitized raw proof. |
| settlements | `/app/settlements` | Actual settlement records, supported filter/search, unresolved and cancelled states, receipt navigation. |
| receipt | `/app/settlements/[id]` | Receiver-confirmed amount/asset, invoice identity, evidence verdict, timestamps, reconciliation result; copy IDs and verified funding explorer link only if available. |
| demo | `/demo` | Live vs recorded modes; scenarios A–D, explicit start, live step progression, safe retry/reconcile, no duplicate execution, useful read-only replay. |
| settings | `/app/settings` | Read-only network/version and availability, demo identity limitations, testnet-only status; no secrets, no mainnet toggle. |

## Shared component inventory
AppShell, SidebarNav, Topbar, RoleSwitcher (demo-only), NetworkIndicator, PageHeader, MetricCard, CommitmentCard, StatusBadge, StateTimeline, DataTable, EvidencePanel, CopyIdentifier, ReceiptCard, ScenarioRunner, EmptyState, ErrorState, LoadingSkeleton, ConfirmActionDialog, TimestampWithFreshness, ModeSelector.

## Visual state variants to implement
- Open/unfunded: neutral, no active coverage; show funding action if allowed.
- Received/funded: green funding indicator with explicit held-not-paid copy.
- Active: display actual coverage window; no fabricated countdown if no valid timestamp.
- Breached: evidence accepted; payout not yet confirmed until actual readback.
- Paid: receiver Paid + settled commercial state, original invoice receipt.
- Healthy/cancelled: show cancellation separately from capacity restoration.
- Unknown/unresolved: amber, reasons, readback/reconcile action where allowed; no new payment.
- Offline/stale: explicit timestamp and unavailable status; no silent replay or cached success presented as current.
