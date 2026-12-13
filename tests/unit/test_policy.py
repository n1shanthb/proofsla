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


def _eval(obs, now=None):
    now = now or datetime.now(timezone.utc)
    return evaluate_availability_v1(
        commitment_id="c1",
        endpoint_id="http://demo/health",
        coverage_start=now - timedelta(hours=1),
        coverage_end=now + timedelta(hours=1),
        expected_probe_ids=["probe-a", "probe-b"],
        observations=obs,
        now=now,
    )


def test_breach_when_both_probes_outage():
    cid, ep = "c1", "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 503, "a1"),
        _obs("probe-a", cid, ep, 503, "a2"),
        _obs("probe-b", cid, ep, 503, "b1"),
        _obs("probe-b", cid, ep, 503, "b2"),
    ]
    assert _eval(obs).verdict.value == "BREACHED"


def test_healthy_when_both_ok():
    cid, ep = "c1", "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 200, "a1"),
        _obs("probe-a", cid, ep, 200, "a2"),
        _obs("probe-b", cid, ep, 200, "b1"),
        _obs("probe-b", cid, ep, 200, "b2"),
    ]
    assert _eval(obs).verdict.value == "HEALTHY"


def test_disagreement_is_unknown():
    cid, ep = "c1", "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 503, "a1"),
        _obs("probe-a", cid, ep, 503, "a2"),
        _obs("probe-b", cid, ep, 200, "b1"),
        _obs("probe-b", cid, ep, 200, "b2"),
    ]
    assert _eval(obs).verdict.value == "UNKNOWN"


def test_stale_is_unknown():
    cid, ep = "c1", "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 503, "a1", minutes_ago=10),
        _obs("probe-a", cid, ep, 503, "a2", minutes_ago=10),
        _obs("probe-b", cid, ep, 503, "b1", minutes_ago=10),
        _obs("probe-b", cid, ep, 503, "b2", minutes_ago=10),
    ]
    assert _eval(obs).verdict.value == "UNKNOWN"


def test_missing_probe_unknown():
    cid, ep = "c1", "http://demo/health"
    obs = [
        _obs("probe-a", cid, ep, 503, "a1"),
        _obs("probe-a", cid, ep, 503, "a2"),
    ]
    assert _eval(obs).verdict.value == "UNKNOWN"


def test_wrong_commitment_ignored():
    ep = "http://demo/health"
    obs = [
        _obs("probe-a", "other", ep, 503, "a1"),
        _obs("probe-a", "other", ep, 503, "a2"),
        _obs("probe-b", "other", ep, 503, "b1"),
        _obs("probe-b", "other", ep, 503, "b2"),
    ]
    assert _eval(obs).verdict.value == "UNKNOWN"


def test_wrong_endpoint_ignored():
    cid = "c1"
    obs = [
        _obs("probe-a", cid, "http://wrong", 503, "a1"),
        _obs("probe-a", cid, "http://wrong", 503, "a2"),
        _obs("probe-b", cid, "http://wrong", 503, "b1"),
        _obs("probe-b", cid, "http://wrong", 503, "b2"),
    ]
    assert _eval(obs).verdict.value == "UNKNOWN"
