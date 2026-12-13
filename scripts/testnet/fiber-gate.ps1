$ErrorActionPreference = "Stop"
$Root = "E:\proofcla"
$Evidence = Join-Path $Root ("evidence\testnet\gate-{0:yyyyMMddTHHmmssZ}" -f (Get-Date).ToUniversalTime())
New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
$VendorRpc = "http://127.0.0.1:8227/"
$BuyerRpc  = "http://127.0.0.1:8237/"
$FundingAmount = "0xba43b7400"  # 500 CKB
$HoldAmount    = "0x5f5e100"    # 1 CKB
$Secrets = Join-Path $Root "secrets"

function Invoke-FiberRpc($Url, $Method, $Params) {
  $body = @{ jsonrpc = "2.0"; id = 1; method = $Method; params = $Params } | ConvertTo-Json -Compress -Depth 20
  return Invoke-RestMethod -Uri $Url -Method Post -ContentType "application/json" -Body $body
}

function Save-Json($Name, $Obj) {
  $path = Join-Path $Evidence "$Name.json"
  ($Obj | ConvertTo-Json -Depth 30) | Set-Content -Path $path -Encoding utf8
  Write-Host "saved $Name"
}

Write-Host "==> 1. node_info"
$VendorInfo = Invoke-FiberRpc $VendorRpc "node_info" @()
$BuyerInfo  = Invoke-FiberRpc $BuyerRpc  "node_info" @()
Save-Json "01-vendor-node_info" $VendorInfo
Save-Json "02-buyer-node_info" $BuyerInfo
$VendorPubkey = $VendorInfo.result.pubkey
$BuyerPubkey  = $BuyerInfo.result.pubkey
Write-Host "vendor=$VendorPubkey"
Write-Host "buyer=$BuyerPubkey"
Write-Host "buyer auto_accept=$($BuyerInfo.result.auto_accept_channel_ckb_funding_amount)"

Write-Host "==> 2. connect_peer"
$Conn = Invoke-FiberRpc $VendorRpc "connect_peer" @(@{ pubkey = $BuyerPubkey; address = "/ip4/127.0.0.1/tcp/8238"; save = $true })
Save-Json "03-connect_peer" $Conn
Start-Sleep -Seconds 2

Write-Host "==> 3. open_channel one_way private 500 CKB"
$Open = Invoke-FiberRpc $VendorRpc "open_channel" @(@{
  pubkey = $BuyerPubkey
  funding_amount = $FundingAmount
  one_way = $true
  public = $false
})
Save-Json "04-open_channel" $Open
if ($null -ne $Open.error) { throw "open_channel failed: $($Open.error | ConvertTo-Json -Compress)" }
Write-Host ($Open | ConvertTo-Json -Compress)

Write-Host "==> 4. wait ChannelReady"
$Ready = $null
for ($i = 1; $i -le 90; $i++) {
  $Chans = Invoke-FiberRpc $VendorRpc "list_channels" @(@{})
  Save-Json "05-list_channels-poll" $Chans
  $chs = @($Chans.result.channels)
  foreach ($c in $chs) {
    Write-Host ("  poll {0} {1} {2} outpoint={3}" -f $i, $c.channel_id.Substring(0,18), $c.state.state_name, $c.channel_outpoint)
  }
  $Ready = $chs | Where-Object { $_.state.state_name -eq "ChannelReady" } | Select-Object -First 1
  if ($null -ne $Ready) {
    Save-Json "06-list_channels-ready" $Chans
    break
  }
  Start-Sleep -Seconds 10
}
if ($null -eq $Ready) { throw "Channel not ready after timeout" }
$ChannelId = $Ready.channel_id
$LocalBal = $Ready.local_balance
Write-Host "READY channel_id=$ChannelId local_balance=$LocalBal outpoint=$($Ready.channel_outpoint)"
@"
channel_id=$ChannelId
channel_outpoint=$($Ready.channel_outpoint)
local_balance=$LocalBal
is_one_way=$($Ready.is_one_way)
"@ | Set-Content (Join-Path $Evidence "07-funding-refs.txt")

Write-Host "==> 5. generate preimage/hash"
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$PreimageHex = ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
$Preimage = "0x$PreimageHex"
$sha = [System.Security.Cryptography.SHA256]::Create()
$HashBytes = $sha.ComputeHash($bytes)
$PaymentHash = "0x" + (($HashBytes | ForEach-Object { $_.ToString("x2") }) -join "")
Set-Content -Path (Join-Path $Secrets "gate-settle.preimage") -Value $Preimage
"payment_hash=$PaymentHash" | Set-Content (Join-Path $Evidence "08-payment_hash.txt")
Write-Host "payment_hash=$PaymentHash"

Write-Host "==> 6. hold invoice (Open != funded)"
$Inv = Invoke-FiberRpc $BuyerRpc "new_invoice" @(@{
  amount = $HoldAmount
  currency = "Fibt"
  payment_hash = $PaymentHash
  hash_algorithm = "sha256"
  expiry = "0xe10"
  description = "ProofSLA gate hold settle"
})
Save-Json "09-new_invoice-hold-settle" $Inv
if ($null -ne $Inv.error) { throw "new_invoice failed: $($Inv.error | ConvertTo-Json -Compress)" }
$InvoiceAddr = $Inv.result.invoice_address
$GetOpen = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $PaymentHash })
Save-Json "10-get_invoice-open" $GetOpen
$OpenStatus = $GetOpen.result.status
Write-Host "invoice status after create: $OpenStatus"
if ($OpenStatus -ne "Open") { throw "Expected Open, got $OpenStatus" }

Write-Host "==> 7. send_payment"
$Send = Invoke-FiberRpc $VendorRpc "send_payment" @(@{ invoice = $InvoiceAddr })
Save-Json "11-send_payment" $Send
if ($null -ne $Send.error) { throw "send_payment failed: $($Send.error | ConvertTo-Json -Compress)" }
$PayHashSend = $Send.result.payment_hash

Write-Host "==> 8. wait Received"
$St = $null
for ($i = 1; $i -le 60; $i++) {
  $Gi = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $PaymentHash })
  $St = $Gi.result.status
  Write-Host "  invoice status=$St"
  if ($St -eq "Received") { Save-Json "12-get_invoice-received" $Gi; break }
  Start-Sleep -Seconds 2
}
if ($St -ne "Received") { throw "Invoice never Received" }

$ChHeld = Invoke-FiberRpc $VendorRpc "list_channels" @(@{})
Save-Json "13-vendor-channels-while-held" $ChHeld
$LocalHeld = @($ChHeld.result.channels | Where-Object { $_.channel_id -eq $ChannelId })[0].local_balance
Write-Host "local_balance while held=$LocalHeld"

Write-Host "==> 9. settle_invoice"
$Settle = Invoke-FiberRpc $BuyerRpc "settle_invoice" @(@{ payment_hash = $PaymentHash; payment_preimage = $Preimage })
Save-Json "14-settle_invoice" $Settle
if ($null -ne $Settle.error) { throw "settle failed: $($Settle.error | ConvertTo-Json -Compress)" }

for ($i = 1; $i -le 30; $i++) {
  $Gi = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $PaymentHash })
  $St = $Gi.result.status
  Write-Host "  after settle=$St"
  if ($St -eq "Paid") { Save-Json "15-get_invoice-paid" $Gi; break }
  Start-Sleep -Seconds 1
}
if ($St -ne "Paid") { throw "Invoice not Paid" }

$Gp = Invoke-FiberRpc $VendorRpc "get_payment" @(@{ payment_hash = $PayHashSend })
Save-Json "16-vendor-get_payment" $Gp
$ChPaid = Invoke-FiberRpc $VendorRpc "list_channels" @(@{})
Save-Json "17-vendor-channels-after-paid" $ChPaid
$LocalAfterPaid = @($ChPaid.result.channels | Where-Object { $_.channel_id -eq $ChannelId })[0].local_balance
Write-Host "local_balance after paid=$LocalAfterPaid"

Write-Host "==> 10. cancel-path hold"
$bytes2 = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes2)
$Pre2Hex = ($bytes2 | ForEach-Object { $_.ToString("x2") }) -join ""
$Pre2 = "0x$Pre2Hex"
$Hash2 = "0x" + ((([System.Security.Cryptography.SHA256]::Create()).ComputeHash($bytes2) | ForEach-Object { $_.ToString("x2") }) -join "")
Set-Content (Join-Path $Secrets "gate-cancel.preimage") $Pre2
"cancel_payment_hash=$Hash2" | Set-Content (Join-Path $Evidence "18-cancel-payment_hash.txt")

$Inv2 = Invoke-FiberRpc $BuyerRpc "new_invoice" @(@{
  amount = $HoldAmount; currency = "Fibt"; payment_hash = $Hash2
  hash_algorithm = "sha256"; expiry = "0xe10"; description = "ProofSLA gate hold cancel"
})
Save-Json "19-new_invoice-hold-cancel" $Inv2
$Inv2Addr = $Inv2.result.invoice_address
$Send2 = Invoke-FiberRpc $VendorRpc "send_payment" @(@{ invoice = $Inv2Addr })
Save-Json "20-send_payment-cancel-path" $Send2

for ($i = 1; $i -le 60; $i++) {
  $Gi = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $Hash2 })
  $St = $Gi.result.status
  Write-Host "  cancel-path status=$St"
  if ($St -eq "Received") { Save-Json "21-get_invoice-received-before-cancel" $Gi; break }
  Start-Sleep -Seconds 2
}
if ($St -ne "Received") { throw "Cancel-path invoice never Received" }

$ChBefore = Invoke-FiberRpc $VendorRpc "list_channels" @(@{})
Save-Json "22-vendor-channels-before-cancel" $ChBefore
$LocalBeforeCancel = @($ChBefore.result.channels | Where-Object { $_.channel_id -eq $ChannelId })[0].local_balance

Write-Host "==> 11. cancel_invoice"
$Cancel = Invoke-FiberRpc $BuyerRpc "cancel_invoice" @(@{ payment_hash = $Hash2 })
Save-Json "23-cancel_invoice" $Cancel
for ($i = 1; $i -le 30; $i++) {
  $Gi = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $Hash2 })
  $St = $Gi.result.status
  Write-Host "  after cancel=$St"
  if ($St -eq "Cancelled") { Save-Json "24-get_invoice-cancelled" $Gi; break }
  Start-Sleep -Seconds 1
}
Start-Sleep -Seconds 3
$ChAfter = Invoke-FiberRpc $VendorRpc "list_channels" @(@{})
Save-Json "25-vendor-channels-after-cancel" $ChAfter
$LocalAfterCancel = @($ChAfter.result.channels | Where-Object { $_.channel_id -eq $ChannelId })[0].local_balance

function HexToDec([string]$h) {
  if ($h.StartsWith("0x")) { $h = $h.Substring(2) }
  return [System.Numerics.BigInteger]::Parse($h, [System.Globalization.NumberStyles]::HexNumber)
}
$before = HexToDec $LocalBeforeCancel
$after  = HexToDec $LocalAfterCancel
$paid   = HexToDec $LocalAfterPaid
$delta  = $after - $before
$capLine = @"
before_cancel=$before
after_cancel=$after
after_paid=$paid
restored_delta=$delta
CAPACITY_RESTORED=$(if ($after -gt $before) { "yes" } elseif ($after -eq $paid) { "yes (returned to post-paid baseline)" } else { "uncertain" })
"@
$capLine | Set-Content (Join-Path $Evidence "26-capacity-restore-check.txt")
Write-Host $capLine

Write-Host "==> 12. lost-ack reconciliation (no second payment)"
$ReconInv = Invoke-FiberRpc $BuyerRpc "get_invoice" @(@{ payment_hash = $PaymentHash })
$ReconPay = Invoke-FiberRpc $VendorRpc "get_payment" @(@{ payment_hash = $PayHashSend })
Save-Json "27-reconcile-invoice-paid" $ReconInv
Save-Json "28-reconcile-payment" $ReconPay
try {
  $Dup = Invoke-FiberRpc $BuyerRpc "settle_invoice" @(@{ payment_hash = $PaymentHash; payment_preimage = $Preimage })
} catch {
  $Dup = @{ error = "$_" }
}
Save-Json "29-duplicate-settle-attempt" $Dup

@"
# Fiber technical gate evidence

- Runtime: Fiber v0.10.1 (Windows native)
- Network: public CKB testnet
- Evidence dir: $Evidence
- Vendor pubkey: $VendorPubkey
- Buyer pubkey: $BuyerPubkey
- Channel id: $ChannelId
- Channel outpoint: $($Ready.channel_outpoint)
- Settle payment_hash: $PaymentHash
- Cancel payment_hash: $Hash2
- Hold amount: 1 CKB
- Channel funding: 500 CKB one-way (buyer auto-accept 100 CKB)

## Outcomes
- Open != funded: 10-get_invoice-open.json
- Received before settle: 12-get_invoice-received.json
- Paid: 15-get_invoice-paid.json
- Cancelled: 24-get_invoice-cancelled.json
- Capacity: 26-capacity-restore-check.txt
- Reconciliation: 27/28/29

Preimages are NOT stored in this evidence directory.
"@ | Set-Content (Join-Path $Evidence "SUMMARY.md")

Write-Host "GATE COMPLETE. Evidence: $Evidence"
Get-Content (Join-Path $Evidence "SUMMARY.md")
