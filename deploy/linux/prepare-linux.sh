#!/usr/bin/env bash
# Prepares a Linux PC to serve kwtech on the shop's network (#285): the Linux
# counterpart of windows/prepare-windows.ps1 and mac/prepare-mac.sh. Then
# install.sh does the rest, the same as everywhere.
#
#   sudo bash linux/prepare-linux.sh             do it
#   sudo bash linux/prepare-linux.sh --dry-run   say what it would do, change nothing
#
#   KWTECH_PORTS="18080 18443"   the ports to check are free (default "80 443"): for an
#                                install on other ports (install.sh --http-port/--https-port),
#                                such as the Installer CI, whose runner holds 443 itself
#
# Supported: Ubuntu 22.04 / 24.04 / 26.04 and Debian 12 / 13, 64-bit (amd64 or arm64).
# Docker Engine and its compose plugin come from Docker's own apt repository
# (docs.docker.com/engine/install), not the distribution's older packages.
# Every step checks first, so running it again is safe.
#
# !! Tested on a real shop PC: not yet (#285). The Installer CI runs it on
# Ubuntu, and prepares every supported release in a container. Try it on one before a shop relies on it.
set -euo pipefail

DRY=0
[ "${1:-}" = --dry-run ] && DRY=1
PLANNED=()
# For the CI and for checking another PC's rules: read files from here instead of /.
ROOT=${KWTECH_PREPARE_ROOT:-}

ok() { printf '  [ok] %s\n' "$1"; }
warn() { printf '  [!!] %s\n' "$1"; }
step() { printf '\n%s\n' "$1"; }
stop() { printf '  [xx] %s\n' "$1" >&2; exit 1; }
# change "what" command args...: runs it, or under --dry-run lists it.
change() {
  local what=$1
  shift
  if [ "$DRY" = 1 ]; then PLANNED+=("$what"); return 0; fi
  printf '  [..] %s\n' "$what"
  "$@"
}

# The memory the four containers need with room for the system: as on Windows (8 GB).
MIN_MEMORY_MB=7000
MIN_DISK_MB=20000

echo 'kwtech: preparing this Linux PC to serve the shop'
[ "$DRY" = 1 ] && echo '  (--dry-run: nothing will be changed)'

# --- 1. This PC -------------------------------------------------------------------
step 'This PC'
[ "$(uname -s)" = Linux ] || stop 'This is for Linux. On Windows run install.ps1; on a Mac install-mac.sh.'
if [ "$(id -u)" = 0 ]; then
  ok 'Running as root'
elif [ "$DRY" = 1 ]; then
  warn 'Not root: reading only. The real run needs sudo.'
else
  stop 'Run it with sudo: sudo bash linux/prepare-linux.sh'
fi

# shellcheck disable=SC1091
[ -r "$ROOT/etc/os-release" ] || stop 'No /etc/os-release: this Linux is not one the installer knows.'
# shellcheck disable=SC1090,SC1091
. "$ROOT/etc/os-release"
case "${ID:-}:${VERSION_ID:-}" in
  ubuntu:22.04 | ubuntu:24.04 | ubuntu:26.04 | debian:12 | debian:13) ok "${PRETTY_NAME:-$ID $VERSION_ID}" ;;
  ubuntu:* | debian:*) stop "${PRETTY_NAME:-$ID $VERSION_ID}. Ubuntu 22.04, 24.04 or 26.04, or Debian 12 or 13, is needed: install one of those (the LTS releases)." ;;
  *) stop "${PRETTY_NAME:-${ID:-unknown}}. This script knows Ubuntu 22.04 / 24.04 / 26.04 and Debian 12 / 13. On another Linux, install Docker Engine and its compose plugin yourself (docs.docker.com/engine/install), open ports 80 and 443, then run install.sh." ;;
esac
DOCKER_DISTRO=$ID

case "$(uname -m)" in
  x86_64 | aarch64) ok "64-bit ($(uname -m))" ;;
  *) stop "$(uname -m): a 64-bit PC (x86_64 or arm64) is needed." ;;
esac

memory=$(awk '/^MemTotal:/ { print int($2 / 1024) }' /proc/meminfo)
if [ "$memory" -ge "$MIN_MEMORY_MB" ]; then
  ok "Memory: $((memory / 1024)) GB"
else
  stop "Memory: about $((memory / 1024)) GB. At least 8 GB is needed for the app and the system."
fi
disk=$(df -Pm / | awk 'NR == 2 { print $4 }')
if [ "$disk" -ge "$MIN_DISK_MB" ]; then
  ok "Free disk: $((disk / 1024)) GB"
else
  # A warning, not a stop: the app itself is a few GB, and what fills a disk is
  # the shop's data and backups over months. Worth knowing on day one.
  warn "Free disk: $((disk / 1024)) GB on /. 20 GB or more is recommended, for the shop's data and daily backups."
fi

# Ports 80 and 443 (or KWTECH_PORTS): free, or already the app's (Docker
# publishing Caddy). Digits and spaces only: it goes into an ss filter.
PORTS=${KWTECH_PORTS:-80 443}
case "$PORTS" in *[!0-9\ ]* | '') stop "KWTECH_PORTS must be port numbers separated by spaces ('$PORTS')." ;; esac
busy=''
if command -v ss >/dev/null 2>&1; then
  for port in $PORTS; do
    holders=$(ss -Hltnp "sport = :$port" 2>/dev/null | sed -n 's/.*users:(("\([^"]*\)".*/\1/p' | sort -u | grep -Ev '^(docker-proxy|dockerd)$' || true)
    [ -n "$holders" ] && busy="$busy port $port: $(echo "$holders" | tr '\n' ' ')"
  done
fi
[ -z "$busy" ] || stop "Ports ${PORTS// / and } must be free for the app;$busy. Stop or remove that program (often apache2 or nginx: sudo systemctl disable --now apache2), then run this again."
ok "Ports ${PORTS// / and } are free (or already the app's)"

# --- 2. Docker Engine and Compose -------------------------------------------------
step 'Docker Engine (Docker'"'"'s own repository)'
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  ok "Docker $(docker version --format '{{.Server.Version}}' 2>/dev/null || docker --version) with Compose $(docker compose version --short)"
else
  # Docker's documented steps for Ubuntu and Debian: the same but for the distro in the URL.
  install_docker() {
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -q
    apt-get install -y -q ca-certificates curl
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL "https://download.docker.com/linux/$DOCKER_DISTRO/gpg" -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    local codename
    codename=$(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$DOCKER_DISTRO $codename stable" \
      > /etc/apt/sources.list.d/docker.list
    apt-get update -q
    apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  }
  change "Install Docker Engine and Compose from Docker's apt repository ($DOCKER_DISTRO)" install_docker
fi

# --- 3. Staying up ------------------------------------------------------------------
step 'Staying up'
if [ ! -d /run/systemd/system ]; then
  # Not started by systemd (a container, or an unusual setup): nothing here can
  # make Docker start at boot, and saying so beats failing on systemctl.
  warn 'This system was not started by systemd: make Docker start at boot yourself, and keep the PC from sleeping.'
elif [ "$(systemctl is-enabled docker 2>/dev/null || true)" = enabled ]; then
  ok 'Docker starts when the PC starts (and the app with it)'
else
  change 'Start Docker when the PC starts (systemctl enable --now docker)' systemctl enable --now docker
fi
# A server must not sleep: a sleeping PC stops the app for every device.
if [ -d /run/systemd/system ] && systemctl list-unit-files sleep.target >/dev/null 2>&1; then
  masked=$(systemctl is-enabled sleep.target 2>/dev/null || true)
  if [ "$masked" = masked ]; then
    ok 'Never sleeps (sleep, suspend and hibernate are off)'
  else
    change 'Never sleep (mask sleep, suspend and hibernate)' \
      systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
  fi
fi

# --- 4. The firewall ----------------------------------------------------------------
step 'Firewall'
firewall=none
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
  firewall=ufw
  if ufw status | grep -Eq '^(80,443/tcp|80/tcp).*ALLOW' && ufw status | grep -Eq '^(80,443/tcp|443/tcp).*ALLOW'; then
    ok 'ufw lets 80 and 443 in'
  else
    change 'Open ports 80 and 443 in ufw (the shop'"'"'s phones reach the app through them)' ufw allow 80,443/tcp comment 'kwtech HTTPS'
  fi
elif command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
  firewall=firewalld
  if firewall-cmd --list-services | tr ' ' '\n' | grep -qx https && firewall-cmd --list-services | tr ' ' '\n' | grep -qx http; then
    ok 'firewalld lets 80 and 443 in'
  else
    change 'Open ports 80 and 443 in firewalld' sh -c 'firewall-cmd --permanent --add-service=http --add-service=https && firewall-cmd --reload'
  fi
fi
[ "$firewall" = none ] && ok 'No firewall is on (ufw or firewalld): nothing to open'

echo
if [ "$DRY" = 1 ]; then
  if [ "${#PLANNED[@]}" -eq 0 ]; then echo 'Nothing to change: this PC is ready.'
  else echo 'Would change:'; for item in "${PLANNED[@]}"; do echo "  - $item"; done; fi
else
  docker compose version >/dev/null 2>&1 || stop 'Docker Compose is still missing after the install: see the lines above.'
  echo 'This PC is ready. Next: sudo bash install.sh'
fi
