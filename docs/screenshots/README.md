# ProofSLA screenshot gallery

All eight images are real captures at 1440×900, taken on 18 Dec 2026 from the public deployment, [proofsla-chi.vercel.app](https://proofsla-chi.vercel.app), using `scripts/demo/capture-screenshots.mjs`. They show the **recorded-evidence** site: sanitized historical records from public CKB testnet runs on Fiber v0.10.1. The site has no live Fiber connection and cannot start a payment, and the banner at the top of every app page says so.

Nothing here was edited, and no payment state was composed for these images. Each state shown comes from a recorded run (see [VALIDATION.md](../submission/VALIDATION.md)).

## 1. Landing

First screen: a funded service commitment, not a dashboard.

![Landing](01-landing.png)

## 2. Vendor workspace

Recorded vendor view. A "Start guided demo" call to action sits at the top. The historical totals count all eight recorded commitments (13 and 15 Dec runs); they are labelled as past records, not balances held today. The channel snapshot on the right is a separate single node readback from 13 Dec, not live.

![Vendor dashboard](02-vendor-dashboard.png)

## 3. Commitment creation

The six-step creation flow, labelled as a read-only walkthrough on this public site. Nothing is submitted; the two funding steps show the recorded 15 Dec times for invoice Open and receiver Received, then link to the guided demo.

![Commitment creation](03-commitment-creation.png)

## 4. Funded commitment

Recorded scenario C (`judge-demo-C`): Fiber **Received**, commercial **ACTIVE**, evidence **UNKNOWN** because the two probes disagreed. The hold is funded but nothing is settled, and nothing may settle on `UNKNOWN`.

![Funded commitment](04-funded-commitment.png)

## 5. Buyer verification

Buyer view of recorded scenario A (breach). Funding Received, evidence evaluation and receiver Paid show the original recorded times (UTC). Replaying the stored verdict adds a separate "Replay viewed at" line and leaves those times unchanged.

![Buyer verification](05-buyer-verification.png)

## 6. Signed evidence inspection

Recorded scenario A. Signed observations from two demo probes with their public keys. The page shows the signatures and does not re-verify them in the browser. The probes are operator-controlled demo processes, not independent commercial monitors.

![Signed evidence](06-signed-evidence.png)

## 7. Settlement receipt

Recorded scenario A: receiver-confirmed **Paid**. This is a recorded receipt from the 15 Dec run. The site does not issue new payments. The channel funding link opens the transaction hash on the CKB testnet explorer, with the 4-byte output index split off (`output #0`). A reconciliation action appears only on receipts that have a stored reconciliation (scenario D).

![Settlement receipt](07-settlement-receipt.png)

## 8. Guided demo

Scenario A of the guided replay, paused mid-run: the 1 CKB hold is funded (`Received`) and the two demo probes' signed HTTP 503 observations are on screen. Every step, timestamp, hash and signature comes from the 15 Dec capture (commitment `4ec59686…`, the same record as images 5–7). The replay is labelled as recorded and is **not** a newly executed payment.

![Guided demo](08-judge-demo.png)

## Before and after the 18 Dec UX pass

[`ux-rescue/`](ux-rescue/) holds paired captures of the public site before (`before-*`) and after (`after-*`) the guided-demo redesign. They cover `/demo`, the overview, the verification list and the creation page at 1440×900, 1366×768 and 390×844, plus the replay mid-run and the scenario D outcome.
