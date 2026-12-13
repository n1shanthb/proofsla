#!/usr/bin/env bash
set -euo pipefail
ROOT="/mnt/e/proofcla"
BIN="$ROOT/infra/fiber/bin"

start_one() {
  local role="$1"
  local dir="$ROOT/infra/fiber/$role"
  local pass
  pass="$(tr -d '\n\r' < "$ROOT/secrets/${role}.password")"
  mkdir -p "$dir/logs"
  # Ensure plaintext key present if not yet encrypted
  if [[ ! -e "$dir/ckb/key" ]]; then
    cp "$ROOT/secrets/${role}.ckb.key" "$dir/ckb/key"
    chmod 600 "$dir/ckb/key"
  fi
  if pgrep -f "fnn -c $dir/config.yml" >/dev/null 2>&1; then
    echo "$role already running"
    return 0
  fi
  echo "Starting $role..."
  cd "$dir"
  # Auto-accept inbound CKB channel opens (0 = accept without contributing funding)
  # Buyer should accept vendor-initiated one-way channels.
  export FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=0
  nohup env FIBER_SECRET_KEY_PASSWORD="$pass" \
    FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT=0 \
    RUST_LOG=info \
    "$BIN/fnn" -c "$dir/config.yml" -d "$dir" \
    > "$dir/logs/fnn.log" 2>&1 &
  echo $! > "$dir/fnn.pid"
  echo "Started $role pid=$(cat "$dir/fnn.pid")"
}

start_one vendor
start_one buyer
sleep 3
echo "Tail vendor log:"
tail -n 30 "$ROOT/infra/fiber/vendor/logs/fnn.log" || true
echo "Tail buyer log:"
tail -n 30 "$ROOT/infra/fiber/buyer/logs/fnn.log" || true
