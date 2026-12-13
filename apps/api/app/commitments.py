from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .config import get_settings
from .crypto_util import PreimageStore, generate_preimage, observation_message, verify_ed25519
from .db import CommitmentRow, ObservationRow
from .fiber_client import FiberError, assert_testnet_only, buyer_fiber, vendor_fiber
from .models import (
    CommercialStatus,
    CommitmentCreate,
    CommitmentOut,
    EvidenceVerdict,
    FiberPaymentStatus,
    ObservationIn,
    VerdictOut,
)
from .policy import evaluate_availability_v1


def _now() -> datetime:
    return datetime.now(timezone.utc)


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
        expected_probe_ids=list(row.expected_probe_ids),
        invoice_hash=row.invoice_hash,
        invoice_address=row.invoice_address,
        commercial_status=CommercialStatus(row.commercial_status),
        evidence_verdict=EvidenceVerdict(row.evidence_verdict),
        fiber_status=FiberPaymentStatus(row.fiber_status),
        funding_tx_ref=row.funding_tx_ref,
        channel_id=row.channel_id,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


async def create_commitment(session: AsyncSession, body: CommitmentCreate) -> CommitmentOut:
    assert_testnet_only()
    if body.network != "testnet":
        raise FiberError("Only testnet commitments are allowed")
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
        commercial_status=CommercialStatus.DRAFT.value,
        evidence_verdict=EvidenceVerdict.UNKNOWN.value,
        fiber_status=FiberPaymentStatus.NONE.value,
        settlement_attempted=0,
        created_at=now,
        updated_at=now,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return _row_to_out(row)


async def get_commitment(session: AsyncSession, commitment_id: str) -> CommitmentOut | None:
    row = await session.get(CommitmentRow, commitment_id)
    return _row_to_out(row) if row else None


async def list_commitments(session: AsyncSession) -> list[CommitmentOut]:
    result = await session.execute(select(CommitmentRow).order_by(CommitmentRow.created_at.desc()))
    return [_row_to_out(r) for r in result.scalars().all()]


async def fund_commitment(session: AsyncSession, commitment_id: str) -> CommitmentOut:
    """Create hold invoice on buyer, send from vendor, require Received before FUNDED."""
    assert_testnet_only()
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    if row.fiber_status in (FiberPaymentStatus.RECEIVED.value, FiberPaymentStatus.PAID.value):
        return _row_to_out(row)

    preimage, payment_hash = generate_preimage()
    store = PreimageStore(get_settings().verifier_preimage_store)
    store.save(commitment_id, preimage)

    amount_hex = hex(row.rebate_amount_shannons)
    buyer = buyer_fiber()
    vendor = vendor_fiber()
    inv = await buyer.new_hold_invoice(
        amount_hex=amount_hex,
        payment_hash=payment_hash,
        description=f"ProofSLA commitment {commitment_id}",
    )
    invoice_address = inv.get("invoice_address")
    row.invoice_hash = payment_hash
    row.invoice_address = invoice_address
    row.fiber_status = FiberPaymentStatus.OPEN.value
    row.updated_at = _now()
    await session.commit()

    # Open is NOT funded
    await vendor.send_payment(invoice_address)

    # Poll Received
    status = "Open"
    for _ in range(60):
        got = await buyer.get_invoice(payment_hash)
        status = got.get("status")
        if status == "Received":
            break
        import asyncio

        await asyncio.sleep(1)

    if status != "Received":
        row.fiber_status = FiberPaymentStatus.OPEN.value
        row.commercial_status = CommercialStatus.DRAFT.value
        row.updated_at = _now()
        await session.commit()
        raise FiberError(f"Funding not Received (status={status}); commitment not marked funded")

    channels = await vendor.list_channels()
    ready = next((c for c in channels if c.get("state", {}).get("state_name") == "ChannelReady"), None)
    row.fiber_status = FiberPaymentStatus.RECEIVED.value
    row.commercial_status = CommercialStatus.FUNDED.value
    row.channel_id = ready.get("channel_id") if ready else row.channel_id
    row.funding_tx_ref = ready.get("channel_outpoint") if ready else row.funding_tx_ref
    row.updated_at = _now()
    await session.commit()
    await session.refresh(row)
    return _row_to_out(row)


async def refresh_fiber_status(session: AsyncSession, commitment_id: str) -> CommitmentOut:
    row = await session.get(CommitmentRow, commitment_id)
    if not row or not row.invoice_hash:
        raise FiberError("commitment/invoice missing")
    got = await buyer_fiber().get_invoice(row.invoice_hash)
    status = got.get("status")
    mapping = {
        "Open": FiberPaymentStatus.OPEN,
        "Received": FiberPaymentStatus.RECEIVED,
        "Paid": FiberPaymentStatus.PAID,
        "Cancelled": FiberPaymentStatus.CANCELLED,
        "Expired": FiberPaymentStatus.EXPIRED,
    }
    fiber = mapping.get(status, FiberPaymentStatus.NONE)
    row.fiber_status = fiber.value
    # Never mark FUNDED on Open alone
    if fiber == FiberPaymentStatus.RECEIVED and row.commercial_status == CommercialStatus.DRAFT.value:
        row.commercial_status = CommercialStatus.FUNDED.value
    if fiber == FiberPaymentStatus.PAID:
        row.commercial_status = CommercialStatus.SETTLED.value
    if fiber == FiberPaymentStatus.CANCELLED:
        row.commercial_status = CommercialStatus.CANCELLED.value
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

    msg = observation_message(
        {
            "probe_id": obs.probe_id,
            "commitment_id": obs.commitment_id,
            "endpoint_id": obs.endpoint_id,
            "observed_at": obs.observed_at.isoformat(),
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
            response_status=r.response_status,
            latency_ms=r.latency_ms,
            observation_id=r.observation_id,
            signature_hex=r.signature_hex,
            public_key_hex=r.public_key_hex,
        )
        for r in rows
    ]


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
    row.evidence_verdict = verdict.verdict.value
    row.updated_at = _now()
    await session.commit()
    return verdict


async def authorize_settlement(session: AsyncSession, commitment_id: str) -> dict:
    """Release preimage to buyer settle only on BREACHED within decision deadline. Idempotent."""
    assert_testnet_only()
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    now = _now()
    if now > row.decision_deadline:
        row.commercial_status = CommercialStatus.EXPIRED.value
        row.updated_at = now
        await session.commit()
        raise FiberError("decision deadline expired")

    # Refresh fiber first
    await refresh_fiber_status(session, commitment_id)
    await session.refresh(row)

    if row.fiber_status == FiberPaymentStatus.PAID.value:
        return {"status": "already_paid", "fiber_status": row.fiber_status}

    if row.fiber_status != FiberPaymentStatus.RECEIVED.value:
        raise FiberError(f"settlement requires Received hold; got {row.fiber_status}")

    verdict = await evaluate_commitment(session, commitment_id)
    await session.refresh(row)
    if verdict.verdict != EvidenceVerdict.BREACHED:
        raise FiberError(f"settlement not authorized; verdict={verdict.verdict}")

    if row.settlement_attempted:
        # Reconcile instead of creating a new payment
        got = await buyer_fiber().get_invoice(row.invoice_hash)
        return {"status": "reconcile", "invoice_status": got.get("status"), "duplicate_prevented": True}

    row.settlement_attempted = 1
    row.updated_at = _now()
    await session.commit()

    store = PreimageStore(get_settings().verifier_preimage_store)
    preimage = store.load(commitment_id)
    if not preimage:
        raise FiberError("preimage missing for commitment")

    try:
        await buyer_fiber().settle_invoice(row.invoice_hash, preimage)
    except FiberError as exc:
        # Lost-ack / already paid path
        got = await buyer_fiber().get_invoice(row.invoice_hash)
        if got.get("status") == "Paid":
            row.fiber_status = FiberPaymentStatus.PAID.value
            row.commercial_status = CommercialStatus.SETTLED.value
            row.updated_at = _now()
            await session.commit()
            return {"status": "reconciled_paid", "detail": str(exc)}
        raise

    row.fiber_status = FiberPaymentStatus.PAID.value
    row.commercial_status = CommercialStatus.SETTLED.value
    row.updated_at = _now()
    await session.commit()
    return {"status": "paid", "payment_hash": row.invoice_hash}


async def cancel_healthy(session: AsyncSession, commitment_id: str) -> dict:
    assert_testnet_only()
    row = await session.get(CommitmentRow, commitment_id)
    if not row:
        raise FiberError("commitment not found")
    verdict = await evaluate_commitment(session, commitment_id)
    if verdict.verdict == EvidenceVerdict.BREACHED:
        raise FiberError("cannot cancel; evidence BREACHED")
    if row.fiber_status not in (FiberPaymentStatus.OPEN.value, FiberPaymentStatus.RECEIVED.value):
        raise FiberError(f"cannot cancel fiber status {row.fiber_status}")

    before = await vendor_fiber().list_channels()
    before_ch = next((c for c in before if c.get("channel_id") == row.channel_id), before[0] if before else {})
    await buyer_fiber().cancel_invoice(row.invoice_hash)
    import asyncio

    await asyncio.sleep(2)
    after = await vendor_fiber().list_channels()
    after_ch = next((c for c in after if c.get("channel_id") == row.channel_id), after[0] if after else {})
    row.fiber_status = FiberPaymentStatus.CANCELLED.value
    row.commercial_status = CommercialStatus.CANCELLED.value
    row.updated_at = _now()
    await session.commit()
    return {
        "status": "cancelled",
        "before_offered_tlc": before_ch.get("offered_tlc_balance"),
        "after_offered_tlc": after_ch.get("offered_tlc_balance"),
        "before_local": before_ch.get("local_balance"),
        "after_local": after_ch.get("local_balance"),
    }
