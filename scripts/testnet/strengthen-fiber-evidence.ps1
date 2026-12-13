# Strengthens Fiber gate evidence on live Windows nodes:
# 1) Cancel releases capacity that can be reused in another payment
# 2) Lost-ack reconcile via original invoice hash (no second payment)
# 3) Protocol duplicate settle rejection vs app-level idempotency notes
$ErrorActionPreference = "Stop"
$Root = "E:\proofcla"
$Evidence = Join-Path $Root ("evidence\testnet\strengthen-{0:yyyyMMddTHHmmssZ}" -f (Get-Date).ToUniversalTime())
New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
$VendorRpc = "http://127.0.0.1:8227/"
$BuyerRpc  = "http://127.0.0.1:8237/"
$HoldAmount = "0x5f5e100" # 1 CKB
$Secrets = Join-Path $Root "secrets"

function Invoke-FiberRpc($Url, $Method, $Params) {
  $body = @{ jsonrpc = "2.0"; id = 1; method = $Method; params = $Params } | ConvertTo-Json -Compress -Depth 20
  return Invoke-RestMethod -Uri $Url -Method Post -ContentType "application/json" -Body $body
}
function Save-Json($Name, $Obj) {
  ($Obj | ConvertTo-Json -Depth 30) | Set-Content -Path (Join-Path $Evidence "$Name.json") -Encoding utf8
}
function New-PreimagePair {
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $pre = "0x" + (($bytes | ForEach-Object { $_.ToString("x2") }) -join "")
  $hash = "0x" + ((([System.Security.Cryptography.SHA256]::Create()).ComputeHash($bytes) | ForEach-Object { $_.ToString("x2") }) -join "")
  return @{ Preimage = $pre; Hash = $hash }
}
function Get-Channel {
  $chs = Invoke-FiberRpc $VendorRpc "list_channels" @(@{})
  return @($chs.result.channels)[0]
}
function Wait-Invoice($Hash, $Want, $Label) {
  for ($i = 1; $i -le 60; $i++) {
    $gi = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $Hash })
    $st = $gi.result.status
    Write-Host "  $Label status=$st"
    if ($st -eq $Want) { return $gi }
    Start-Sleep -Seconds 1
  }
  throw "Timeout waiting for $Want on $Hash"
}

Write-Host "Evidence dir: $Evidence"
$ch0 = Get-Channel
Save-Json "00-channel-baseline" @{ channel = $ch0 }
$local0 = $ch0.local_balance
$offered0 = $ch0.offered_tlc_balance
Write-Host "baseline local=$local0 offered=$offered0"

# --- A: hold then cancel, measure capacity ---
Write-Host "==> A hold+cancel capacity release"
$p1 = New-PreimagePair
Set-Content (Join-Path $Secrets "strengthen-cancel.preimage") $p1.Preimage
$inv1 = Invoke-FiberRpc $BuyerRpc "new_invoice" @(@{
  amount = $HoldAmount; currency = "Fibt"; payment_hash = $p1.Hash
  hash_algorithm = "sha256"; expiry = "0xe10"; description = "ProofSLA strengthen cancel"
})
Save-Json "01-invoice-open-cancel" $inv1
$open1 = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $p1.Hash })
Save-Json "02-get-open-cancel" $open1
if ($open1.result.status -ne "Open") { throw "expected Open" }

$send1 = Invoke-FiberRpc $VendorRpc "send_payment" @(@{ invoice = $inv1.result.invoice_address })
Save-Json "03-send-cancel-hold" $send1
$rec1 = Wait-Invoice $p1.Hash "Received" "cancel-hold"
Save-Json "04-received-cancel-hold" $rec1
$chHeld = Get-Channel
Save-Json "05-channel-while-held" @{ channel = $chHeld }
Write-Host "while held local=$($chHeld.local_balance) offered=$($chHeld.offered_tlc_balance)"

$cancel = Invoke-FiberRpc $BuyerRpc "cancel_invoice" @(@{ payment_hash = $p1.Hash })
Save-Json "06-cancel" $cancel
$cancSt = Wait-Invoice $p1.Hash "Cancelled" "after-cancel"
Save-Json "07-cancelled" $cancSt
Start-Sleep -Seconds 2
$chAfterCancel = Get-Channel
Save-Json "08-channel-after-cancel" @{ channel = $chAfterCancel }
Write-Host "after cancel local=$($chAfterCancel.local_balance) offered=$($chAfterCancel.offered_tlc_balance)"

# --- B: reuse restored capacity with a NEW payment that settles ---
Write-Host "==> B reuse capacity with new settle payment"
$p2 = New-PreimagePair
Set-Content (Join-Path $Secrets "strengthen-reuse.preimage") $p2.Preimage
$inv2 = Invoke-FiberRpc $BuyerRpc "new_invoice" @(@{
  amount = $HoldAmount; currency = "Fibt"; payment_hash = $p2.Hash
  hash_algorithm = "sha256"; expiry = "0xe10"; description = "ProofSLA strengthen reuse settle"
})
Save-Json "09-invoice-reuse" $inv2
$send2 = Invoke-FiberRpc $VendorRpc "send_payment" @(@{ invoice = $inv2.result.invoice_address })
Save-Json "10-send-reuse" $send2
if ($null -ne $send2.error) { throw "reuse send failed: $($send2.error | ConvertTo-Json -Compress)" }
$rec2 = Wait-Invoice $p2.Hash "Received" "reuse-hold"
Save-Json "11-received-reuse" $rec2
$chReuseHeld = Get-Channel
Save-Json "12-channel-reuse-held" @{ channel = $chReuseHeld }

$settle = Invoke-FiberRpc $BuyerRpc "settle_invoice" @(@{ payment_hash = $p2.Hash; payment_preimage = $p2.Preimage })
Save-Json "13-settle-reuse" $settle
$paid = Wait-Invoice $p2.Hash "Paid" "reuse-paid"
Save-Json "14-paid-reuse" $paid
$pay = Invoke-FiberRpc $VendorRpc "get_payment" @(@{ payment_hash = $send2.result.payment_hash })
# redact preimage before save
if ($pay.result.payment_preimage) { $pay.result.payment_preimage = "<redacted>" }
Save-Json "15-vendor-payment-reuse" $pay
$chAfterReuse = Get-Channel
Save-Json "16-channel-after-reuse-paid" @{ channel = $chAfterReuse }

# --- C: lost-ack reconcile on original hash (no second send_payment) ---
Write-Host "==> C lost-ack reconcile original invoice (no second payment)"
$reconInv = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $p2.Hash })
$reconPay = Invoke-FiberRpc $VendorRpc "get_payment" @(@{ payment_hash = $send2.result.payment_hash })
if ($reconPay.result.payment_preimage) { $reconPay.result.payment_preimage = "<redacted>" }
Save-Json "17-reconcile-invoice" $reconInv
Save-Json "18-reconcile-payment" $reconPay

# Protocol-level duplicate rejection
$dupProto = $null
try {
  $dupProto = Invoke-FiberRpc $BuyerRpc "settle_invoice" @(@{ payment_hash = $p2.Hash; payment_preimage = $p2.Preimage })
} catch {
  $dupProto = @{ error = "$_" }
}
Save-Json "19-protocol-duplicate-settle" $dupProto

# Simulate lost ack: do NOT call send_payment again; record that app must reconcile
$noSecond = @{
  rule = "Never create a second payment for the same commitment/invoice_hash"
  original_payment_hash = $p2.Hash
  reconcile_invoice_status = $reconInv.result.status
  reconcile_payment_status = $reconPay.result.status
  second_send_payment_invoked = $false
}
Save-Json "20-app-idempotency-no-second-payment" $noSecond

# --- summary ---
$summary = @"
# Fiber strengthen evidence

- Runtime: Fiber v0.10.1 Windows native
- Network: public CKB testnet
- Dir: $Evidence

## Capacity reuse
- Baseline local=$local0 offered=$offered0
- While cancel-hold offered=$($chHeld.offered_tlc_balance)
- After cancel offered=$($chAfterCancel.offered_tlc_balance)
- Reuse send_payment succeeded: $(if ($null -eq $send2.error) { 'yes' } else { 'no' })
- Reuse settled Paid: $($paid.result.status)
- After reuse paid local=$($chAfterReuse.local_balance)

## Lost-ack / duplicates
- Reconciled invoice status: $($reconInv.result.status)
- Reconciled payment status: $($reconPay.result.status)
- Protocol duplicate settle: see 19-protocol-duplicate-settle.json
- Application second send_payment: false (20-app-idempotency-no-second-payment.json)

CAPACITY_REUSE=$(if ($null -eq $send2.error -and $paid.result.status -eq 'Paid') { 'PASS' } else { 'FAIL' })
"@
$summary | Set-Content (Join-Path $Evidence "SUMMARY.md")
Write-Host $summary
Write-Host "STRENGTHEN COMPLETE"
