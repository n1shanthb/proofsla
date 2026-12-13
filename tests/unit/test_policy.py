from datetime import datetime, timedelta, timezone

from apps.api.app.models import ObservationIn
from apps.api.app.policy import evaluate_availability_v1


def _obs(probe, cid, endpoint, status, oid, minutes_ago=0):
    return ObservationIn(
        probe_id=probe,
        commitment_id=cid,
        endpoint_id=endpoint,
        observed_at=datetime.now(timezone.utc) - timedelta(minutes=minutes_ago),
        response_status=status,
        latency_ms=10,
        observation_id=oid,
        signature_hex="00",
        public_key_hex="00",
    )


def test_breach_when_both_probes_outage():
    now = datetime.now(timezone.utc)
    cid = "c1"
    ep = "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 503, "a1"),
        _obs("probe-a", cid, ep, 503, "a2"),
        _obs("probe-b", cid, ep, 503, "b1"),
        _obs("probe-b", cid, ep, 503, "b2"),
    ]
    v = evaluate_availability_v1(
        commitment_id=cid,
        endpoint_id=ep,
        coverage_start=now - timedelta(hours=1),
        coverage_end=now + timedelta(hours=1),
        expected_probe_ids=["probe-a", "probe-b"],
        observations=obs,
        now=now,
    )
    assert v.verdict.value == "BREACHED"


def test_disagreement_is_unknown():
    now = datetime.now(timezone.utc)
    cid = "c1"
    ep = "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 503, "a1"),
        _obs("probe-a", cid, ep, 503, "a2"),
        _obs("probe-b", cid, ep, 200, "b1"),
        _obs("probe-b", cid, ep, 200, "b2"),
    ]
    v = evaluate_availability_v1(
        commitment_id=cid,
        endpoint_id=ep,
        coverage_start=now - timedelta(hours=1),
        coverage_end=now + timedelta(hours=1),
        expected_probe_ids=["probe-a", "probe-b"],
        observations=obs,
        now=now,
    )
    assert v.verdict.value == "UNKNOWN"


def test_stale_is_unknown():
    now = datetime.now(timezone.utc)
    cid = "c1"
    ep = "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 503, "a1", minutes_ago=10),
        _obs("probe-a", cid, ep, 503, "a2", minutes_ago=10),
        _obs("probe-b", cid, ep, 503, "b1", minutes_ago=10),
        _obs("probe-b", cid, ep, 503, "b2", minutes_ago=10),
    ]
    v = evaluate_availability_v1(
        commitment_id=cid,
        endpoint_id=ep,
        coverage_start=now - timedelta(hours=1),
        coverage_end=now + timedelta(hours=1),
        expected_probe_ids=["probe-a", "probe-b"],
        observations=obs,
        now=now,
    )
    assert v.verdict.value == "UNKNOWN"
