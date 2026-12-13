"""Demonstration probe process — separately keyed Ed25519 signer.

Disclosure: these are separate demo processes, not independently operated
commercial monitoring organizations.
"""

from __future__ import annotations

import argparse
import json
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

import httpx
from nacl.signing import SigningKey


def load_or_create_key(path: Path) -> SigningKey:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        return SigningKey(path.read_bytes())
    sk = SigningKey.generate()
    path.write_bytes(bytes(sk))
    try:
        path.chmod(0o600)
    except OSError:
        pass
    return sk


def canonical(obs: dict) -> bytes:
    payload = {
        "probe_id": obs["probe_id"],
        "commitment_id": obs["commitment_id"],
        "endpoint_id": obs["endpoint_id"],
        "observed_at": obs["observed_at"],
        "response_status": obs["response_status"],
        "latency_ms": obs["latency_ms"],
        "observation_id": obs["observation_id"],
    }
    return json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--probe-id", required=True)
    parser.add_argument("--key-path", required=True)
    parser.add_argument("--endpoint", required=True)
    parser.add_argument("--commitment-id", required=True)
    parser.add_argument("--api", default="http://127.0.0.1:8000")
    parser.add_argument("--mode-header", default=None)
    parser.add_argument("--count", type=int, default=2)
    parser.add_argument("--interval", type=float, default=0.5)
    args = parser.parse_args()

    sk = load_or_create_key(Path(args.key_path))
    vk_hex = sk.verify_key.encode().hex()
    print(f"probe={args.probe_id} pubkey={vk_hex} (demo process, not a commercial monitor)")

    for i in range(args.count):
        t0 = time.time()
        status = 0
        headers = {}
        if args.mode_header:
            headers["X-Demo-Mode"] = args.mode_header
        try:
            r = httpx.get(args.endpoint, headers=headers, timeout=5.0)
            status = r.status_code
        except Exception:
            status = 599
        latency_ms = int((time.time() - t0) * 1000)
        observed_at = datetime.now(timezone.utc).isoformat()
        obs = {
            "probe_id": args.probe_id,
            "commitment_id": args.commitment_id,
            "endpoint_id": args.endpoint,
            "observed_at": observed_at,
            "response_status": status,
            "latency_ms": latency_ms,
            "observation_id": str(uuid.uuid4()),
        }
        sig = sk.sign(canonical(obs)).signature.hex()
        body = {
            **obs,
            "observed_at_raw": observed_at,
            "signature_hex": sig,
            "public_key_hex": vk_hex,
        }
        resp = httpx.post(f"{args.api}/observations", json=body, timeout=10.0)
        print(i, status, latency_ms, resp.status_code, resp.text)
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
