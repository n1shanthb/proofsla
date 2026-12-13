#!/usr/bin/env bash
# Usage: rpc-call.sh <port> <method> [params-json-array]
set -euo pipefail
PORT="$1"
METHOD="$2"
PARAMS="${3:-[ ]}"
curl -sS -X POST -H "Content-Type: application/json" \
  --data "{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"${METHOD}\",\"params\":${PARAMS}}" \
  "http://127.0.0.1:${PORT}/"
echo
