<#
  How phones reach the app inside WSL (#285): the decisions, kept free of
  side effects so test\network.tests.ps1 can check them on any PC.

  Two modes:
  - mirrored: WSL shares the PC's network (Windows 11 22H2 or newer). Phones
    reach the app directly; nothing to keep up to date.
  - forwarded: WSL keeps its own private network (NAT), and Windows forwards
    ports 80 and 443 to WSL's address (netsh interface portproxy). For Windows
    10 22H2, Windows 11 21H2 and Windows Server, where mirrored networking is
    missing or not yet proven. WSL's address changes at every start, so a task
    rewrites the forward (Repair-KwtechForward in forward-ports.ps1).
#>

# Windows 11 22H2: mirrored networking and the Hyper-V firewall.
$script:MirroredMinimumBuild = 22621
# Windows 10 22H2, the last Windows 10 (WSL 2 from the Store runs there).
$script:Windows10MinimumBuild = 19045
# Windows Server 2022 (WSL 2 arrived there).
$script:ServerMinimumBuild = 20348

<#
  The mode for this PC, or a refusal. ProductType comes from
  Win32_OperatingSystem: 1 is a workstation (Windows 10/11), 2 and 3 a server.
  Requested: 'auto' (default), 'mirrored' or 'forwarded'.
  Returns @{ Mode = 'mirrored'|'forwarded'|$null; Reason = '...'; Windows10 = $bool }.
#>
function Get-KwtechNetworkMode([int]$Build, [int]$ProductType, [string]$Requested = 'auto') {
  $isServer = $ProductType -ne 1
  $windows10 = (-not $isServer) -and $Build -lt 22000
  $minimum = if ($isServer) { $script:ServerMinimumBuild } else { $script:Windows10MinimumBuild }
  if ($Build -lt $minimum) {
    $need = if ($isServer) { 'Windows Server 2022 or newer' } else { 'Windows 10 version 22H2, or Windows 11' }
    return @{ Mode = $null; Windows10 = $windows10; Reason = "$need is needed (this is build $Build): update Windows (Settings, Windows Update)." }
  }
  $mirroredPossible = (-not $isServer) -and $Build -ge $script:MirroredMinimumBuild
  switch ($Requested) {
    'forwarded' { return @{ Mode = 'forwarded'; Windows10 = $windows10; Reason = 'asked for (-Network forwarded)' } }
    'mirrored' {
      if ($mirroredPossible) { return @{ Mode = 'mirrored'; Windows10 = $windows10; Reason = 'asked for (-Network mirrored)' } }
      if ($isServer) {
        # Server 2025 may have it; not proven yet (#285), so it is the operator's call.
        return @{ Mode = 'mirrored'; Windows10 = $false; Reason = 'asked for (-Network mirrored) on Windows Server: not proven yet, check phones reach it' }
      }
      return @{ Mode = $null; Windows10 = $windows10; Reason = "Mirrored networking needs Windows 11 version 22H2 or newer (this is build $Build). Leave -Network out to use forwarding." }
    }
  }
  if ($mirroredPossible) { return @{ Mode = 'mirrored'; Windows10 = $false; Reason = 'Windows 11 22H2 or newer' } }
  $why = if ($isServer) { 'Windows Server' } elseif ($windows10) { 'Windows 10' } else { 'Windows 11 before 22H2' }
  return @{ Mode = 'forwarded'; Windows10 = $windows10; Reason = $why }
}

<#
  The forwards as netsh lists them: `netsh interface portproxy show v4tov4`.
  Returns objects { ListenAddress, ListenPort, ConnectAddress, ConnectPort }.
  Any line that is not four columns ending in two numbers (headers, dashes,
  a localized title) is skipped, so a translated Windows still parses.
#>
function ConvertFrom-PortProxyShow([string[]]$Lines) {
  foreach ($line in $Lines) {
    $parts = @(($line.Trim()) -split '\s+')
    if ($parts.Count -ne 4) { continue }
    if ($parts[1] -notmatch '^\d+$' -or $parts[3] -notmatch '^\d+$') { continue }
    [pscustomobject]@{ ListenAddress = $parts[0]; ListenPort = [int]$parts[1]; ConnectAddress = $parts[2]; ConnectPort = [int]$parts[3] }
  }
}

<#
  What to change so each port forwards from every address of this PC to WSL:
  a list of argument arrays for netsh. Nothing when it already does, so the
  5-minute task touches nothing on a quiet day. Only OUR ports are looked at:
  someone else's forward on another port is left alone.
#>
function Get-PortProxyPlan($Current, [string]$WslAddress, [int[]]$Ports) {
  $plan = New-Object System.Collections.Generic.List[object]
  foreach ($port in $Ports) {
    $mine = @($Current | Where-Object { $_.ListenPort -eq $port })
    $right = @($mine | Where-Object { $_.ListenAddress -eq '0.0.0.0' -and $_.ConnectAddress -eq $WslAddress -and $_.ConnectPort -eq $port })
    if ($right.Count -eq 1 -and $mine.Count -eq 1) { continue }
    foreach ($stale in $mine) {
      $plan.Add(@('interface', 'portproxy', 'delete', 'v4tov4', "listenport=$port", "listenaddress=$($stale.ListenAddress)"))
    }
    $plan.Add(@('interface', 'portproxy', 'add', 'v4tov4', "listenport=$port", 'listenaddress=0.0.0.0', "connectport=$port", "connectaddress=$WslAddress"))
  }
  return , $plan.ToArray()
}

<#
  WSL's own address from `hostname -I` inside the distro: the first IPv4 one,
  not Docker's bridges (172.17-19) and not loopback. $null when none, which
  callers treat as "WSL is not up yet": change nothing.
#>
function Select-WslAddress([string]$HostnameOutput) {
  foreach ($candidate in @(($HostnameOutput.Trim()) -split '\s+')) {
    if ($candidate -notmatch '^\d{1,3}(\.\d{1,3}){3}$') { continue }
    if ($candidate -match '^(127\.|172\.1[7-9]\.)') { continue }
    return $candidate
  }
  return $null
}

<#
  This PC's address on the shop's network: the IPv4 address of the connection
  with a default gateway (the router), wired first. $null when none. Not
  tested (it reads the PC); the choice of address is install.sh's to confirm.
#>
function Get-KwtechShopAddress {
  $configs = @(Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4DefaultGateway -and $_.IPv4Address })
  $wired = @($configs | Where-Object { $_.NetAdapter.PhysicalMediaType -eq '802.3' })
  $chosen = if ($wired.Count -gt 0) { $wired[0] } elseif ($configs.Count -gt 0) { $configs[0] } else { $null }
  if (-not $chosen) { return $null }
  return @($chosen.IPv4Address)[0].IPAddress
}
