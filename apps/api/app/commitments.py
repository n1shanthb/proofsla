from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .config import get_settings
from .crypto_util import PreimageStore, generate_preimage, observation_message, verify_ed25519
from .db import CommitmentRow, EventRow, ObservationRow
from .fiber_client import FiberError, assert_testnet_only, buyer_fiber, vendor_fiber
from .models import (
    CommercialStatus,
    CommitmentCreate,
    CommitmentOut,
    EvidenceVerdict,
    FiberPaymentStatus,
    ObservationIn,
    ReconcileOut,
    VerdictOut,
)
from .policy import evaluate_availability_v1


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _iso(dt: datetime) -> str:
    return _aware(dt).isoformat()


async def _event(session: AsyncSession, commitment_id: str, kind: str, detail: dict[str, Any]) -> None:
    session.add(EventRow(commitment_id=commitment_id, kind=kind, detail=detail, created_at=_now()))


def _row_to_out(row: CommitmentRow) -> CommitmentOut:
    return CommitmentOut(
        id=row.id,
        vendor_id=row.vendor_id,
        buyer_id=row.buyer_id,
        covered_endpoint=row.covered_endpoint,
        covered_service=row.covered_service,
        coverage_start=row.coverage_start,
        coverage_end=row.coverage_end,
        decision_deadline=row.decision_deadline,
        rebate_amount_shannons=row.rebate_amount_shannons,
        asset=row.asset,
        network=row.network,
        policy_version=row.policy_version,
        expected_probe_ids=list(row.expected_probe_ids or []),
        expected_probe_pubkeys=dict(row.expected_probe_pubkeys or {}),
        invoice_hash=row.invoice_hash,
        invoice_address=row.invoice_address,
        commercial_status=CommercialStatus(row.commercial_status),
        evidence_verdict=EvidenceVerdict(row.evidence_verdict),
        fiber_status=FiberPaymentStatus(row.fiber_status),
        funding_tx_ref=row.funding_tx_ref,
        channel_id=row.channel_id,
        settlement_attempted=row.settlement_attempted or 0,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _map_fiber(status: str | None) -> FiberPaymentStatus:
    return {
        "Open": FiberPaymentStatus.OPEN,
        "Received": FiberPaymentStatus.RECEIVED,
        "Paid": FiberPaymentStatus.PAID,
        "Cancelled": FiberPaymentStatus.CANCELLED,
        "Expired": FiberPaymentStatus.EXPIRED,
    }.get(status or "", FiberPaymentStatus.NONE)


async def create_commitment(session: AsyncSession, body: CommitmentCreate) -> CommitmentOut:
    assert_testnet_only()
    if body.network != "testnet":
        raise FiberError("Only testnet commitments are allowed")
    if get_settings().proofsla_mainnet_enabled:
        raise FiberError("Mainnet disabled")
    now = _now()
    row = CommitmentRow(
        id=str(uuid.uuid4()),
        vendor_id=body.vendor_id,
        buyer_id=body.buyer_id,
        covered_endpoint=body.covered_endpoint,
        covered_service=body.covered_service,
        coverage_start=body.coverage_start,
        coverage_end=body.coverage_end,
        decision_deadline=body.decision_deadline,
        rebate_amount_shannons=body.rebate_amount_shannons,
        asset=body.asset,
        network=body.network,
        policy_version=body.policy_version,
        expected_probe_ids=body.expected_probe_ids,
        expected_probe_pubkeys=body.expected_probe_pubkeys or {},
        commercial_status=CommercialStatus.DRAFT.value,
        evidence_verdict=EvidenceVerdict.UNKNOWN.value,
        fiber_status=FiberPaymentStatus.NONE.value,
        settlement_attempted=0,
        settlement_lock=0,
        created_at=now,
        updated_at=now,
    )
    session.add(row)
    await _event(session, row.id, "created", {"rebate": row.rebate_amount_shannons})
    await session.commit()
    await session.refresh(row)
    return _row_to_out(row)


async def get_commitment(session: AsyncSession, commitment_id: str) -> CommitmentOut | None:
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        return None
    # Heal inconsistent commercial labels after lost-deadline bugs / restarts:
    # Fiber Paid always wins over a stale EXPIRED/UNRESOLVED commercial row.
    if row.invoice_hash and row.commercial_status in {
        CommercialStatus.EXPIRED.value,
        CommercialStatus.UNRESOLVED.value,
    }:
        try:
            got = await buyer_fiber().get_invoice(row.invoice_hash)
            status = got.get("status")
            row.fiber_status = _map_fiber(status).value
            if status == "Paid":
                row.commercial_status = CommercialStatus.SETTLED.value
                row.updated_at = _now()
                await _event(session, row.id, "heal_paid_over_stale_commercial", {"invoice_status": status})
                await session.commit()
                await session.refresh(row)
        except FiberError:
            pass
    return _row_to_out(row)


async def list_commitments(session: AsyncSession) -> list[CommitmentOut]:
    result = await session.execute(select(CommitmentRow).order_by(CommitmentRow.created_at.desc()))
    return [_row_to_out(r) for r in result.scalars().all()]


async def fund_commitment(session: AsyncSession, commitment_id: str) -> CommitmentOut:
    """Create hold + send payment. FUNDED only after independent Received readback."""
    assert_testnet_only()
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")

    # Idempotent: already funded/active/settled based on prior Received/Paid
    if row.fiber_status in (FiberPaymentStatus.RECEIVED.value, FiberPaymentStatus.PAID.value):
        if row.invoice_hash:
            got = await buyer_fiber().get_invoice(row.invoice_hash)
            if got.get("status") in ("Received", "Paid"):
                return _row_to_out(row)
        raise FiberError("local state claims funded but invoice readback disagrees")

    if row.invoice_hash:
        # Resume: invoice exists — reconcile rather than creating a new payment
        got = await buyer_fiber().get_invoice(row.invoice_hash)
        status = got.get("status")
        row.fiber_status = _map_fiber(status).value
        if status == "Received":
            row.commercial_status = CommercialStatus.FUNDED.value
        elif status == "Open":
            # Payment may still be in flight — do not create a second payment
            row.commercial_status = CommercialStatus.UNRESOLVED.value
            await _event(session, row.id, "fund_unresolved_open", {"invoice_status": status})
            await session.commit()
            raise FiberError("invoice Open; waiting for Received — no second payment created")
        row.updated_at = _now()
        await session.commit()
        await session.refresh(row)
        return _row_to_out(row)

    channels = await vendor_fiber().list_channels()
    ready = [c for c in channels if c.get("state", {}).get("state_name") == "ChannelReady"]
    if not ready:
        raise FiberError("insufficient liquidity / no ChannelReady channel")

    def _usable(ch: dict) -> tuple[int, int, int]:
        local_i = int(ch.get("local_balance", "0x0"), 16)
        offered_i = int(ch.get("offered_tlc_balance", "0x0"), 16)
        pending_i = len(ch.get("pending_tlcs") or [])
        return local_i, offered_i, pending_i

    # Prefer channels with zero offered TLC and no pending TLCs (avoids stuck Inflight).
    candidates = []
    for ch in ready:
        local_i, offered_i, pending_i = _usable(ch)
        if offered_i == 0 and pending_i == 0 and local_i >= row.rebate_amount_shannons:
            candidates.append((pending_i, offered_i, -local_i, ch))
    if not candidates:
        # Fall back: offered cleared but stale pending entry may remain after Failed payment.
        for ch in ready:
            local_i, offered_i, pending_i = _usable(ch)
            if offered_i == 0 and local_i >= row.rebate_amount_shannons:
                candidates.append((pending_i, offered_i, -local_i, ch))
    if not candidates:
        details = [
            {
                "channel_id": (c.get("channel_id") or "")[:18],
                "local": _usable(c)[0],
                "offered": _usable(c)[1],
                "pending": _usable(c)[2],
            }
            for c in ready
        ]
        raise FiberError(
            "insufficient outbound liquidity on all ChannelReady channels; "
            f"required={row.rebate_amount_shannons}; channels={details}; "
            "not creating hold invoice"
        )
    candidates.sort()
    selected = candidates[0][3]
    local, offered, _pending = _usable(selected)

    preimage, payment_hash = generate_preimage()
    PreimageStore(get_settings().verifier_preimage_store).save(commitment_id, preimage)

    inv = await buyer_fiber().new_hold_invoice(
        amount_hex=hex(row.rebate_amount_shannons),
        payment_hash=payment_hash,
        description=f"ProofSLA commitment {commitment_id}",
    )
    invoice_address = inv.get("invoice_address")
    row.invoice_hash = payment_hash
    row.invoice_address = invoice_address
    row.fiber_status = FiberPaymentStatus.OPEN.value
    # Open is NOT funded
    row.commercial_status = CommercialStatus.DRAFT.value
    row.updated_at = _now()
    await _event(session, row.id, "invoice_open", {"payment_hash": payment_hash})
    await session.commit()

    open_check = await buyer_fiber().get_invoice(payment_hash)
    if open_check.get("status") != "Open":
        raise FiberError(f"expected Open after new_invoice, got {open_check.get('status')}")

    await vendor_fiber().send_payment(invoice_address)
    await _event(session, row.id, "send_payment_submitted", {"payment_hash": payment_hash})
    await session.commit()

    status = "Open"
    got = {}
    for _ in range(60):
        got = await buyer_fiber().get_invoice(payment_hash)
        status = got.get("status")
        if status == "Received":
            break
        await asyncio.sleep(1)

    # Independent readback required — never trust send_payment alone
    if status != "Received":
        row.fiber_status = _map_fiber(status).value
        row.commercial_status = CommercialStatus.UNRESOLVED.value
        row.updated_at = _now()
        await _event(session, row.id, "fund_not_received", {"invoice_status": status})
        await session.commit()
        raise FiberError(f"Funding not Received (status={status}); not marking FUNDED")

    channels = await vendor_fiber().list_channels()
    ch = next((c for c in channels if c.get("state", {}).get("state_name") == "ChannelReady"), ready[0])
    row.fiber_status = FiberPaymentStatus.RECEIVED.value
    row.commercial_status = CommercialStatus.FUNDED.value
    row.channel_id = ch.get("channel_id")
    row.funding_tx_ref = ch.get("channel_outpoint")
    row.updated_at = _now()
    await _event(session, row.id, "funded_received", {"payment_hash": payment_hash})
    await session.commit()
    await session.refresh(row)
    return _row_to_out(row)


async def activate_coverage(session: AsyncSession, commitment_id: str) -> CommitmentOut:
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    if not row.invoice_hash:
        raise FiberError("unfunded commitment")
    got = await buyer_fiber().get_invoice(row.invoice_hash)
    if got.get("status") != "Received":
        raise FiberError(f"activate requires Fiber Received; got {got.get('status')}")
    row.fiber_status = FiberPaymentStatus.RECEIVED.value
    row.commercial_status = CommercialStatus.ACTIVE.value
    row.updated_at = _now()
    await _event(session, row.id, "coverage_activated", {})
    await session.commit()
    await session.refresh(row)
    return _row_to_out(row)


async def refresh_fiber_status(session: AsyncSession, commitment_id: str) -> CommitmentOut:
    row = await session.get(CommitmentRow, commitment_id)
    if not row or not row.invoice_hash:
        raise FiberError("commitment/invoice missing")
    got = await buyer_fiber().get_invoice(row.invoice_hash)
    fiber = _map_fiber(got.get("status"))
    row.fiber_status = fiber.value
    if fiber == FiberPaymentStatus.RECEIVED and row.commercial_status in (
        CommercialStatus.DRAFT.value,
        CommercialStatus.UNRESOLVED.value,
    ):
        row.commercial_status = CommercialStatus.FUNDED.value
    if fiber == FiberPaymentStatus.PAID:
        row.commercial_status = CommercialStatus.SETTLED.value
    if fiber == FiberPaymentStatus.CANCELLED and row.commercial_status != CommercialStatus.SETTLED.value:
        row.commercial_status = CommercialStatus.CANCELLED.value
    # Never mark FUNDED/PAID from Open
    if fiber == FiberPaymentStatus.OPEN:
        if row.commercial_status in (CommercialStatus.FUNDED.value, CommercialStatus.ACTIVE.value):
            row.commercial_status = CommercialStatus.UNRESOLVED.value
    row.updated_at = _now()
    await session.commit()
    await session.refresh(row)
    return _row_to_out(row)


async def ingest_observation(session: AsyncSession, obs: ObservationIn) -> dict:
    row = await session.get(CommitmentRow, obs.commitment_id)
    if not row:
        raise FiberError("commitment not found")
    existing = await session.get(ObservationRow, obs.observation_id)
    if existing:
        return {"status": "duplicate", "observation_id": obs.observation_id}

    if obs.probe_id not in (row.expected_probe_ids or []):
        raise FiberError("unexpected probe identity")

    expected_keys = row.expected_probe_pubkeys or {}
    if expected_keys:
        want = expected_keys.get(obs.probe_id, "").lower().removeprefix("0x")
        got = obs.public_key_hex.lower().removeprefix("0x")
        if want and want != got:
            raise FiberError("probe public key mismatch")

    raw = obs.observed_at_raw or _iso(obs.observed_at)
    msg = observation_message(
        {
            "probe_id": obs.probe_id,
            "commitment_id": obs.commitment_id,
            "endpoint_id": obs.endpoint_id,
            "observed_at": raw,
            "response_status": obs.response_status,
            "latency_ms": obs.latency_ms,
            "observation_id": obs.observation_id,
        }
    )
    if not verify_ed25519(obs.public_key_hex, msg, obs.signature_hex):
        raise FiberError("invalid observation signature")

    session.add(
        ObservationRow(
            observation_id=obs.observation_id,
            commitment_id=obs.commitment_id,
            probe_id=obs.probe_id,
            endpoint_id=obs.endpoint_id,
            observed_at=obs.observed_at,
            observed_at_raw=raw,
            response_status=obs.response_status,
            latency_ms=obs.latency_ms,
            signature_hex=obs.signature_hex,
            public_key_hex=obs.public_key_hex,
            created_at=_now(),
        )
    )
    await session.commit()
    return {"status": "accepted", "observation_id": obs.observation_id}


async def _load_observations(session: AsyncSession, commitment_id: str) -> list[ObservationIn]:
    result = await session.execute(
        select(ObservationRow).where(ObservationRow.commitment_id == commitment_id)
    )
    rows = result.scalars().all()
    return [
        ObservationIn(
            probe_id=r.probe_id,
            commitment_id=r.commitment_id,
            endpoint_id=r.endpoint_id,
            observed_at=r.observed_at,
            observed_at_raw=r.observed_at_raw,
            response_status=r.response_status,
            latency_ms=r.latency_ms,
            observation_id=r.observation_id,
            signature_hex=r.signature_hex,
            public_key_hex=r.public_key_hex,
        )
        for r in rows
    ]


async def list_observations(session: AsyncSession, commitment_id: str) -> list[ObservationIn]:
    """Public read of stored observations (signatures/pubkeys only — no private keys)."""
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    return await _load_observations(session, commitment_id)


async def evaluate_commitment(session: AsyncSession, commitment_id: str) -> VerdictOut:
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    obs = await _load_observations(session, commitment_id)
    verdict = evaluate_availability_v1(
        commitment_id=row.id,
        endpoint_id=row.covered_endpoint,
        coverage_start=row.coverage_start,
        coverage_end=row.coverage_end,
        expected_probe_ids=list(row.expected_probe_ids),
        observations=obs,
    )
    # Terminal commercial states: do not overwrite the historical evidence verdict.
    # Recompute is returned for inspection, but SETTLED/CANCELLED/EXPIRED records stay frozen.
    terminal = row.commercial_status in {
        CommercialStatus.SETTLED.value,
        CommercialStatus.CANCELLED.value,
        CommercialStatus.EXPIRED.value,
    }
    if terminal:
        frozen = EvidenceVerdict(row.evidence_verdict)
        reasons = list(verdict.reasons) + [
            f"historical_frozen:{row.commercial_status}",
            f"stored_verdict:{row.evidence_verdict}",
            f"recomputed_verdict:{verdict.verdict.value}",
        ]
        await _event(
            session,
            row.id,
            "evaluate_readonly",
            {"stored": row.evidence_verdict, "recomputed": verdict.verdict.value, "reasons": reasons},
        )
        await session.commit()
        return VerdictOut(
            commitment_id=row.id,
            verdict=frozen,
            reasons=reasons,
            observation_ids=verdict.observation_ids,
        )

    row.evidence_verdict = verdict.verdict.value
    row.updated_at = _now()
    await _event(session, row.id, "evaluated", {"verdict": verdict.verdict.value, "reasons": verdict.reasons})
    await session.commit()
    return verdict


async def reconcile_commitment(session: AsyncSession, commitment_id: str) -> ReconcileOut:
    """Lost-ack safe: inspect original invoice/payment only; never create a second payment."""
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    invoice_status = None
    payment_status = None
    detail: dict[str, Any] = {"second_payment_created": False}
    if row.invoice_hash:
        got = await buyer_fiber().get_invoice(row.invoice_hash)
        invoice_status = got.get("status")
        row.fiber_status = _map_fiber(invoice_status).value
        detail["invoice"] = {"status": invoice_status, "payment_hash": row.invoice_hash}
        try:
            pay = await vendor_fiber().get_payment(row.invoice_hash)
            payment_status = pay.get("status")
            # Never persist preimage
            detail["payment"] = {"status": payment_status, "payment_hash": row.invoice_hash}
        except FiberError as exc:
            detail["payment_error"] = str(exc)

        if invoice_status == "Paid":
            row.commercial_status = CommercialStatus.SETTLED.value
        elif invoice_status == "Cancelled":
            row.commercial_status = CommercialStatus.CANCELLED.value
        elif invoice_status == "Received":
            if row.commercial_status == CommercialStatus.DRAFT.value:
                row.commercial_status = CommercialStatus.FUNDED.value
        elif invoice_status == "Open":
            row.commercial_status = CommercialStatus.UNRESOLVED.value
    row.updated_at = _now()
    await _event(session, row.id, "reconciled", detail)
    await session.commit()
    await session.refresh(row)
    return ReconcileOut(
        commitment_id=row.id,
        commercial_status=CommercialStatus(row.commercial_status),
        evidence_verdict=EvidenceVerdict(row.evidence_verdict),
        fiber_status=FiberPaymentStatus(row.fiber_status),
        invoice_status=invoice_status,
        payment_status=payment_status,
        second_payment_created=False,
        detail=detail,
    )


async def authorize_settlement(session: AsyncSession, commitment_id: str) -> dict:
    """Release preimage only on BREACHED within decision deadline. App-level idempotent."""
    assert_testnet_only()
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")

    if not row.invoice_hash:
        raise FiberError("unfunded commitment")

    # Always reconcile Fiber first — already-Paid must short-circuit before deadline expiry
    # so replay/reconcile never invents a second payment or rewrites a settled rebate.
    got = await buyer_fiber().get_invoice(row.invoice_hash)
    invoice_status = got.get("status")
    row.fiber_status = _map_fiber(invoice_status).value

    if invoice_status == "Paid":
        row.commercial_status = CommercialStatus.SETTLED.value
        row.updated_at = _now()
        await _event(session, row.id, "settle_already_paid", {"source": "fiber_readback"})
        await session.commit()
        return {
            "status": "already_paid",
            "fiber_status": row.fiber_status,
            "idempotency": "fiber_readback",
            "second_payment_created": False,
        }

    now = _now()
    if now > _aware(row.decision_deadline):
        # Do not overwrite terminal CANCELLED; unpaid expired coverage becomes EXPIRED.
        if row.commercial_status not in {
            CommercialStatus.SETTLED.value,
            CommercialStatus.CANCELLED.value,
        }:
            row.commercial_status = CommercialStatus.EXPIRED.value
            row.updated_at = now
            await session.commit()
        raise FiberError("decision deadline expired")

    if invoice_status != "Received":
        row.commercial_status = CommercialStatus.UNRESOLVED.value
        row.updated_at = _now()
        await session.commit()
        raise FiberError(f"settlement requires Received hold; got {invoice_status}")

    # Application-level lock against concurrent settle
    if row.settlement_lock:
        recon = await reconcile_commitment(session, commitment_id)
        return {
            "status": "reconcile_concurrent",
            "fiber_status": recon.fiber_status.value,
            "invoice_status": recon.invoice_status,
            "idempotency": "application_lock",
            "second_payment_created": False,
        }

    verdict = await evaluate_commitment(session, commitment_id)
    await session.refresh(row)
    if verdict.verdict != EvidenceVerdict.BREACHED:
        raise FiberError(f"settlement not authorized; verdict={verdict.verdict.value}")

    row.settlement_lock = 1
    row.settlement_attempted = (row.settlement_attempted or 0) + 1
    row.updated_at = _now()
    await _event(session, row.id, "settle_attempt", {"attempt": row.settlement_attempted})
    await session.commit()

    store = PreimageStore(get_settings().verifier_preimage_store)
    preimage = store.load(commitment_id)
    if not preimage:
        raise FiberError("preimage missing for commitment")

    try:
        await buyer_fiber().settle_invoice(row.invoice_hash, preimage)
    except FiberError as exc:
        # Lost acknowledgement / protocol duplicate — reconcile original hash only
        got2 = await buyer_fiber().get_invoice(row.invoice_hash)
        if got2.get("status") == "Paid":
            row.fiber_status = FiberPaymentStatus.PAID.value
            row.commercial_status = CommercialStatus.SETTLED.value
            row.updated_at = _now()
            await _event(
                session,
                row.id,
                "settle_reconciled_after_error",
                {"error": str(exc), "protocol": "duplicate_or_lost_ack"},
            )
            await session.commit()
            return {
                "status": "reconciled_paid",
                "detail": str(exc),
                "idempotency": "protocol_or_lost_ack",
                "second_payment_created": False,
            }
        row.commercial_status = CommercialStatus.UNRESOLVED.value
        row.settlement_lock = 0
        row.updated_at = _now()
        await session.commit()
        raise FiberError(f"settle uncertain; left UNRESOLVED: {exc}") from exc

    # Confirm Paid via independent readback
    got3 = await buyer_fiber().get_invoice(row.invoice_hash)
    if got3.get("status") != "Paid":
        row.commercial_status = CommercialStatus.UNRESOLVED.value
        row.fiber_status = _map_fiber(got3.get("status")).value
        row.updated_at = _now()
        await session.commit()
        raise FiberError(f"settle RPC returned but invoice readback is {got3.get('status')}")

    row.fiber_status = FiberPaymentStatus.PAID.value
    row.commercial_status = CommercialStatus.SETTLED.value
    row.updated_at = _now()
    await _event(session, row.id, "settled_paid", {"payment_hash": row.invoice_hash})
    await session.commit()
    return {
        "status": "paid",
        "payment_hash": row.invoice_hash,
        "idempotency": "fresh_settle",
        "second_payment_created": False,
    }


async def cancel_healthy(session: AsyncSession, commitment_id: str) -> dict:
    assert_testnet_only()
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    if not row.invoice_hash:
        raise FiberError("unfunded commitment")

    verdict = await evaluate_commitment(session, commitment_id)
    if verdict.verdict == EvidenceVerdict.BREACHED:
        raise FiberError("cannot cancel; evidence BREACHED")
    if verdict.verdict == EvidenceVerdict.UNKNOWN:
        # Spec: unresolved remains unresolved — do not cancel on UNKNOWN by default
        raise FiberError("cannot cancel; evidence UNKNOWN (leave unresolved)")

    got = await buyer_fiber().get_invoice(row.invoice_hash)
    if got.get("status") not in ("Open", "Received"):
        raise FiberError(f"cannot cancel fiber status {got.get('status')}")

    before = await vendor_fiber().list_channels()
    before_ch = next((c for c in before if c.get("channel_id") == row.channel_id), before[0] if before else {})
    await buyer_fiber().cancel_invoice(row.invoice_hash)
    await asyncio.sleep(2)
    after = await vendor_fiber().list_channels()
    after_ch = next((c for c in after if c.get("channel_id") == row.channel_id), after[0] if after else {})

    confirm = await buyer_fiber().get_invoice(row.invoice_hash)
    if confirm.get("status") != "Cancelled":
        row.commercial_status = CommercialStatus.UNRESOLVED.value
        row.fiber_status = _map_fiber(confirm.get("status")).value
        row.updated_at = _now()
        await session.commit()
        raise FiberError(f"cancel requested but invoice is {confirm.get('status')}")

    row.fiber_status = FiberPaymentStatus.CANCELLED.value
    row.commercial_status = CommercialStatus.CANCELLED.value
    row.updated_at = _now()
    before_offered = int(before_ch.get("offered_tlc_balance") or "0x0", 16)
    after_offered = int(after_ch.get("offered_tlc_balance") or "0x0", 16)
    pending_after = len(after_ch.get("pending_tlcs") or [])
    result = {
        "status": "cancelled",
        "before_offered_tlc": before_ch.get("offered_tlc_balance"),
        "after_offered_tlc": after_ch.get("offered_tlc_balance"),
        "before_local": before_ch.get("local_balance"),
        "after_local": after_ch.get("local_balance"),
        "pending_tlc_count_after": pending_after,
        # Usable outbound after cancel: invoice Cancelled and offered TLC cleared.
        # Do not require a positive before→after delta (Fiber may report offered=0
        # on the selected channel snapshot even when the hold was active).
        "capacity_restored": confirm.get("status") == "Cancelled" and after_offered == 0,
        "offered_cleared_shannons": max(before_offered - after_offered, 0),
    }
    await _event(session, row.id, "cancelled", result)
    await session.commit()
    return result


async def cleanup_unresolved_after_deadline(session: AsyncSession, commitment_id: str) -> dict:
    """Safe cleanup for unresolved holds AFTER the contractual decision deadline.

    Does NOT cancel UNKNOWN/BREACHED during an open authorization window.
    Verifies Fiber Cancelled and reports offered TLC / pending TLC readbacks
    instead of assuming capacity restoration.
    """
    assert_testnet_only()
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    if not row.invoice_hash:
        raise FiberError("unfunded commitment")

    now = _now()
    if now <= _aware(row.decision_deadline):
        raise FiberError(
            "cleanup refused: decision deadline has not passed; "
            "unresolved contractual holds must not be cancelled early"
        )

    if row.commercial_status == CommercialStatus.SETTLED.value or row.fiber_status == FiberPaymentStatus.PAID.value:
        raise FiberError("cleanup refused: commitment already settled/paid")

    got = await buyer_fiber().get_invoice(row.invoice_hash)
    invoice_status = got.get("status")

    before = await vendor_fiber().list_channels()
    before_ch = next((c for c in before if c.get("channel_id") == row.channel_id), before[0] if before else {})

    if invoice_status in ("Open", "Received"):
        await buyer_fiber().cancel_invoice(row.invoice_hash)
        await asyncio.sleep(2)
        confirm = await buyer_fiber().get_invoice(row.invoice_hash)
        invoice_status = confirm.get("status")

    after = await vendor_fiber().list_channels()
    after_ch = next((c for c in after if c.get("channel_id") == row.channel_id), after[0] if after else {})

    try:
        pay = await vendor_fiber().get_payment(row.invoice_hash)
        payment_status = pay.get("status")
    except FiberError as exc:
        payment_status = f"error:{exc}"

    if invoice_status == "Cancelled":
        row.fiber_status = FiberPaymentStatus.CANCELLED.value
        row.commercial_status = CommercialStatus.CANCELLED.value
    elif invoice_status == "Paid":
        row.fiber_status = FiberPaymentStatus.PAID.value
        row.commercial_status = CommercialStatus.SETTLED.value
    else:
        row.fiber_status = _map_fiber(invoice_status).value
        row.commercial_status = CommercialStatus.EXPIRED.value

    row.updated_at = _now()
    before_offered = int(before_ch.get("offered_tlc_balance") or "0x0", 16)
    after_offered = int(after_ch.get("offered_tlc_balance") or "0x0", 16)
    pending_after = len(after_ch.get("pending_tlcs") or [])
    result = {
        "status": "cleanup_after_deadline",
        "invoice_status": invoice_status,
        "payment_status": payment_status,
        "before_offered_tlc": before_ch.get("offered_tlc_balance"),
        "after_offered_tlc": after_ch.get("offered_tlc_balance"),
        "pending_tlc_count_after": pending_after,
        "capacity_restored": after_offered == 0 and pending_after == 0,
        "note": (
            "Invoice Cancelled does not imply immediate outbound capacity; "
            "Inflight/Committed TLCs may remain until Fiber timelock expiry"
        ),
        "offered_cleared_shannons": before_offered - after_offered,
    }
    await _event(session, row.id, "cleanup_after_deadline", result)
    await session.commit()
    return result
