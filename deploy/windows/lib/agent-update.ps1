<#
  The print agent's automatic update (update-agent.ps1): its decisions, with
  no side effects, so test\agent-update.tests.ps1 can check each one.
#>

<# A release version as the project writes it: 0.16.0. Nothing else is downloaded. #>
function Test-KwtechVersion([string]$version) {
  return [bool]($version -match '^\d+\.\d+\.\d+$')
}

<#
  What to do, given the server's version (its /api/v1/health) and the
  installed agent's (the VERSION file beside it; empty for an agent from
  before 0.16.0, which had none).

  The agent follows the server EXACTLY, never "the newest": an agent newer
  than its server gets no jobs (PLAN §12.144), so after the server goes back
  to an older release (kwtech update's rollback), the agent goes back too.

  Returns @{ Action = 'none' | 'update' | 'skip'; Reason = '...' }.
#>
function Get-AgentUpdatePlan([string]$serverVersion, [string]$installedVersion) {
  if (-not (Test-KwtechVersion $serverVersion)) {
    return @{ Action = 'skip'; Reason = "the server did not say its version ('$serverVersion'); servers before 0.16.0 do not, update it first (kwtech update)" }
  }
  if ($installedVersion -eq $serverVersion) {
    return @{ Action = 'none'; Reason = "up to date ($serverVersion, as the server)" }
  }
  if (-not (Test-KwtechVersion $installedVersion)) {
    return @{ Action = 'update'; Reason = "unknown installed version -> $serverVersion (the server's)" }
  }
  $older = ([version]$serverVersion) -lt ([version]$installedVersion)
  $note = if ($older) { ' (the server went back to an older release: the agent follows it)' } else { '' }
  return @{ Action = 'update'; Reason = "$installedVersion -> $serverVersion$note" }
}

<#
  True when $hash (hex, any case) is the release's for $name in the text of
  its SHA256SUMS.txt ("<hash>  <name>" per line). A missing line is false:
  nothing unlisted is installed.
#>
function Test-AgentChecksum([string]$sumsText, [string]$name, [string]$hash) {
  $line = ($sumsText -split "`r?`n") | Where-Object { $_ -match " \*?$([regex]::Escape($name))$" } | Select-Object -First 1
  if (-not $line) { return $false }
  return ($line.Split(' ')[0].ToLower() -eq $hash.ToLower())
}

<# The value of KEY in the agent's .env.local text (KEY="value" or KEY=value), or ''. #>
function Get-EnvValue([string]$envText, [string]$key) {
  foreach ($line in ($envText -split "`r?`n")) {
    if ($line -match "^$([regex]::Escape($key))=`"?([^`"]*)`"?$") { return $Matches[1] }
  }
  return ''
}
