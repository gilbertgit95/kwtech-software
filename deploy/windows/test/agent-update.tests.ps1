<#
  Tests for lib\agent-update.ps1: powershell -ExecutionPolicy Bypass -File .\test\agent-update.tests.ps1
  Exits 1 if any check fails, naming each.
#>
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\lib\agent-update.ps1')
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

Write-Host 'Versions'
Check 'a release version' (Test-KwtechVersion '0.16.0') 'True'
Check 'a prefixed tag is not' (Test-KwtechVersion 'v0.16.0') 'False'
Check 'nothing is not' (Test-KwtechVersion '') 'False'
Check 'a path is not' (Test-KwtechVersion '0.16.0/../x') 'False'

Write-Host 'The plan'
Check 'same as the server: nothing' (Get-AgentUpdatePlan '0.16.0' '0.16.0').Action 'none'
Check 'server newer: update' (Get-AgentUpdatePlan '0.17.0' '0.16.0').Action 'update'
Check 'server older (rolled back): update, to follow it' (Get-AgentUpdatePlan '0.16.0' '0.17.0').Action 'update'
Check 'the rollback is named' ((Get-AgentUpdatePlan '0.16.0' '0.17.0').Reason -like '*went back*') 'True'
Check 'compared as versions, not text' ((Get-AgentUpdatePlan '0.10.0' '0.9.0').Reason -like '*went back*') 'False'
Check 'no VERSION file (an agent before 0.16.0): update' (Get-AgentUpdatePlan '0.16.0' '').Action 'update'
Check 'a server that says no version: skip' (Get-AgentUpdatePlan '' '0.15.0').Action 'skip'
Check 'a server that says nonsense: skip' (Get-AgentUpdatePlan 'latest' '0.15.0').Action 'skip'

Write-Host 'The checksum'
$sums = "aaa111  kwtech-install-0.16.0.zip`nBBB222  kwtech-print-agent-0.16.0.zip`nccc333  kwtech-print-agent.zip`n"
Check 'the matching line, any case' (Test-AgentChecksum $sums 'kwtech-print-agent-0.16.0.zip' 'bbb222') 'True'
Check 'a different hash' (Test-AgentChecksum $sums 'kwtech-print-agent-0.16.0.zip' 'aaa111') 'False'
Check 'an unlisted file' (Test-AgentChecksum $sums 'kwtech-print-agent-0.17.0.zip' 'bbb222') 'False'
Check 'not fooled by a longer name' (Test-AgentChecksum "bbb222  x-kwtech-print-agent.zip" 'kwtech-print-agent.zip' 'bbb222') 'False'
Check 'Windows line endings' (Test-AgentChecksum "bbb222  kwtech-print-agent-0.16.0.zip`r`n" 'kwtech-print-agent-0.16.0.zip' 'bbb222') 'True'

Write-Host 'The agent settings'
$envText = "API_URL=`"https://192.168.1.68/api/v1`"`r`nWS_URL=`"wss://192.168.1.68/api/v1/graphql`""
Check 'API_URL' (Get-EnvValue $envText 'API_URL') 'https://192.168.1.68/api/v1'
Check 'unquoted' (Get-EnvValue 'API_URL=https://localhost/api/v1' 'API_URL') 'https://localhost/api/v1'
Check 'missing' (Get-EnvValue $envText 'NOPE') ''

if ($failures -gt 0) {
  Write-Host "$failures check(s) failed." -ForegroundColor Red
  exit 1
}
Write-Host 'All checks passed.' -ForegroundColor Green
