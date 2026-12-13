from __future__ import annotations

import hashlib
import json
import os
import secrets
from pathlib import Path

from nacl.exceptions import BadSignatureError
from nacl.signing import VerifyKey


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def generate_preimage() -> tuple[str, str]:
    """Return (preimage_hex_0x, payment_hash_hex_0x)."""
    raw = secrets.token_bytes(32)
    preimage = "0x" + raw.hex()
    payment_hash = "0x" + sha256_hex(raw)
    return preimage, payment_hash


def observation_message(obs: dict) -> bytes:
    """Canonical message for Ed25519 observation signatures."""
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


def verify_ed25519(public_key_hex: str, message: bytes, signature_hex: str) -> bool:
    try:
        vk = VerifyKey(bytes.fromhex(public_key_hex.removeprefix("0x")))
        vk.verify(message, bytes.fromhex(signature_hex.removeprefix("0x")))
        return True
    except (BadSignatureError, ValueError):
        return False


class PreimageStore:
    """Filesystem store for verifier-owned preimages. Never log contents."""

    def __init__(self, root: str):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def path_for(self, commitment_id: str) -> Path:
        return self.root / f"{commitment_id}.preimage"

    def save(self, commitment_id: str, preimage: str) -> None:
        path = self.path_for(commitment_id)
        path.write_text(preimage, encoding="utf-8")
        try:
            os.chmod(path, 0o600)
        except OSError:
            pass

    def load(self, commitment_id: str) -> str | None:
        path = self.path_for(commitment_id)
        if not path.exists():
            return None
        return path.read_text(encoding="utf-8").strip()

    def delete(self, commitment_id: str) -> None:
        path = self.path_for(commitment_id)
        if path.exists():
            path.unlink()
