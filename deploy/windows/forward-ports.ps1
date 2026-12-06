<#
.SYNOPSIS
  Points Windows' forwards for ports 80 and 443 at WSL's current address (#285).

.DESCRIPTION
  For a server in forwarded mode only (Windows 10, Windows 11 before 22H2,
  Windows Server). WSL gets a new private address every time it starts, and
  phones reach the app through Windows forwarding 80 and 443 to it, so the
  forward goes stale after every restart of the PC or of WSL.

  prepare-windows.ps1 copies this file to C:\ProgramData\kwtech\ (so the
  bundle folder may be deleted) and runs it from the task
  'kwtech forward ports': at startup, at sign-in and every 5 minutes. When the
  forward is already right it changes nothing. When WSL is not up yet it
  changes nothing either, and the next run fixes it.

  By hand, as Administrator, to fix it now:
    powershell -ExecutionPolicy Bypass -File C:\ProgramData\kwtech\forward-ports.ps1
#>
param(
  [string]$Distro = 'Ubuntu',
  [int[]]$Ports = @(80, 443)
)

$ErrorActionPreference = 'Stop'
$env:WSL_UTF8 = '1'
. (Join-Path $PSScriptRoot 'lib\network.ps1')

# Started by a task, nobody reads the window: a short log, kept small.
$log = Join-Path $PSScriptRoot 'forward-ports.log'
function Write-Log([string]$text) {
  $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $text"
  Write-Host $line
  if ((Test-Path $log) -and (Get-Item $log).Length -gt 100KB) { Remove-Item $log -Force }
  Add-Content -Path $log -Value $line -Encoding ASCII
}

<#
  wsl.exe judged by its exit code, never its stderr (lib\wsl.ps1 explains):
  "hostname -I" as root, through --exec so no shell expands anything.
#>
$previous = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$output = (& wsl.exe -d $Distro -u root --exec hostname -I 2>$null) -join ' '
$code = $LASTEXITCODE
$ErrorActionPreference = $previous
$address = if ($code -eq 0) { Select-WslAddress $output } else { $null }
if (-not $address) {
  # WSL not started yet (the startup task starts it) or stopping: leave the forward as it is.
  Write-Log "WSL ($Distro) has no address yet; nothing changed."
  exit 0
}

# Portproxy needs the IP Helper service; prepare-windows.ps1 sets it to start automatically.
$helper = Get-Service -Name iphlpsvc -ErrorAction SilentlyContinue
if ($helper -and $helper.Status -ne 'Running') {
  Start-Service -Name iphlpsvc
  Write-Log 'Started the IP Helper service (it carries the forwards).'
}

$current = @(ConvertFrom-PortProxyShow (& netsh.exe interface portproxy show v4tov4))
$plan = Get-PortProxyPlan $current $address $Ports
if ($plan.Count -eq 0) { exit 0 }
foreach ($arguments in $plan) {
  & netsh.exe @arguments | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Write-Log "netsh $($arguments -join ' ') failed (exit $LASTEXITCODE). Run this as Administrator."
    exit 1
  }
}
Write-Log "Ports $($Ports -join ', ') now forward to WSL at $address."
