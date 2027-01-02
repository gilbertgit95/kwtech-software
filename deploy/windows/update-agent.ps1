<#
.SYNOPSIS
  Keeps this PC's kwtech print agent on the SAME release as its server: run
  by the task 'kwtech print agent update' every night at 2 AM and at sign-in,
  or by hand.

.DESCRIPTION
  install-print-agent.ps1 puts this script in the agent's folder
  (C:\kwtech-print-agent) and registers the task; every agent zip from
  0.16.0 carries it too, so each update also brings the newest copy of it.

  1. Asks the server its version (https://<server>/api/v1/health, through
     Node, which trusts the shop's certificate the way the agent does).
  2. Compares it with the VERSION file beside the agent.
  3. Different: downloads that release's print agent zip from GitHub,
     checks it against the release's SHA256SUMS.txt, unpacks it beside,
     then stops the agent, puts the new files in, and starts it again. The
     pairing (in %APPDATA%) and .env.local are never touched.

  Never "the newest": an agent newer than its server gets no jobs. Anything
  wrong (no internet, the server off, a checksum that does not match) leaves
  the agent as it is and running. Every run writes one or two lines to
  update.log beside it.

.PARAMETER WhatIf
  Says what it would do, and changes nothing.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File C:\kwtech-print-agent\update-agent.ps1
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param()

$ErrorActionPreference = 'Stop'
$DryRun = [bool]$WhatIfPreference
$WhatIfPreference = $false
$Folder = $PSScriptRoot
$Repo = 'gilbertgit95/kwtech-software'
$AgentTask = 'kwtech print agent'
. (Join-Path $Folder 'lib\agent-update.ps1')

$log = Join-Path $Folder 'update.log'
function Write-Log([string]$text) {
  $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $text"
  Write-Host $line
  if ($DryRun) { return }
  # One old file kept, so the log never grows without end.
  if ((Test-Path $log) -and (Get-Item $log).Length -gt 512KB) { Move-Item $log "$log.old" -Force }
  Add-Content -Path $log -Value $line -Encoding UTF8
}

try {
  # --- 1. The server's version -------------------------------------------------
  $envFile = Join-Path $Folder '.env.local'
  if (-not (Test-Path $envFile)) { Write-Log 'skipped: no .env.local (run install-print-agent.ps1 first)'; exit 0 }
  $apiUrl = Get-EnvValue (Get-Content $envFile -Raw) 'API_URL'
  if (-not $apiUrl) { Write-Log 'skipped: .env.local has no API_URL'; exit 0 }
  <#
    Through Node, not Invoke-WebRequest: the shop's certificate authority is
    trusted by Node through NODE_EXTRA_CA_CERTS (as start-agent.ps1 does),
    not by Windows on a PC other than the server.
  #>
  $env:NODE_EXTRA_CA_CERTS = Join-Path $Folder 'kwtech-local-ca.crt'
  $env:KWTECH_HEALTH_URL = "$($apiUrl.TrimEnd('/'))/health"
  $previous = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  $serverVersion = (& node.exe -e "fetch(process.env.KWTECH_HEALTH_URL, { signal: AbortSignal.timeout(15000) }).then(r => r.json()).then(j => console.log(j.version ?? ''), e => { console.error(e.message); process.exit(1) })" 2>$null) -join ''
  $reached = $LASTEXITCODE -eq 0
  $ErrorActionPreference = $previous
  if (-not $reached) { Write-Log "skipped: the server did not answer at $env:KWTECH_HEALTH_URL (off, or another network?)"; exit 0 }
  $serverVersion = $serverVersion.Trim()

  # --- 2. What to do -------------------------------------------------------------
  $versionFile = Join-Path $Folder 'VERSION'
  $installed = if (Test-Path $versionFile) { (Get-Content $versionFile -Raw).Trim() } else { '' }
  $plan = Get-AgentUpdatePlan $serverVersion $installed
  if ($plan.Action -ne 'update') { Write-Log "$($plan.Action): $($plan.Reason)"; exit 0 }
  Write-Log "updating: $($plan.Reason)"
  if ($DryRun) { Write-Log '-WhatIf: stopping before the download'; exit 0 }

  # --- 3. The release's zip, checked, unpacked beside ----------------------------------
  $work = Join-Path $env:TEMP "kwtech-agent-update-$serverVersion"
  if (Test-Path $work) { Remove-Item $work -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $work | Out-Null
  $name = "kwtech-print-agent-$serverVersion.zip"
  $base = "https://github.com/$Repo/releases/download/v$serverVersion"
  $zip = Join-Path $work $name
  # Windows PowerShell 5.1 may offer only old TLS versions; GitHub needs 1.2.
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing -Uri "$base/$name" -OutFile $zip
  $sums = (Invoke-WebRequest -UseBasicParsing -Uri "$base/SHA256SUMS.txt").Content
  if ($sums -is [byte[]]) { $sums = [Text.Encoding]::UTF8.GetString($sums) }
  $hash = (Get-FileHash -Algorithm SHA256 -Path $zip).Hash
  if (-not (Test-AgentChecksum $sums $name $hash)) { Write-Log "not updated: $name does not match the release's checksum"; exit 1 }
  $staged = Join-Path $work 'agent'
  Expand-Archive -Path $zip -DestinationPath $staged -Force
  if (-not (Test-Path (Join-Path $staged 'print-agent.mjs'))) { Write-Log "not updated: $name has no print-agent.mjs"; exit 1 }
  # A zip from before 0.16.0 has no VERSION file; the version it is, is known here.
  Set-Content -Path (Join-Path $staged 'VERSION') -Value $serverVersion -Encoding ASCII

  # --- 4. Swap and start -----------------------------------------------------------------
  Stop-ScheduledTask -TaskName $AgentTask -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -like '*print-agent.mjs*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 2
  try {
    # The release's files only: .env.local, start-agent.ps1 and the certificate are not in the zip.
    Copy-Item -Path (Join-Path $staged '*') -Destination $Folder -Recurse -Force
  } finally {
    # Started again whatever happened: a half-copied agent is still better tried than left stopped.
    Start-ScheduledTask -TaskName $AgentTask -ErrorAction SilentlyContinue
  }
  Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
  Write-Log "updated to $serverVersion; the agent is started again"
  exit 0
} catch {
  Write-Log "failed: $($_.Exception.Message) (the agent is left as it was)"
  Start-ScheduledTask -TaskName $AgentTask -ErrorAction SilentlyContinue
  exit 1
}
