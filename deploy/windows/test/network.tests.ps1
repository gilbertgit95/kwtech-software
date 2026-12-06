<#
  Tests for lib\network.ps1 (#285): powershell -ExecutionPolicy Bypass -File .\test\network.tests.ps1
  Exits 1 if any check fails, naming each.
#>
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\lib\network.ps1')
$failures = 0

function Check([string]$name, $actual, $expected) {
  if (("$actual") -ceq ("$expected")) {
    Write-Host "  [ok] $name"
  } else {
    Write-Host "  [xx] $name" -ForegroundColor Red
    Write-Host "       expected: $expected"
    Write-Host "       actual:   $actual"
    $script:failures += 1
  }
}

Write-Host 'The mode'
Check 'Windows 11 24H2 is mirrored' (Get-KwtechNetworkMode 26100 1).Mode 'mirrored'
Check 'Windows 11 22H2 is mirrored' (Get-KwtechNetworkMode 22621 1).Mode 'mirrored'
Check 'Windows 11 21H2 is forwarded' (Get-KwtechNetworkMode 22000 1).Mode 'forwarded'
Check 'Windows 10 22H2 is forwarded' (Get-KwtechNetworkMode 19045 1).Mode 'forwarded'
Check 'Windows 10 22H2 is flagged as Windows 10' (Get-KwtechNetworkMode 19045 1).Windows10 'True'
Check 'Windows 11 21H2 is not flagged as Windows 10' (Get-KwtechNetworkMode 22000 1).Windows10 'False'
Check 'Windows 10 21H2 is refused' (Get-KwtechNetworkMode 19044 1).Mode ''
Check 'the refusal says what is needed' ((Get-KwtechNetworkMode 19044 1).Reason -like '*Windows 10 version 22H2, or Windows 11*') 'True'
Check 'Server 2022 is forwarded' (Get-KwtechNetworkMode 20348 3).Mode 'forwarded'
Check 'Server 2025 is forwarded until mirrored is proven' (Get-KwtechNetworkMode 26100 2).Mode 'forwarded'
Check 'Server 2019 is refused' (Get-KwtechNetworkMode 17763 3).Mode ''
Check 'forwarded can be asked for on Windows 11' (Get-KwtechNetworkMode 26100 1 'forwarded').Mode 'forwarded'
Check 'mirrored cannot be asked for on Windows 10' (Get-KwtechNetworkMode 19045 1 'mirrored').Mode ''
Check 'mirrored can be asked for on Server 2025 (to try it)' (Get-KwtechNetworkMode 26100 2 'mirrored').Mode 'mirrored'

Write-Host 'Reading netsh'
$shown = @(
  '',
  'Listen on ipv4:             Connect to ipv4:',
  '',
  'Address         Port        Address         Port',
  '--------------- ----------  --------------- ----------',
  '0.0.0.0         443         172.24.80.2     443',
  '0.0.0.0         80          172.24.80.2     80',
  '0.0.0.0         3389        10.0.0.9        3389'
)
$current = @(ConvertFrom-PortProxyShow $shown)
Check 'reads the three forwards, skipping headers' $current.Count 3
Check 'reads a forward''s target' $current[0].ConnectAddress '172.24.80.2'
Check 'an empty list reads as none' @(ConvertFrom-PortProxyShow @('')).Count 0

Write-Host 'The plan'
Check 'up to date: nothing to do' (Get-PortProxyPlan $current '172.24.80.2' @(80, 443)).Count 0
$moved = Get-PortProxyPlan $current '172.24.90.7' @(80, 443)
Check 'WSL moved: delete and add for each port' $moved.Count 4
Check 'the add points at the new address' ($moved[1] -join ' ') 'interface portproxy add v4tov4 listenport=80 listenaddress=0.0.0.0 connectport=80 connectaddress=172.24.90.7'
Check 'someone else''s forward (3389) is left alone' (@($moved | Where-Object { ($_ -join ' ') -like '*3389*' }).Count) 0
Check 'none yet: one add per port' (Get-PortProxyPlan @() '172.24.80.2' @(80, 443)).Count 2
$extra = @($current) + [pscustomobject]@{ ListenAddress = '192.168.1.5'; ListenPort = 443; ConnectAddress = '172.24.80.2'; ConnectPort = 443 }
Check 'a second forward on our port is cleared, then ours added again' (Get-PortProxyPlan $extra '172.24.80.2' @(443)).Count 3

Write-Host 'WSL''s address'
Check 'the first address' (Select-WslAddress "172.24.80.2 172.17.0.1 `n") '172.24.80.2'
Check 'Docker''s bridge is skipped' (Select-WslAddress '172.17.0.1 172.18.0.1 172.24.80.2') '172.24.80.2'
Check 'nothing yet reads as $null' ($null -eq (Select-WslAddress '  ')) 'True'
Check 'IPv6 is skipped' (Select-WslAddress 'fe80::1 172.24.80.2') '172.24.80.2'

if ($failures -gt 0) { Write-Host "$failures failed" -ForegroundColor Red; exit 1 }
Write-Host 'All passed' -ForegroundColor Green
