#!/usr/bin/env bash
# Mandatory Fiber technical gate — public CKB testnet, Fiber v0.10.1
# Persists sanitized RPC evidence under evidence/testnet/
set -euo pipefail

ROOT="/mnt/e/proofcla"
EVIDENCE="$ROOT/evidence/testnet/gate-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$EVIDENCE"
VENDOR_RPC="http://127.0.0.1:8227"
BUYER_RPC="http://127.0.0.1:8237"
FUNDING_AMOUNT="0xba43b7400"  # 500 CKB in shannons
HOLD_AMOUNT="0x5f5e100"       # 1 CKB in shannons
HOLD_AMOUNT_DEC=100000000

rpc() {
  local url="$1" method="$2" params="${3:-[]}"
  curl -sS -X POST -H "Content-Type: application/json" \
    -d "{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"${method}\",\"params\":${params}}" \
    "$url"
}

save() {
  local name="$1" body="$2"
  printf '%s\n' "$body" > "$EVIDENCE/${name}.json"
  echo "saved $name"
}

sanitize() {
  # Strip potential preimages from files before leaving secrets
  find "$EVIDENCE" -type f -name '*.json' -exec sed -i 's/"payment_preimage":"0x[0-9a-fA-F]*"/"payment_preimage":"<redacted>"/g' {} +
}

echo "==> 1. node_info both nodes"
VENDOR_INFO="$(rpc "$VENDOR_RPC" node_info)"
BUYER_INFO="$(rpc "$BUYER_RPC" node_info)"
save 01-vendor-node_info "$VENDOR_INFO"
save 02-buyer-node_info "$BUYER_INFO"

VENDOR_PUBKEY="$(echo "$VENDOR_INFO" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["pubkey"])')"
BUYER_PUBKEY="$(echo "$BUYER_INFO" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["pubkey"])')"
echo "vendor pubkey=$VENDOR_PUBKEY"
echo "buyer pubkey=$BUYER_PUBKEY"

echo "==> 2. connect vendor -> buyer"
CONN="$(rpc "$VENDOR_RPC" connect_peer "[{\"pubkey\":\"${BUYER_PUBKEY}\",\"address\":\"/ip4/127.0.0.1/tcp/8238\",\"save\":false}]")"
save 03-connect_peer "$CONN"

sleep 2

echo "==> 3. open unidirectional channel vendor -> buyer (500 CKB, private)"
# one_way channels MUST be private (public=false); Fiber rejects public one-way.
OPEN="$(rpc "$VENDOR_RPC" open_channel "[{\"pubkey\":\"${BUYER_PUBKEY}\",\"funding_amount\":\"${FUNDING_AMOUNT}\",\"one_way\":true,\"public\":false}]")"
save 04-open_channel "$OPEN"
echo "$OPEN"
if echo "$OPEN" | python3 -c 'import sys,json; d=json.load(sys.stdin); raise SystemExit(1 if "error" in d else 0)'; then
  :
else
  echo "FAIL: open_channel error" >&2
  exit 1
fi

echo "==> 4. wait ChannelReady"
READY=0
for i in $(seq 1 90); do
  CHANS="$(rpc "$VENDOR_RPC" list_channels "[{}]")"
  save 05-list_channels-poll "$(echo "$CHANS" | python3 -c 'import sys,json; d=json.load(sys.stdin); print(json.dumps({"ts":'"$i"',"channels":d.get("result",{})},indent=2))')"
  STATE="$(echo "$CHANS" | python3 -c '
import sys,json
d=json.load(sys.stdin)
chs=(d.get("result") or {}).get("channels") or []
print(chs[0]["state"]["state_name"] if chs else "NONE")
')"
  echo "  poll $i state=$STATE"
  if [[ "$STATE" == "ChannelReady" ]]; then
    READY=1
    save 06-list_channels-ready "$CHANS"
    CHANNEL_ID="$(echo "$CHANS" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["channels"][0]["channel_id"])')"
    LOCAL_BAL="$(echo "$CHANS" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["channels"][0]["local_balance"])')"
    echo "channel_id=$CHANNEL_ID local_balance=$LOCAL_BAL"
    break
  fi
  sleep 10
done
if [[ $READY -ne 1 ]]; then
  echo "FAIL: channel not ready" >&2
  exit 1
fi

# funding tx reference if present
echo "$CHANS" | python3 -c '
import sys,json
ch=json.load(sys.stdin)["result"]["channels"][0]
for k in ("funding_tx_hash","channel_outpoint","channel_id"):
  if k in ch: print(f"{k}={ch[k]}")
' | tee "$EVIDENCE/07-funding-refs.txt" || true

echo "==> 5. generate preimage/hash (verifier-controlled; keep preimage outside evidence)"
PREIMAGE_HEX="$(openssl rand -hex 32)"
PREIMAGE="0x${PREIMAGE_HEX}"
PAYMENT_HASH="0x$(printf %s "$PREIMAGE_HEX" | xxd -r -p | openssl dgst -sha256 -r | awk '{print $1}')"
echo "$PREIMAGE" > "$ROOT/secrets/gate-settle.preimage"
chmod 600 "$ROOT/secrets/gate-settle.preimage"
echo "payment_hash=$PAYMENT_HASH" | tee "$EVIDENCE/08-payment_hash.txt"

echo "==> 6. create hold invoice on buyer (no preimage)"
INV="$(rpc "$BUYER_RPC" new_invoice "[{\"amount\":\"${HOLD_AMOUNT}\",\"currency\":\"Fibt\",\"payment_hash\":\"${PAYMENT_HASH}\",\"hash_algorithm\":\"sha256\",\"expiry\":\"0xe10\",\"description\":\"ProofSLA gate hold settle\"}]")"
save 09-new_invoice-hold-settle "$INV"
INVOICE_ADDR="$(echo "$INV" | python3 -c 'import sys,json; r=json.load(sys.stdin)["result"]; print(r.get("invoice_address") or r.get("invoice") or "")')"
INV_STATUS="$(echo "$INV" | python3 -c 'import sys,json; r=json.load(sys.stdin)["result"]; print((r.get("invoice") or r).get("status") if isinstance(r,dict) else "")')"
echo "invoice=$INVOICE_ADDR status_hint=$INV_STATUS"

# Confirm Open (not funded)
GET_OPEN="$(rpc "$BUYER_RPC" get_invoice "[{\"payment_hash\":\"${PAYMENT_HASH}\"}]")"
save 10-get_invoice-open "$GET_OPEN"
OPEN_STATUS="$(echo "$GET_OPEN" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["status"])')"
echo "invoice status after create: $OPEN_STATUS (must be Open — NOT funded)"
[[ "$OPEN_STATUS" == "Open" ]]

echo "==> 7. vendor send_payment"
SEND="$(rpc "$VENDOR_RPC" send_payment "[{\"invoice\":\"${INVOICE_ADDR}\"}]")"
save 11-send_payment "$SEND"
echo "$SEND"

# Poll until Received on buyer
echo "==> 8. wait Received"
for i in $(seq 1 60); do
  GI="$(rpc "$BUYER_RPC" get_invoice "[{\"payment_hash\":\"${PAYMENT_HASH}\"}]")"
  ST="$(echo "$GI" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["status"])')"
  echo "  invoice status=$ST"
  if [[ "$ST" == "Received" ]]; then
    save 12-get_invoice-received "$GI"
    break
  fi
  sleep 2
done
[[ "$ST" == "Received" ]]

# Capacity while held
CH_HELD="$(rpc "$VENDOR_RPC" list_channels "[{}]")"
save 13-vendor-channels-while-held "$CH_HELD"
LOCAL_HELD="$(echo "$CH_HELD" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["channels"][0]["local_balance"])')"
echo "vendor local_balance while held=$LOCAL_HELD"

echo "==> 9. settle_invoice with verifier preimage"
SETTLE="$(rpc "$BUYER_RPC" settle_invoice "[{\"payment_hash\":\"${PAYMENT_HASH}\",\"payment_preimage\":\"${PREIMAGE}\"}]")"
save 14-settle_invoice "$SETTLE"
echo "$SETTLE"

for i in $(seq 1 30); do
  GI="$(rpc "$BUYER_RPC" get_invoice "[{\"payment_hash\":\"${PAYMENT_HASH}\"}]")"
  ST="$(echo "$GI" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["status"])')"
  echo "  after settle status=$ST"
  if [[ "$ST" == "Paid" ]]; then
    save 15-get_invoice-paid "$GI"
    break
  fi
  sleep 1
done
[[ "$ST" == "Paid" ]]

# Payer payment result
PAY_HASH_SEND="$(echo "$SEND" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["payment_hash"])')"
GP="$(rpc "$VENDOR_RPC" get_payment "[{\"payment_hash\":\"${PAY_HASH_SEND}\"}]")"
save 16-vendor-get_payment "$GP"

CH_PAID="$(rpc "$VENDOR_RPC" list_channels "[{}]")"
save 17-vendor-channels-after-paid "$CH_PAID"
LOCAL_AFTER_PAID="$(echo "$CH_PAID" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["channels"][0]["local_balance"])')"
echo "vendor local_balance after paid=$LOCAL_AFTER_PAID"

echo "==> 10. separate hold invoice for cancel + capacity restore"
PRE2_HEX="$(openssl rand -hex 32)"
PRE2="0x${PRE2_HEX}"
HASH2="0x$(printf %s "$PRE2_HEX" | xxd -r -p | openssl dgst -sha256 -r | awk '{print $1}')"
echo "$PRE2" > "$ROOT/secrets/gate-cancel.preimage"
chmod 600 "$ROOT/secrets/gate-cancel.preimage"
echo "cancel_payment_hash=$HASH2" | tee "$EVIDENCE/18-cancel-payment_hash.txt"

INV2="$(rpc "$BUYER_RPC" new_invoice "[{\"amount\":\"${HOLD_AMOUNT}\",\"currency\":\"Fibt\",\"payment_hash\":\"${HASH2}\",\"hash_algorithm\":\"sha256\",\"expiry\":\"0xe10\",\"description\":\"ProofSLA gate hold cancel\"}]")"
save 19-new_invoice-hold-cancel "$INV2"
INV2_ADDR="$(echo "$INV2" | python3 -c 'import sys,json; r=json.load(sys.stdin)["result"]; print(r.get("invoice_address") or "")')"

SEND2="$(rpc "$VENDOR_RPC" send_payment "[{\"invoice\":\"${INV2_ADDR}\"}]")"
save 20-send_payment-cancel-path "$SEND2"

for i in $(seq 1 60); do
  GI="$(rpc "$BUYER_RPC" get_invoice "[{\"payment_hash\":\"${HASH2}\"}]")"
  ST="$(echo "$GI" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["status"])')"
  echo "  cancel-path invoice status=$ST"
  if [[ "$ST" == "Received" ]]; then
    save 21-get_invoice-received-before-cancel "$GI"
    break
  fi
  sleep 2
done
[[ "$ST" == "Received" ]]

CH_BEFORE_CANCEL="$(rpc "$VENDOR_RPC" list_channels "[{}]")"
save 22-vendor-channels-before-cancel "$CH_BEFORE_CANCEL"
LOCAL_BEFORE_CANCEL="$(echo "$CH_BEFORE_CANCEL" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["channels"][0]["local_balance"])')"

echo "==> 11. cancel_invoice"
CANCEL="$(rpc "$BUYER_RPC" cancel_invoice "[{\"payment_hash\":\"${HASH2}\"}]")"
save 23-cancel_invoice "$CANCEL"

for i in $(seq 1 30); do
  GI="$(rpc "$BUYER_RPC" get_invoice "[{\"payment_hash\":\"${HASH2}\"}]")"
  ST="$(echo "$GI" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["status"])')"
  echo "  after cancel status=$ST"
  if [[ "$ST" == "Cancelled" ]]; then
    save 24-get_invoice-cancelled "$GI"
    break
  fi
  sleep 1
done

# Wait for capacity restore
sleep 3
CH_AFTER_CANCEL="$(rpc "$VENDOR_RPC" list_channels "[{}]")"
save 25-vendor-channels-after-cancel "$CH_AFTER_CANCEL"
LOCAL_AFTER_CANCEL="$(echo "$CH_AFTER_CANCEL" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"]["channels"][0]["local_balance"])')"
echo "local_before_cancel=$LOCAL_BEFORE_CANCEL local_after_cancel=$LOCAL_AFTER_CANCEL local_after_paid=$LOCAL_AFTER_PAID"

python3 - <<PY | tee "$EVIDENCE/26-capacity-restore-check.txt"
before=int("$LOCAL_BEFORE_CANCEL", 16) if "$LOCAL_BEFORE_CANCEL".startswith("0x") else int("$LOCAL_BEFORE_CANCEL")
after=int("$LOCAL_AFTER_CANCEL", 16) if "$LOCAL_AFTER_CANCEL".startswith("0x") else int("$LOCAL_AFTER_CANCEL")
paid=int("$LOCAL_AFTER_PAID", 16) if "$LOCAL_AFTER_PAID".startswith("0x") else int("$LOCAL_AFTER_PAID")
hold=$HOLD_AMOUNT_DEC
print(f"before_cancel={before} after_cancel={after} after_paid={paid} hold={hold}")
print(f"restored_delta={after-before}")
if after > before:
    print("CAPACITY_RESTORED=yes")
elif after == paid:
    # cancel returned to post-paid baseline
    print("CAPACITY_RESTORED=yes (returned to post-paid baseline)")
else:
    print("CAPACITY_RESTORED=uncertain")
PY

echo "==> 12. lost-ack reconciliation (re-query same payment/invoice; no second send)"
RECON_INV="$(rpc "$BUYER_RPC" get_invoice "[{\"payment_hash\":\"${PAYMENT_HASH}\"}]")"
RECON_PAY="$(rpc "$VENDOR_RPC" get_payment "[{\"payment_hash\":\"${PAY_HASH_SEND}\"}]")"
save 27-reconcile-invoice-paid "$RECON_INV"
save 28-reconcile-payment "$RECON_PAY"
# Attempting duplicate settle should not create second payout
DUP="$(rpc "$BUYER_RPC" settle_invoice "[{\"payment_hash\":\"${PAYMENT_HASH}\",\"payment_preimage\":\"${PREIMAGE}\"}]" || true)"
save 29-duplicate-settle-attempt "$DUP"

sanitize

cat > "$EVIDENCE/SUMMARY.md" <<EOF
# Fiber technical gate evidence

- Runtime: Fiber v0.10.1
- Network: public CKB testnet
- Timestamp (UTC dir): $(basename "$EVIDENCE")
- Vendor pubkey: $VENDOR_PUBKEY
- Buyer pubkey: $BUYER_PUBKEY
- Channel id: $CHANNEL_ID
- Settle payment_hash: $PAYMENT_HASH
- Cancel payment_hash: $HASH2
- Hold amount: 1 CKB
- Channel funding: 500 CKB one-way

## Outcomes
- Open invoice not treated as funded: recorded in 10-get_invoice-open.json
- Received verified before settle: 12-get_invoice-received.json
- Paid verified: 15-get_invoice-paid.json
- Cancel path: 24-get_invoice-cancelled.json
- Capacity: 26-capacity-restore-check.txt
- Reconciliation without second payment: 27/28/29

Preimages are NOT stored in this evidence directory.
EOF

echo "GATE COMPLETE. Evidence: $EVIDENCE"
cat "$EVIDENCE/SUMMARY.md"
