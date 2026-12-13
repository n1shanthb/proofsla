#!/usr/bin/env bash
set -euo pipefail
ROOT="/mnt/e/proofcla"
CLI="$ROOT/infra/fiber/bin/ckb-cli"
SECRETS="$ROOT/secrets"

derive() {
  local role="$1"
  local key="$SECRETS/${role}.ckb.key"
  echo "=== $role ==="
  "$CLI" util key-info --privkey-path "$key" | tee "$SECRETS/${role}.key-info.txt"
  # Extract testnet address (ckt1...)
  addr=$("$CLI" util key-info --privkey-path "$key" | awk '/address:/{print $2; exit}')
  if [[ -z "$addr" ]]; then
    addr=$("$CLI" util key-info --privkey-path "$key" | awk '/testnet/{getline; print $NF; exit}')
  fi
  # Prefer explicit ckt line
  ckt=$("$CLI" util key-info --privkey-path "$key" | grep -oE 'ckt1[a-z0-9]+' | head -1 || true)
  if [[ -n "$ckt" ]]; then
    echo "$ckt" > "$SECRETS/${role}.address"
    echo "Address: $ckt"
  else
    echo "WARN: could not parse ckt address for $role" >&2
    cat "$SECRETS/${role}.key-info.txt" >&2
  fi
}

derive vendor
derive buyer
echo "Addresses written to secrets/*.address"
