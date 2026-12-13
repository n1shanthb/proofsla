from __future__ import annotations

from typing import Any

import httpx

from .config import get_settings


class FiberError(RuntimeError):
    pass


class FiberClient:
    """Thin JSON-RPC client for Fiber v0.10.1. Never treats Open as funded."""

    def __init__(self, rpc_url: str):
        self.rpc_url = rpc_url.rstrip("/") + "/"

    async def call(self, method: str, params: list[Any] | None = None) -> Any:
        payload = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or []}
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(self.rpc_url, json=payload)
            resp.raise_for_status()
            data = resp.json()
        if "error" in data and data["error"]:
            raise FiberError(str(data["error"]))
        return data.get("result")

    async def node_info(self) -> dict:
        return await self.call("node_info")

    async def get_invoice(self, payment_hash: str) -> dict:
        return await self.call("get_invoice", [{"payment_hash": payment_hash}])

    async def new_hold_invoice(
        self,
        *,
        amount_hex: str,
        payment_hash: str,
        description: str,
        expiry_hex: str = "0xe10",
    ) -> dict:
        settings = get_settings()
        return await self.call(
            "new_invoice",
            [
                {
                    "amount": amount_hex,
                    "currency": settings.fiber_currency,
                    "payment_hash": payment_hash,
                    "hash_algorithm": "sha256",
                    "expiry": expiry_hex,
                    "description": description,
                }
            ],
        )

    async def send_payment(self, invoice: str) -> dict:
        return await self.call("send_payment", [{"invoice": invoice}])

    async def get_payment(self, payment_hash: str) -> dict:
        return await self.call("get_payment", [{"payment_hash": payment_hash}])

    async def settle_invoice(self, payment_hash: str, payment_preimage: str) -> dict:
        return await self.call(
            "settle_invoice",
            [{"payment_hash": payment_hash, "payment_preimage": payment_preimage}],
        )

    async def cancel_invoice(self, payment_hash: str) -> dict:
        return await self.call("cancel_invoice", [{"payment_hash": payment_hash}])

    async def list_channels(self) -> list[dict]:
        result = await self.call("list_channels", [{}])
        return (result or {}).get("channels") or []


def vendor_fiber() -> FiberClient:
    return FiberClient(get_settings().vendor_fiber_rpc)


def buyer_fiber() -> FiberClient:
    return FiberClient(get_settings().buyer_fiber_rpc)


def assert_testnet_only() -> None:
    settings = get_settings()
    if settings.proofsla_mainnet_enabled:
        raise FiberError("Mainnet is disabled for this prototype")
    if settings.fiber_chain != "testnet" or settings.proofsla_network != "testnet":
        raise FiberError("Cross-network / non-testnet configuration rejected")
