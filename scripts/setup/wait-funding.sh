#!/usr/bin/env bash
set -euo pipefail
ROOT="/mnt/e/proofcla"
CLI="$ROOT/infra/fiber/bin/ckb-cli"
RPC="https://testnet.ckbapp.dev/"
MIN_CKB="${1:-1000}"
MAX_WAIT="${2:-600}"

need_more() {
  local role="$1"
  local addr bal intb
  addr="$(tr -d '\n\r' < "$ROOT/secrets/${role}.address")"
  bal="$("$CLI" --url "$RPC" wallet get-capacity --address "$addr" 2>/dev/null | awk '/total:/{print $2; exit}')"
  intb="${bal%%.*}"
  intb="${intb:-0}"
  echo "$role balance=${bal:-0} CKB"
  [[ "$intb" -lt "$MIN_CKB" ]]
}

elapsed=0
while (( elapsed < MAX_WAIT )); do
  v_need=0; b_need=0
  need_more vendor && v_need=1 || true
  need_more buyer && b_need=1 || true
  if [[ $v_need -eq 0 && $b_need -eq 0 ]]; then
    echo "Both accounts funded (>= ${MIN_CKB} CKB)."
    exit 0
  fi
  # Re-claim if still zero after a while
  if (( elapsed > 0 && elapsed % 90 == 0 )); then
    echo "Re-claiming faucet..."
    bash /tmp/claim-faucet.sh || true
  fi
  sleep 15
  elapsed=$((elapsed + 15))
  echo "Waiting funding... ${elapsed}s"
done
echo "TIMEOUT waiting for faucet funding" >&2
exit 1
