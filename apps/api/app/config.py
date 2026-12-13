from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    proofsla_network: str = "testnet"
    proofsla_mainnet_enabled: bool = False

    api_host: str = "127.0.0.1"
    api_port: int = 8000
    database_url: str = "sqlite+aiosqlite:///./proofsla.db"

    vendor_fiber_rpc: str = "http://127.0.0.1:8227/"
    buyer_fiber_rpc: str = "http://127.0.0.1:8237/"
    fiber_chain: str = "testnet"
    fiber_currency: str = "Fibt"

    demo_endpoint_url: str = "http://127.0.0.1:8100"
    verifier_preimage_store: str = "../../secrets/preimages"

    # MVP policy: both probes must report status >= 500 within coverage window
    # for consecutive required samples → BREACHED. Otherwise HEALTHY/UNKNOWN.
    policy_version: str = "availability-v1"
    policy_required_samples: int = 2
    policy_breach_status_min: int = 500
    policy_max_evidence_age_seconds: int = 120


@lru_cache
def get_settings() -> Settings:
    return Settings()
