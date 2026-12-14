# ProofSLA — Live demonstration recording script

**Priority before public deploy:** record this genuine local testnet sequence, then publish the recorded-only host (`docs/HOSTED_RECORDED_DEPLOY.md`).

**Do not claim a video exists until it is actually recorded.**

Environment: local Windows host, Fiber v0.10.1 public CKB testnet, API `:8000`, web `:3000`, demo `:8100`.

## Pre-flight (2 min)

```powershell
powershell -File scripts/setup/start-windows-nodes.ps1
cd apps/api; python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
# demo endpoint on :8100 (existing service)
cd apps/web; npm run build; npx next start -p 3000
python -c "import httpx; print(httpx.get('http://127.0.0.1:8000/fiber/status').json())"
```

Confirm at least one `ChannelReady` channel with `offered_tlc_balance=0x0` and usable local balance ≥ 1 CKB (`0x5f5e100`).

If outbound blocked: wait for TLC expiry / payment Failed, or use a clean funded channel. Do **not** force-close channels for the video.

## Recording sequence (spoken + on screen)

1. **Landing** — “Upfront funded rebates on Fiber. Testnet research prototype. Demo probes are operator-controlled, not commercial monitors.”
2. **Create commitment** — `/app/commitments/new` → submit.
3. **Fund** — show Open ≠ funded; wait for **Received**; UI shows funded coverage; note liquidity is locked.
4. **Activate** coverage window.
5. **Controlled outage** — demo endpoint outage mode (local `:8100` only).
6. **Probes** — show two signed observations (probe-a / probe-b); say signatures ≠ org independence.
7. **Evaluate** — BREACHED with reasons; mention conflict would be UNKNOWN and would not pay.
8. **Settle** — buyer invoice **Paid**; open settlement receipt.
9. **Replay settle** — `second_payment_created=false`.
10. **Healthy path** — new commitment → fund → healthy probes → cancel → show capacity restore / reuse fund.

Optional: switch to `/demo` **RECORDED** and load A–D without claiming live.

## Exact automation (captures evidence folders)

```powershell
python scripts/demo/run_e2e.py all
# Order: A, B (with reuse), D, C (post-deadline cleanup)
```

Narrate from the newest `evidence/testnet/e2e-*/SUMMARY.json`.

## Hosted recording note

Public Vercel host is **recorded-only**. Say explicitly: “This hosted UI cannot move funds; live Fiber is the local controlled demo.”
