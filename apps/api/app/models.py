from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class CommercialStatus(str, Enum):
    DRAFT = "DRAFT"
    FUNDED = "FUNDED"  # only after Fiber Received
    ACTIVE = "ACTIVE"
    SETTLED = "SETTLED"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"
    UNRESOLVED = "UNRESOLVED"


class EvidenceVerdict(str, Enum):
    HEALTHY = "HEALTHY"
    BREACHED = "BREACHED"
    UNKNOWN = "UNKNOWN"


class FiberPaymentStatus(str, Enum):
    NONE = "NONE"
    OPEN = "OPEN"
    RECEIVED = "RECEIVED"
    PAID = "PAID"
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"


class CommitmentCreate(BaseModel):
    vendor_id: str
    buyer_id: str
    covered_endpoint: str
    covered_service: str
    coverage_start: datetime
    coverage_end: datetime
    decision_deadline: datetime
    rebate_amount_shannons: int = Field(gt=0)
    asset: str = "CKB"
    network: str = "testnet"
    policy_version: str = "availability-v1"
    expected_probe_ids: list[str]


class CommitmentOut(BaseModel):
    id: str
    vendor_id: str
    buyer_id: str
    covered_endpoint: str
    covered_service: str
    coverage_start: datetime
    coverage_end: datetime
    decision_deadline: datetime
    rebate_amount_shannons: int
    asset: str
    network: str
    policy_version: str
    expected_probe_ids: list[str]
    invoice_hash: Optional[str] = None
    invoice_address: Optional[str] = None
    commercial_status: CommercialStatus
    evidence_verdict: EvidenceVerdict
    fiber_status: FiberPaymentStatus
    funding_tx_ref: Optional[str] = None
    channel_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ObservationIn(BaseModel):
    probe_id: str
    commitment_id: str
    endpoint_id: str
    observed_at: datetime
    response_status: int
    latency_ms: int
    observation_id: str
    signature_hex: str
    public_key_hex: str


class VerdictOut(BaseModel):
    commitment_id: str
    verdict: EvidenceVerdict
    reasons: list[str]
    observation_ids: list[str]
