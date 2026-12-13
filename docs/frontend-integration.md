# Frontend integration requirements

Product UI design will arrive separately. Until then, integrate only against the FastAPI surface in `docs/api.md`.

## Must bind to live backend fields

| UI claim | Required API field(s) |
|----------|------------------------|
| Funded coverage | `fiber_status === "RECEIVED"` AND `commercial_status ∈ {FUNDED, ACTIVE}` |
| Rebate paid | `fiber_status === "PAID"` AND `commercial_status === "SETTLED"` |
| Cancelled / capacity restored | cancel response `capacity_restored` + refresh `/fiber/status` |
| Evidence outcome | `evidence_verdict` + evaluate `reasons` |
| Unresolved | `commercial_status === "UNRESOLVED"` |

## Judge demo wiring

1. `POST /commitments` → `POST .../fund` → show Received.
2. `POST .../activate` → set demo endpoint mode → submit probe observations.
3. `POST .../evaluate` → branch settle/cancel.
4. Replay: `POST .../settle` again + `POST .../reconcile` → assert `second_payment_created: false`.

## Explicit labels

- Live Fiber testnet vs recorded replay must be labeled in UI.
- Probes are demonstration processes, not commercial monitors.
- Testnet-only research prototype disclaimer.
