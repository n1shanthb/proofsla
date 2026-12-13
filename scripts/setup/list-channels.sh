#!/usr/bin/env bash
set -euo pipefail
for port in 8227 8237; do
  echo "=== channels on $port ==="
  curl -sS -X POST -H "Content-Type: application/json" \
    --data '{"id":1,"jsonrpc":"2.0","method":"list_channels","params":[{}]}' \
    "http://127.0.0.1:${port}/" | python3 -m json.tool
done
echo "=== pending vendor ==="
curl -sS -X POST -H "Content-Type: application/json" \
  --data '{"id":1,"jsonrpc":"2.0","method":"list_channels","params":[{"include_closed":true}]}' \
  "http://127.0.0.1:8227/" | python3 -m json.tool | head -120
echo "=== vendor log channel lines ==="
grep -iE 'channel|funding|accept|error|reject' /mnt/e/proofcla/infra/fiber/vendor/logs/fnn.log | tail -40 || true
echo "=== buyer log channel lines ==="
grep -iE 'channel|funding|accept|error|reject' /mnt/e/proofcla/infra/fiber/buyer/logs/fnn.log | tail -40 || true
