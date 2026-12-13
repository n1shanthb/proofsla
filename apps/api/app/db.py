from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, DateTime, Integer, String, Text, UniqueConstraint
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from .config import get_settings


class Base(DeclarativeBase):
    pass


class CommitmentRow(Base):
    __tablename__ = "commitments"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    vendor_id: Mapped[str] = mapped_column(String(128))
    buyer_id: Mapped[str] = mapped_column(String(128))
    covered_endpoint: Mapped[str] = mapped_column(String(512))
    covered_service: Mapped[str] = mapped_column(String(256))
    coverage_start: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    coverage_end: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    decision_deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    rebate_amount_shannons: Mapped[int] = mapped_column(Integer)
    asset: Mapped[str] = mapped_column(String(32))
    network: Mapped[str] = mapped_column(String(32))
    policy_version: Mapped[str] = mapped_column(String(64))
    expected_probe_ids: Mapped[list] = mapped_column(JSON)
    expected_probe_pubkeys: Mapped[dict] = mapped_column(JSON, default=dict)
    invoice_hash: Mapped[str | None] = mapped_column(String(128), nullable=True, unique=True)
    invoice_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    commercial_status: Mapped[str] = mapped_column(String(32))
    evidence_verdict: Mapped[str] = mapped_column(String(32))
    fiber_status: Mapped[str] = mapped_column(String(32))
    funding_tx_ref: Mapped[str | None] = mapped_column(String(128), nullable=True)
    channel_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    settlement_attempted: Mapped[int] = mapped_column(Integer, default=0)
    settlement_lock: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ObservationRow(Base):
    __tablename__ = "observations"
    __table_args__ = (UniqueConstraint("observation_id", name="uq_observation_id"),)

    observation_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    commitment_id: Mapped[str] = mapped_column(String(64), index=True)
    probe_id: Mapped[str] = mapped_column(String(64))
    endpoint_id: Mapped[str] = mapped_column(String(512))
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    observed_at_raw: Mapped[str] = mapped_column(String(64))
    response_status: Mapped[int] = mapped_column(Integer)
    latency_ms: Mapped[int] = mapped_column(Integer)
    signature_hex: Mapped[str] = mapped_column(Text)
    public_key_hex: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class EventRow(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    commitment_id: Mapped[str] = mapped_column(String(64), index=True)
    kind: Mapped[str] = mapped_column(String(64))
    detail: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


engine = create_async_engine(get_settings().database_url, echo=False)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
