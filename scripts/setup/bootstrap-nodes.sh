#!/usr/bin/env bash
# Bootstrap two separately keyed Fiber v0.10.1 testnet nodes (vendor + buyer).
set -euo pipefail

ROOT="/mnt/e/proofcla"
BIN="$ROOT/infra/fiber/bin"
VENDOR="$ROOT/infra/fiber/vendor"
BUYER="$ROOT/infra/fiber/buyer"
SECRETS="$ROOT/secrets"
EVIDENCE="$ROOT/evidence/testnet"

mkdir -p "$BIN" "$VENDOR/ckb" "$BUYER/ckb" "$SECRETS" "$EVIDENCE"

echo "==> Ensuring FNN v0.10.1 binaries"
if [[ ! -x "$BIN/fnn" ]]; then
  cd "$BIN"
  curl -fsSL -o fnn.tgz \
    "https://github.com/nervosnetwork/fiber/releases/download/v0.10.1/fnn_v0.10.1-x86_64-linux-portable.tar.gz"
  tar -xzf fnn.tgz
  chmod +x fnn fnn-cli
  cp config/testnet/config.yml "$ROOT/infra/fiber/testnet-config.template.yml"
fi
"$BIN/fnn" --version

echo "==> Preparing node directories"
for ROLE in vendor buyer; do
  DIR="$ROOT/infra/fiber/$ROLE"
  mkdir -p "$DIR/ckb"
  cp "$ROOT/infra/fiber/testnet-config.template.yml" "$DIR/config.yml"
done

# Buyer uses alternate ports
sed -i 's|/ip4/0.0.0.0/tcp/8228|/ip4/127.0.0.1/tcp/8238|' "$BUYER/config.yml"
sed -i 's|127.0.0.1:8227|127.0.0.1:8237|' "$BUYER/config.yml"
# Vendor P2P listen on localhost for direct peer (hackathon local pair)
sed -i 's|/ip4/0.0.0.0/tcp/8228|/ip4/127.0.0.1/tcp/8228|' "$VENDOR/config.yml"

gen_key_if_needed() {
  local keyfile="$1"
  if [[ ! -f "$keyfile" ]]; then
    openssl rand -hex 32 > "$keyfile"
    chmod 600 "$keyfile"
    echo "Generated new key at $keyfile"
  else
    echo "Reusing existing key at $keyfile"
  fi
}

# Keep plaintext keys only under secrets/ then copy into node dirs before first start
gen_key_if_needed "$SECRETS/vendor.ckb.key"
gen_key_if_needed "$SECRETS/buyer.ckb.key"
# Passwords for key encryption (local demo only — never commit)
[[ -f "$SECRETS/vendor.password" ]] || openssl rand -hex 16 > "$SECRETS/vendor.password"
[[ -f "$SECRETS/buyer.password" ]] || openssl rand -hex 16 > "$SECRETS/buyer.password"
chmod 600 "$SECRETS"/*

# Copy plaintext keys into node ckb dirs if not already encrypted binary
copy_key() {
  local src="$1" dest="$2"
  if [[ ! -e "$dest" ]]; then
    cp "$src" "$dest"
    chmod 600 "$dest"
  fi
}
copy_key "$SECRETS/vendor.ckb.key" "$VENDOR/ckb/key"
copy_key "$SECRETS/buyer.ckb.key" "$BUYER/ckb/key"

echo "==> Attempting to download ckb-cli for address derivation"
CKB_CLI="$BIN/ckb-cli"
if [[ ! -x "$CKB_CLI" ]]; then
  # Official ckb-cli linux release
  curl -fsSL -o ckb-cli.tgz \
    "https://github.com/nervosnetwork/ckb-cli/releases/download/v1.12.0/ckb-cli_v1.12.0_x86_64-unknown-linux-gnu.tar.gz" \
    || curl -fsSL -o ckb-cli.tgz \
    "https://github.com/nervosnetwork/ckb-cli/releases/download/v1.11.0/ckb-cli_v1.11.0_x86_64-unknown-linux-gnu.tar.gz" \
    || true
  if [[ -f ckb-cli.tgz ]]; then
    tar -tzf ckb-cli.tgz | head -20 || true
    tar -xzf ckb-cli.tgz
    FOUND="$(find . -type f -name ckb-cli | head -1 || true)"
    if [[ -n "$FOUND" ]]; then
      cp "$FOUND" "$CKB_CLI"
      chmod +x "$CKB_CLI"
    fi
  fi
fi

echo "Bootstrap prep complete."
echo "Vendor dir: $VENDOR"
echo "Buyer dir:  $BUYER"
echo "Next: start nodes, derive addresses via node_info, claim faucet."
