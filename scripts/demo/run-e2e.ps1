# ProofSLA end-to-end demo on public CKB testnet Fiber nodes.
# Scenarios A-D. Requires: Windows Fiber nodes on 8227/8237, free capacity.
param(
  [ValidateSet("A","B","C","D","all")]
  [string]$Scenario = "all"
)
$ErrorActionPreference = "Stop"
$Root = "E:\proofcla"
$EvidenceRoot = Join-Path $Root ("evidence\testnet\e2e-{0:yyyyMMddTHHmmssZ}" -f (Get-Date).ToUniversalTime())
New-Item -ItemType Directory -Force -Path $EvidenceRoot, (Join-Path $Root "secrets\preimages"), (Join-Path $Root "secrets\probes") | Out-Null
$Api = "http://127.0.0.1:8000"
$Demo = "http://127.0.0.1:8100/health"
$Results = @{}

function Save-Json($Dir, $Name, $Obj) {
  ($Obj | ConvertTo-Json -Depth 30) | Set-Content (Join-Path $Dir "$Name.json") -Encoding utf8
}
function Invoke-Api($Method, $Path, $Body=$null) {
  $params = @{ Uri = "$Api$Path"; Method = $Method; ContentType = "application/json" }
  if ($null -ne $Body) { $params.Body = ($Body | ConvertTo-Json -Depth 20 -Compress) }
  return Invoke-RestMethod @params
}
function Ensure-Services {
  # Start demo endpoint + API if not up
  try { Invoke-RestMethod "$Api/health" | Out-Null } catch {
    Write-Host "Starting API..."
    $env:DATABASE_URL = "sqlite+aiosqlite:///E:/proofcla/apps/api/proofsla.db"
    $env:VERIFIER_PREIMAGE_STORE = "E:/proofcla/secrets/preimages"
    $env:PROOFSLA_NETWORK = "testnet"
    $env:PROOFSLA_MAINNET_ENABLED = "false"
    Start-Process -FilePath "python" -ArgumentList @("-m","uvicorn","apps.api.app.main:app","--host","127.0.0.1","--port","8000") -WorkingDirectory $Root -WindowStyle Hidden
    Start-Sleep 3
  }
  try { Invoke-RestMethod "$Demo" | Out-Null } catch {
    Write-Host "Starting demo endpoint..."
    Start-Process -FilePath "python" -ArgumentList @("-m","uvicorn","services.demo-endpoint.main:app","--host","127.0.0.1","--port","8100") -WorkingDirectory $Root -WindowStyle Hidden
    Start-Sleep 2
  }
  $fiber = Invoke-Api GET "/fiber/status"
  Save-Json $EvidenceRoot "00-fiber-status" $fiber
  Write-Host "Fiber vendor channels=$($fiber.vendor.channels)"
}
function New-ProbeKeys {
  $out = python -c @"
from pathlib import Path
from nacl.signing import SigningKey
import json
base=Path(r'E:\proofcla\secrets\probes')
base.mkdir(parents=True, exist_ok=True)
keys={}
for name in ['probe-a','probe-b']:
    p=base/f'{name}.ed25519'
    if p.exists():
        sk=SigningKey(p.read_bytes())
    else:
        sk=SigningKey.generate(); p.write_bytes(bytes(sk))
    keys[name]=sk.verify_key.encode().hex()
print(json.dumps(keys))
"@
  return $out | ConvertFrom-Json
}
function Submit-Observations($CommitmentId, $Mode, $Keys) {
  python -c @"
import json, uuid, time, httpx
from datetime import datetime, timezone
from pathlib import Path
from nacl.signing import SigningKey

api='$Api'
endpoint='$Demo'
cid='$CommitmentId'
mode='$Mode'
keys=json.loads('''$($Keys | ConvertTo-Json -Compress)''')

def canonical(obs):
    import json as J
    payload={k:obs[k] for k in ['probe_id','commitment_id','endpoint_id','observed_at','response_status','latency_ms','observation_id']}
    return J.dumps(payload, separators=(',',':'), sort_keys=True).encode()

for probe in ['probe-a','probe-b']:
    sk=SigningKey(Path(rf'E:\proofcla\secrets\probes\{probe}.ed25519').read_bytes())
    for i in range(2):
        t0=time.time()
        try:
            r=httpx.get(endpoint, headers={'X-Demo-Mode': mode}, timeout=5.0)
            status=r.status_code
        except Exception:
            status=599
        latency=int((time.time()-t0)*1000)
        observed=datetime.now(timezone.utc).isoformat()
        obs={
            'probe_id':probe,
            'commitment_id':cid,
            'endpoint_id':endpoint,
            'observed_at':observed,
            'response_status':status,
            'latency_ms':latency,
            'observation_id':str(uuid.uuid4()),
        }
        sig=sk.sign(canonical(obs)).signature.hex()
        body={**obs,'observed_at_raw':observed,'signature_hex':sig,'public_key_hex':sk.verify_key.encode().hex()}
        resp=httpx.post(api+'/observations', json=body, timeout=10.0)
        print(probe, i, status, resp.status_code, resp.text)
        time.sleep(0.2)
"@
}
function New-Commitment($Keys, $Dir) {
  $now = Get-Date
  $body = @{
    vendor_id = "vendor-demo"
    buyer_id = "buyer-demo"
    covered_endpoint = $Demo
    covered_service = "proofsla-demo"
    coverage_start = $now.ToUniversalTime().AddMinutes(-5).ToString("o")
    coverage_end = $now.ToUniversalTime().AddHours(2).ToString("o")
    decision_deadline = $now.ToUniversalTime().AddHours(3).ToString("o")
    rebate_amount_shannons = 100000000
    asset = "CKB"
    network = "testnet"
    policy_version = "availability-v1"
    expected_probe_ids = @("probe-a","probe-b")
    expected_probe_pubkeys = @{ "probe-a" = $Keys."probe-a"; "probe-b" = $Keys."probe-b" }
  }
  $c = Invoke-Api POST "/commitments" $body
  Save-Json $Dir "01-created" $c
  return $c
}

Ensure-Services
$Keys = New-ProbeKeys
Save-Json $EvidenceRoot "00-probe-pubkeys" $Keys

function Scenario-A {
  $Dir = Join-Path $EvidenceRoot "A-breach-settle"
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  Write-Host "=== Scenario A: breach -> Paid ==="
  $c = New-Commitment $Keys $Dir
  $funded = Invoke-Api POST "/commitments/$($c.id)/fund"
  Save-Json $Dir "02-funded" $funded
  if ($funded.fiber_status -ne "RECEIVED" -or $funded.commercial_status -notin @("FUNDED","ACTIVE")) {
    throw "A fund failed: fiber=$($funded.fiber_status) commercial=$($funded.commercial_status)"
  }
  $active = Invoke-Api POST "/commitments/$($c.id)/activate"
  Save-Json $Dir "03-activated" $active
  Submit-Observations $c.id "outage" $Keys | Tee-Object (Join-Path $Dir "04-observations.txt")
  $verdict = Invoke-Api POST "/commitments/$($c.id)/evaluate"
  Save-Json $Dir "05-verdict" $verdict
  $settle = Invoke-Api POST "/commitments/$($c.id)/settle"
  Save-Json $Dir "06-settle" $settle
  $final = Invoke-Api GET "/commitments/$($c.id)"
  Save-Json $Dir "07-final" $final
  $ok = ($final.fiber_status -eq "PAID" -and $final.commercial_status -eq "SETTLED" -and $verdict.verdict -eq "BREACHED")
  $Results["A"] = if ($ok) { "PASS" } else { "FAIL" }
  Write-Host "Scenario A: $($Results['A'])"
}
function Scenario-B {
  $Dir = Join-Path $EvidenceRoot "B-healthy-cancel"
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  Write-Host "=== Scenario B: healthy -> cancel + capacity ==="
  $before = Invoke-Api GET "/fiber/status"
  Save-Json $Dir "00-before-capacity" $before
  $c = New-Commitment $Keys $Dir
  $funded = Invoke-Api POST "/commitments/$($c.id)/fund"
  Save-Json $Dir "02-funded" $funded
  $active = Invoke-Api POST "/commitments/$($c.id)/activate"
  Save-Json $Dir "03-activated" $active
  Submit-Observations $c.id "healthy" $Keys | Tee-Object (Join-Path $Dir "04-observations.txt")
  $verdict = Invoke-Api POST "/commitments/$($c.id)/evaluate"
  Save-Json $Dir "05-verdict" $verdict
  $cancel = Invoke-Api POST "/commitments/$($c.id)/cancel"
  Save-Json $Dir "06-cancel" $cancel
  $final = Invoke-Api GET "/commitments/$($c.id)"
  Save-Json $Dir "07-final" $final
  $after = Invoke-Api GET "/fiber/status"
  Save-Json $Dir "08-after-capacity" $after
  $ok = ($final.fiber_status -eq "CANCELLED" -and $verdict.verdict -eq "HEALTHY" -and $cancel.capacity_restored -eq $true)
  $Results["B"] = if ($ok) { "PASS" } else { "FAIL" }
  Write-Host "Scenario B: $($Results['B'])"
}
function Scenario-C {
  $Dir = Join-Path $EvidenceRoot "C-conflict-no-pay"
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  Write-Host "=== Scenario C: conflicting evidence -> no settle ==="
  $c = New-Commitment $Keys $Dir
  $funded = Invoke-Api POST "/commitments/$($c.id)/fund"
  Save-Json $Dir "02-funded" $funded
  Invoke-Api POST "/commitments/$($c.id)/activate" | Out-Null
  # Probe A outage, Probe B healthy — disagreement
  python -c @"
import json, uuid, time, httpx
from datetime import datetime, timezone
from pathlib import Path
from nacl.signing import SigningKey
api='$Api'; endpoint='$Demo'; cid='$($c.id)'

def run(probe, mode):
    sk=SigningKey(Path(rf'E:\proofcla\secrets\probes\{probe}.ed25519').read_bytes())
    for i in range(2):
        try:
            r=httpx.get(endpoint, headers={'X-Demo-Mode': mode}, timeout=5.0); status=r.status_code
        except Exception:
            status=599
        observed=datetime.now(timezone.utc).isoformat()
        obs={'probe_id':probe,'commitment_id':cid,'endpoint_id':endpoint,'observed_at':observed,'response_status':status,'latency_ms':1,'observation_id':str(uuid.uuid4())}
        import json as J
        msg=J.dumps({k:obs[k] for k in ['probe_id','commitment_id','endpoint_id','observed_at','response_status','latency_ms','observation_id']}, separators=(',',':'), sort_keys=True).encode()
        body={**obs,'observed_at_raw':observed,'signature_hex':sk.sign(msg).signature.hex(),'public_key_hex':sk.verify_key.encode().hex()}
        print(httpx.post(api+'/observations', json=body, timeout=10.0).text)
run('probe-a','outage'); run('probe-b','healthy')
"@
  $verdict = Invoke-Api POST "/commitments/$($c.id)/evaluate"
  Save-Json $Dir "05-verdict" $verdict
  $settleFailed = $false
  try {
    Invoke-Api POST "/commitments/$($c.id)/settle"
  } catch {
    $settleFailed = $true
    $_ | Out-File (Join-Path $Dir "06-settle-rejected.txt")
  }
  $final = Invoke-Api GET "/commitments/$($c.id)"
  Save-Json $Dir "07-final" $final
  $ok = ($verdict.verdict -eq "UNKNOWN" -and $settleFailed -and $final.fiber_status -eq "RECEIVED" -and $final.commercial_status -ne "SETTLED")
  $Results["C"] = if ($ok) { "PASS" } else { "FAIL" }
  Write-Host "Scenario C: $($Results['C'])"
}
function Scenario-D {
  $Dir = Join-Path $EvidenceRoot "D-replay-reconcile"
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  Write-Host "=== Scenario D: replay / lost-ack reconcile, no duplicate ==="
  $c = New-Commitment $Keys $Dir
  $funded = Invoke-Api POST "/commitments/$($c.id)/fund"
  Save-Json $Dir "02-funded" $funded
  Invoke-Api POST "/commitments/$($c.id)/activate" | Out-Null
  Submit-Observations $c.id "outage" $Keys | Out-Null
  $verdict = Invoke-Api POST "/commitments/$($c.id)/evaluate"
  Save-Json $Dir "05-verdict" $verdict
  $settle1 = Invoke-Api POST "/commitments/$($c.id)/settle"
  Save-Json $Dir "06-settle-first" $settle1
  # Lost-ack simulation: call settle again + reconcile; must not create second payment
  $settle2 = Invoke-Api POST "/commitments/$($c.id)/settle"
  Save-Json $Dir "07-settle-replay" $settle2
  $recon = Invoke-Api POST "/commitments/$($c.id)/reconcile"
  Save-Json $Dir "08-reconcile" $recon
  $final = Invoke-Api GET "/commitments/$($c.id)"
  Save-Json $Dir "09-final" $final
  $ok = (
    $final.fiber_status -eq "PAID" -and
    $settle2.second_payment_created -eq $false -and
    $recon.second_payment_created -eq $false -and
    $settle2.status -in @("already_paid","reconciled_paid","reconcile_concurrent","paid")
  )
  $Results["D"] = if ($ok) { "PASS" } else { "FAIL" }
  Write-Host "Scenario D: $($Results['D'])"
}

if ($Scenario -eq "all" -or $Scenario -eq "A") { Scenario-A }
if ($Scenario -eq "all" -or $Scenario -eq "B") { Scenario-B }
if ($Scenario -eq "all" -or $Scenario -eq "C") { Scenario-C }
if ($Scenario -eq "all" -or $Scenario -eq "D") { Scenario-D }

$summary = @{ results = $Results; evidence = $EvidenceRoot; network = "public-ckb-testnet"; runtime = "fiber-v0.10.1" }
Save-Json $EvidenceRoot "SUMMARY" $summary
Write-Host ($summary | ConvertTo-Json)
Write-Host "E2E evidence: $EvidenceRoot"
