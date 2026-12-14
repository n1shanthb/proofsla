$ErrorActionPreference = "Stop"
$Root = "E:\proofcla"
$Bin = Join-Path $Root "infra\fiber\winbin"
$Secrets = Join-Path $Root "secrets"

function Ensure-Node($Role, $RpcPort, $P2pPort) {
  $Dir = Join-Path $Root "infra\fiber\win-$Role"
  New-Item -ItemType Directory -Force -Path (Join-Path $Dir "ckb"), (Join-Path $Dir "logs") | Out-Null
  $CfgSrc = Join-Path $Bin "config\testnet\config.yml"
  $CfgDst = Join-Path $Dir "config.yml"
  Copy-Item $CfgSrc $CfgDst -Force
  $cfg = Get-Content $CfgDst -Raw
  $cfg = $cfg -replace '/ip4/0.0.0.0/tcp/8228', "/ip4/127.0.0.1/tcp/$P2pPort"
  $cfg = $cfg -replace '127.0.0.1:8227', "127.0.0.1:$RpcPort"
  # Prefer Nervos public testnet RPC; ckbapp.dev often fails TLS/cell-dep resolution on Windows
  $cfg = $cfg -replace 'rpc_url:\s*"[^"]+"', 'rpc_url: "https://testnet.ckb.dev/rpc"'
  Set-Content -Path $CfgDst -Value $cfg -NoNewline

  $KeyDst = Join-Path $Dir "ckb\key"
  if (-not (Test-Path $KeyDst)) {
    Copy-Item (Join-Path $Secrets "$Role.ckb.key") $KeyDst -Force
  }
  return $Dir
}

$VendorDir = Ensure-Node "vendor" 8227 8228
$BuyerDir  = Ensure-Node "buyer"  8237 8238

$VendorPass = (Get-Content (Join-Path $Secrets "vendor.password") -Raw).Trim()
$BuyerPass  = (Get-Content (Join-Path $Secrets "buyer.password") -Raw).Trim()

# Stop any leftover fnn.exe
Get-Process fnn -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

$env:RUST_LOG = "info"

Write-Host "Starting vendor..."
$env:FIBER_SECRET_KEY_PASSWORD = $VendorPass
Remove-Item Env:FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT -ErrorAction SilentlyContinue
$vendor = Start-Process -FilePath (Join-Path $Bin "fnn.exe") `
  -ArgumentList @("-c", (Join-Path $VendorDir "config.yml"), "-d", $VendorDir) `
  -RedirectStandardOutput (Join-Path $VendorDir "logs\fnn.out.log") `
  -RedirectStandardError (Join-Path $VendorDir "logs\fnn.err.log") `
  -PassThru -WindowStyle Hidden
$vendor.Id | Set-Content (Join-Path $VendorDir "fnn.pid")
Write-Host "vendor pid=$($vendor.Id)"

Write-Host "Starting buyer with auto-accept 100 CKB..."
$env:FIBER_SECRET_KEY_PASSWORD = $BuyerPass
$env:FIBER_AUTO_ACCEPT_CHANNEL_CKB_FUNDING_AMOUNT = "10000000000"
$buyer = Start-Process -FilePath (Join-Path $Bin "fnn.exe") `
  -ArgumentList @("-c", (Join-Path $BuyerDir "config.yml"), "-d", $BuyerDir) `
  -RedirectStandardOutput (Join-Path $BuyerDir "logs\fnn.out.log") `
  -RedirectStandardError (Join-Path $BuyerDir "logs\fnn.err.log") `
  -PassThru -WindowStyle Hidden
$buyer.Id | Set-Content (Join-Path $BuyerDir "fnn.pid")
Write-Host "buyer pid=$($buyer.Id)"

Start-Sleep -Seconds 6
Write-Host "Done. Checking RPC..."
try {
  $v = Invoke-RestMethod -Uri "http://127.0.0.1:8227/" -Method Post -ContentType "application/json" -Body '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}'
  Write-Host "vendor version=$($v.result.version) pubkey=$($v.result.pubkey) auto=$($v.result.auto_accept_channel_ckb_funding_amount)"
} catch { Write-Host "vendor RPC not ready: $_" }
try {
  $b = Invoke-RestMethod -Uri "http://127.0.0.1:8237/" -Method Post -ContentType "application/json" -Body '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}'
  Write-Host "buyer version=$($b.result.version) pubkey=$($b.result.pubkey) auto=$($b.result.auto_accept_channel_ckb_funding_amount)"
} catch { Write-Host "buyer RPC not ready: $_" }
