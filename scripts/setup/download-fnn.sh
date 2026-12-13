#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BIN="$ROOT/infra/fiber/bin"
mkdir -p "$BIN"
cd "$BIN"

if [[ ! -x ./fnn ]]; then
  echo "Downloading FNN v0.10.1 portable (linux x86_64)..."
  curl -fsSL -o fnn.tgz \
    "https://github.com/nervosnetwork/fiber/releases/download/v0.10.1/fnn_v0.10.1-x86_64-linux-portable.tar.gz"
  tar -xzf fnn.tgz
  find . -maxdepth 5 -type f \( -name fnn -o -name fnn-cli -o -name config.yml \) | head -40
  FNN_PATH="$(find . -type f -name fnn | head -1)"
  CLI_PATH="$(find . -type f -name fnn-cli | head -1)"
  echo "Found: $FNN_PATH $CLI_PATH"
  cp "$FNN_PATH" ./fnn
  cp "$CLI_PATH" ./fnn-cli
  chmod +x ./fnn ./fnn-cli
  CFG="$(find . -type f -path '*/testnet/config.yml' | head -1)"
  if [[ -n "$CFG" ]]; then
    cp "$CFG" "$ROOT/infra/fiber/testnet-config.template.yml"
    echo "Copied config template from $CFG"
  fi
fi

./fnn --version || true
ls -la ./fnn ./fnn-cli
echo "FNN ready at $BIN"
