"""Deterministic availability policy — no LLM involvement.

Policy availability-v1 (MVP):
- Require at least `required_samples` observations from EACH expected probe.
- Observations must target the commitment endpoint and commitment id.
- Evidence must be within coverage window and fresh (max age).
- Signatures must verify (caller validates before invoking).
- BREACHED iff every required probe has >= required_samples observations
  with response_status >= breach_status_min inside the coverage window.
- Conflicting probes (one healthy, one breached) → UNKNOWN.
- Missing / stale / incomplete → UNKNOWN.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone

from .config import get_settings
from .models import EvidenceVerdict, ObservationIn, VerdictOut


def _aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def evaluate_availability_v1(
    *,
    commitment_id: str,
    endpoint_id: str,
    coverage_start: datetime,
    coverage_end: datetime,
    expected_probe_ids: list[str],
    observations: list[ObservationIn],
    now: datetime | None = None,
) -> VerdictOut:
    settings = get_settings()
    now = _aware(now or datetime.now(timezone.utc))
    coverage_start = _aware(coverage_start)
    coverage_end = _aware(coverage_end)
    reasons: list[str] = []
    used_ids: list[str] = []

    if now < coverage_start:
        return VerdictOut(
            commitment_id=commitment_id,
            verdict=EvidenceVerdict.UNKNOWN,
            reasons=["coverage_not_started"],
            observation_ids=[],
        )

    by_probe: dict[str, list[ObservationIn]] = defaultdict(list)
    for obs in observations:
        if obs.commitment_id != commitment_id:
            reasons.append(f"wrong_commitment:{obs.observation_id}")
            continue
        if obs.endpoint_id != endpoint_id:
            reasons.append(f"wrong_endpoint:{obs.observation_id}")
            continue
        if obs.probe_id not in expected_probe_ids:
            reasons.append(f"unexpected_probe:{obs.observation_id}")
            continue
        ts = _aware(obs.observed_at)
        if ts < coverage_start or ts > coverage_end:
            reasons.append(f"outside_coverage:{obs.observation_id}")
            continue
        age = (now - ts).total_seconds()
        if age > settings.policy_max_evidence_age_seconds:
            reasons.append(f"stale:{obs.observation_id}")
            continue
        by_probe[obs.probe_id].append(obs)
        used_ids.append(obs.observation_id)

    missing = [p for p in expected_probe_ids if len(by_probe.get(p, [])) < settings.policy_required_samples]
    if missing:
        return VerdictOut(
            commitment_id=commitment_id,
            verdict=EvidenceVerdict.UNKNOWN,
            reasons=reasons + [f"insufficient_samples:{p}" for p in missing],
            observation_ids=used_ids,
        )

    probe_breach: dict[str, bool] = {}
    for probe_id, samples in by_probe.items():
        if probe_id not in expected_probe_ids:
            continue
        # Use the most recent required_samples
        samples_sorted = sorted(samples, key=lambda o: _aware(o.observed_at), reverse=True)[
            : settings.policy_required_samples
        ]
        breached = all(s.response_status >= settings.policy_breach_status_min for s in samples_sorted)
        probe_breach[probe_id] = breached

    values = [probe_breach[p] for p in expected_probe_ids]
    if all(values):
        return VerdictOut(
            commitment_id=commitment_id,
            verdict=EvidenceVerdict.BREACHED,
            reasons=reasons + ["all_probes_breach_threshold"],
            observation_ids=used_ids,
        )
    if not any(values):
        return VerdictOut(
            commitment_id=commitment_id,
            verdict=EvidenceVerdict.HEALTHY,
            reasons=reasons + ["probes_report_healthy"],
            observation_ids=used_ids,
        )
    return VerdictOut(
        commitment_id=commitment_id,
        verdict=EvidenceVerdict.UNKNOWN,
        reasons=reasons + ["probe_disagreement"],
        observation_ids=used_ids,
    )
