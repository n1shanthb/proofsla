from apps.api.app.crypto_util import generate_preimage, observation_message, sha256_hex, verify_ed25519
from nacl.signing import SigningKey


def test_preimage_hash_binding():
    preimage, payment_hash = generate_preimage()
    raw = bytes.fromhex(preimage.removeprefix("0x"))
    assert payment_hash == "0x" + sha256_hex(raw)


def test_ed25519_roundtrip():
    sk = SigningKey.generate()
    msg = observation_message(
        {
            "probe_id": "probe-a",
            "commitment_id": "c1",
            "endpoint_id": "http://x",
            "observed_at": "2026-01-01T00:00:00+00:00",
            "response_status": 503,
            "latency_ms": 12,
            "observation_id": "o1",
        }
    )
    sig = sk.sign(msg).signature.hex()
    assert verify_ed25519(sk.verify_key.encode().hex(), msg, sig)
    assert not verify_ed25519(sk.verify_key.encode().hex(), msg, "00" * 64)


def test_ed25519_tamper_fails():
    sk = SigningKey.generate()
    msg = observation_message(
        {
            "probe_id": "probe-a",
            "commitment_id": "c1",
            "endpoint_id": "http://x",
            "observed_at": "2026-01-01T00:00:00+00:00",
            "response_status": 503,
            "latency_ms": 12,
            "observation_id": "o1",
        }
    )
    sig = sk.sign(msg).signature.hex()
    bad = observation_message(
        {
            "probe_id": "probe-a",
            "commitment_id": "c1",
            "endpoint_id": "http://x",
            "observed_at": "2026-01-01T00:00:00+00:00",
            "response_status": 200,
            "latency_ms": 12,
            "observation_id": "o1",
        }
    )
    assert not verify_ed25519(sk.verify_key.encode().hex(), bad, sig)
