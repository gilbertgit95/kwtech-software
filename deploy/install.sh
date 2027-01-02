#!/usr/bin/env bash
# Installs kwtech on this computer with Docker Compose (#133 P3), or brings an
# existing install up to date with this bundle's files. On Windows, run
# install.ps1 instead: it prepares Windows, then runs this inside WSL.
#
#   sudo ./install.sh                         a new install, asking a few questions
#   sudo ./install.sh --from-images FILE.tar  offline: the images from a USB stick
#
# Options (mostly for scripts and tests):
#   --dir DIR             where the install lives (default /opt/kwtech; on a Mac ~/kwtech)
#   --address IP          this computer's address on the shop's network (default: detected, asked)
#   --version V           the release to run (default: the one this bundle came with)
#   --images PREFIX       where images come from (default: the project's public registry)
#   --http-port N --https-port N   ports to publish (default 80 and 443)
#   --no-pull             use images already on this computer
#   --network MODE        direct (phones reach this computer's Docker) or forwarded
#                         (a Windows server forwarding ports to WSL, #285: every phone
#                         arrives from one address, so sign-in limits count per account)
#   --suggest-address IP  the address to offer instead of detecting one (install.ps1:
#                         in forwarded mode WSL only sees its own private address)
#   --restore FILE        a new PC for an existing shop: its data from a .dump (the
#                         Backups page's) INSTEAD of first setup (kwtech restore)
#   --certificate PATH    the old install's certificate authority, so its phones keep
#                         trusting: a .caddy folder, a .zip or .tgz (kwtech restore-certificate)
#   Without either, a new install asks for both (Enter skips), then runs first setup
#   if no backup was given.
#
# Safe to run again: a setting already in .env is kept (never a new secret),
# first setup runs only on an install without an organization, a --restore is
# never loaded over a shop's data, and the shop's certificate authority stays
# in its volume.
set -euo pipefail

BUNDLE=$(cd "$(dirname "$0")" && pwd)
# macOS (Apple Silicon, #233) differs in a few commands, marked where used.
OS=$(uname -s)
# On a Mac the folder must be under the home folder: Colima shares only
# $HOME with its VM, and compose.yml mounts Caddyfile.docker from here.
if [ "$OS" = Darwin ]; then DIR=$HOME/kwtech; else DIR=/opt/kwtech; fi
ADDRESS=''
VERSION=''
IMAGES=''
HTTP_PORT=''
HTTPS_PORT=''
FROM_IMAGES=''
PULL=1
NETWORK=''
SUGGEST_ADDRESS=''
RESTORE=''
CERTIFICATE=''

while [ $# -gt 0 ]; do
  case "$1" in
    --dir) DIR=$2; shift 2 ;;
    --address) ADDRESS=$2; shift 2 ;;
    --version) VERSION=$2; shift 2 ;;
    --images) IMAGES=$2; shift 2 ;;
    --http-port) HTTP_PORT=$2; shift 2 ;;
    --https-port) HTTPS_PORT=$2; shift 2 ;;
    --from-images) FROM_IMAGES=$2; shift 2 ;;
    --no-pull) PULL=0; shift ;;
    --network) NETWORK=$2; shift 2 ;;
    --suggest-address) SUGGEST_ADDRESS=$2; shift 2 ;;
    --restore) RESTORE=$2; shift 2 ;;
    --certificate) CERTIFICATE=$2; shift 2 ;;
    -h|--help) sed -n '2,26p' "$0"; exit 0 ;;
    *) echo "Unknown option: $1 (see --help)" >&2; exit 2 ;;
  esac
done

ok() { printf '  [ok] %s\n' "$1"; }
step() { printf '\n%s\n' "$1"; }
stop() { printf '  [xx] %s\n' "$1" >&2; exit 1; }
# A person is typing only when standard input is a terminal; otherwise the
# answers are piped (the Windows wrapper, scripts, the CI test) and nothing
# is asked that has no answer waiting.
interactive() { [ -t 0 ]; }

ENV_FILE="$DIR/.env"
# compose.override.yml, when the install has one (a Mac's, #233), is merged
# over compose.yml.
compose() {
  local files=(-f "$DIR/compose.yml")
  [ -f "$DIR/compose.override.yml" ] && files+=(-f "$DIR/compose.override.yml")
  docker compose --project-directory "$DIR" "${files[@]}" --env-file "$ENV_FILE" "$@"
}
# !! Every Docker command but first setup reads from /dev/null: piped, the
# answers waiting on standard input are first setup's, and `compose exec`
# would otherwise swallow them.
quiet_compose() { compose "$@" < /dev/null; }

# The value of KEY in .env, or empty.
env_get() { sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p" "$ENV_FILE" | tail -n 1; }
# Sets KEY in .env, replacing its line or adding one. Values are generated or
# checked here, never free text with quotes in it.
env_set() {
  if grep -q "^$1=" "$ENV_FILE"; then
    local tmp
    tmp=$(mktemp)
    awk -v key="$1" -v value="$2" 'BEGIN { FS = OFS = "=" } $1 == key { print key "=\"" value "\""; next } { print }' "$ENV_FILE" > "$tmp"
    cat "$tmp" > "$ENV_FILE"
    rm -f "$tmp"
  else
    printf '%s="%s"\n' "$1" "$2" >> "$ENV_FILE"
  fi
}
# Secrets from the kernel's random source, never printed, each in the form it
# must take: hex for the database password (it sits inside DATABASE_URL,
# where / + = break the URL), standard base64 for the rest, and the two-step
# key EXACTLY 32 bytes of it (the API refuses anything else).
hex() { head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; }
b64() { head -c "$1" /dev/urandom | base64 | tr -d '\n'; }

# A path as typed. Inside WSL a Windows path (C:\kwtech-restore\shop.dump)
# is /mnt/c/kwtech-restore/shop.dump; turned into that when wslpath is here.
host_path() {
  # Windows' "Copy as path" wraps the path in double quotes; typed in, they stay.
  set -- "$(printf '%s' "$1" | sed -e 's/^[[:space:]]*["'"'"']//' -e 's/["'"'"'][[:space:]]*$//')"
  case "$1" in
    [A-Za-z]:\\* | [A-Za-z]:/*)
      if command -v wslpath >/dev/null 2>&1; then wslpath -a "$1"; else printf '%s\n' "$1"; fi
      ;;
    *) printf '%s\n' "$1" ;;
  esac
}
# Checked before anything is installed, so a mistyped path costs nothing.
check_restore_paths() {
  if [ -n "$RESTORE" ]; then
    RESTORE=$(host_path "$RESTORE")
    [ -f "$RESTORE" ] || stop "No such backup file: $RESTORE"
  fi
  if [ -n "$CERTIFICATE" ]; then
    CERTIFICATE=$(host_path "$CERTIFICATE")
    [ -e "$CERTIFICATE" ] || stop "No such certificate folder or file: $CERTIFICATE"
  fi
}
check_restore_paths

echo 'kwtech: installing on this computer'

# --- 1. Docker ----------------------------------------------------------------
step 'Docker'
command -v docker >/dev/null 2>&1 || stop 'Docker is not installed. On Windows run install.ps1, which installs it; on Ubuntu or Debian run: sudo bash linux/prepare-linux.sh (it installs it).'
docker info >/dev/null 2>&1 || stop 'Docker is installed but not reachable from this user. Run this with sudo, or start Docker (sudo systemctl start docker).'
ok "Docker Engine $(docker version --format '{{.Server.Version}}')"
docker compose version >/dev/null 2>&1 || stop 'Docker Compose v2 is missing (docker compose). Install the docker-compose-plugin package from Docker'"'"'s repository, or docker-compose-v2 on Ubuntu.'
ok "Docker Compose $(docker compose version --short)"

# --- 2. The files ---------------------------------------------------------------
step "The install in $DIR"
[ -f "$BUNDLE/docker/compose.yml" ] || stop "This bundle has no docker/compose.yml beside install.sh ($BUNDLE)."
mkdir -p "$DIR"
# The bundle's files replace the install's: that is how an update brings new
# compose settings. .env is never one of them.
cp "$BUNDLE/docker/compose.yml" "$BUNDLE/docker/Caddyfile.docker" "$DIR/"
# On a Mac, Colima forwards published ports only to the Mac's localhost
# unless they name an address; the override publishes 80 and 443 on
# 127.0.0.1 and on the Mac's network address, for phones (#233).
if [ "$OS" = Darwin ] && [ -f "$BUNDLE/docker/compose.mac.yml" ]; then cp "$BUNDLE/docker/compose.mac.yml" "$DIR/compose.override.yml"; fi
[ -f "$BUNDLE/docker/README.md" ] && cp "$BUNDLE/docker/README.md" "$DIR/"
if [ -f "$BUNDLE/kwtech" ]; then
  cp "$BUNDLE/kwtech" "$DIR/kwtech"
  chmod 755 "$DIR/kwtech"
  # The day-to-day command (status, logs, recover-account, ...), on the PATH when we may.
  for bin in /usr/local/bin /opt/homebrew/bin; do
    if [ -d "$bin" ] && [ -w "$bin" ]; then ln -sf "$DIR/kwtech" "$bin/kwtech"; break; fi
  done
fi
ok 'compose.yml and Caddyfile.docker in place'

# --- 3. Settings ----------------------------------------------------------------
step 'Settings'
# A new install (no .env yet) is the only one whose first setup may run
# without a person typing: its answers are piped (install.ps1 types them;
# the CI test pipes them).
NEW_INSTALL=0
if [ ! -f "$ENV_FILE" ]; then
  cp "$BUNDLE/docker/.env.example" "$ENV_FILE"
  NEW_INSTALL=1
  ok 'a new .env from the bundle'
else
  ok '.env kept (only missing settings are filled in)'
fi
# Secrets inside: readable by the owner only.
chmod 600 "$ENV_FILE"

[ -n "$VERSION" ] && env_set KWTECH_VERSION "$VERSION"
[ -n "$(env_get KWTECH_VERSION)" ] || stop 'No version to run: this bundle'"'"'s .env.example has none. Pass --version.'
[ -n "$IMAGES" ] && env_set KWTECH_IMAGES "$IMAGES"
[ -n "$HTTP_PORT" ] && env_set KWTECH_HTTP_PORT "$HTTP_PORT"
[ -n "$HTTPS_PORT" ] && env_set KWTECH_HTTPS_PORT "$HTTPS_PORT"
ok "version $(env_get KWTECH_VERSION)"

# How phones reach the app (#285). Only when told: a Linux or Mac install
# never passes it, and its .env stays as it was.
case "$NETWORK" in
  '') ;;
  direct)
    env_set KWTECH_NETWORK direct
    env_set KWTECH_CREDENTIAL_SCOPE ''
    ok 'network: direct (each phone is counted on its own)'
    ;;
  forwarded)
    env_set KWTECH_NETWORK forwarded
    # Windows' forward hides every phone behind one address: count sign-in
    # attempts per account as well, or one person's typos hold everybody.
    env_set KWTECH_CREDENTIAL_SCOPE address_and_account
    ok 'network: forwarded by Windows (sign-in limits count per account too)'
    ;;
  *) stop "Unknown --network '$NETWORK': direct or forwarded." ;;
esac

# The address phones will use: the first one that is not Docker's own bridge.
detect_address() {
  if [ "$OS" = Darwin ]; then
    # The interface of the default route (Wi-Fi or Ethernet), then its address.
    local iface
    iface=$(route -n get default 2>/dev/null | awk '/interface:/ { print $2 }')
    [ -n "$iface" ] && ipconfig getifaddr "$iface" 2>/dev/null
    return 0
  fi
  hostname -I 2>/dev/null | tr ' ' '\n' | grep -Ev '^(172\.1[7-9]\.|127\.|$)' | grep -E '^[0-9.]+$' | head -n 1
}
if [ -n "$ADDRESS" ]; then
  env_set KWTECH_HTTPS_HOST "$ADDRESS"
elif [ -z "$(env_get KWTECH_HTTPS_HOST)" ]; then
  if [ -n "$SUGGEST_ADDRESS" ]; then found=$SUGGEST_ADDRESS; else found=$(detect_address || true); fi
  if interactive; then
    read -r -p "  This computer's address on the shop's network [${found:-none found}]: " answer
    found=${answer:-$found}
  fi
  [ -n "$found" ] || stop 'No network address found. Connect this computer to the shop'"'"'s network, or pass --address.'
  env_set KWTECH_HTTPS_HOST "$found"
fi
ADDRESS=$(env_get KWTECH_HTTPS_HOST)
ok "address $ADDRESS"

generated=0
for spec in POSTGRES_PASSWORD:hex:24 AUTH_JWT_SECRET:b64:48 AUTH_MFA_SECRET_KEY:b64:32; do
  key=${spec%%:*}
  rest=${spec#*:}
  if [ -z "$(env_get "$key")" ]; then
    env_set "$key" "$("${rest%%:*}" "${rest#*:}")"
    generated=$((generated + 1))
  fi
done
# Never a new one over an existing secret: a new AUTH_JWT_SECRET signs
# everybody out, a new AUTH_MFA_SECRET_KEY makes every two-step sign-in
# unreadable, and a new POSTGRES_PASSWORD locks the app out of its data.
ok "secrets: $generated generated, $((3 - generated)) kept (never shown)"

if [ -z "$(env_get SMTP_URL)" ] && interactive && [ "$generated" -gt 0 ]; then
  read -r -p '  Email for password resets, as an SMTP URL (smtps://user:password@host:465), or Enter to skip: ' smtp
  if [ -n "$smtp" ]; then
    env_set SMTP_URL "$smtp"
    read -r -p '  The address emails come from (e.g. Shop <no-reply@shop.ph>): ' from
    [ -n "$from" ] && env_set MAIL_FROM "$from"
  fi
fi
if [ -n "$(env_get SMTP_URL)" ]; then ok 'email: on'; else ok 'email: off (a forgotten password is reset with: kwtech recover-account)'; fi

# A new PC for a shop that already has kwtech: its data and its certificate
# authority from the old one, instead of starting empty. Asked only on a new
# install (its secrets were just made) and only when not given as options.
if interactive && [ "$generated" -gt 0 ] && [ -z "$RESTORE" ] && [ -z "$CERTIFICATE" ]; then
  echo
  echo '  Moving a shop from another computer? Give its files now; press Enter to skip each.'
  read -r -p '  The shop'"'"'s backup (.dump from the Backups page), instead of setting up a new shop: ' RESTORE
  read -r -p '  The old install'"'"'s certificate (its .caddy folder, a .zip or a .tgz), so phones keep trusting: ' CERTIFICATE
  check_restore_paths
fi
[ -n "$RESTORE" ] && ok "the shop's data will come from $RESTORE"
[ -n "$CERTIFICATE" ] && ok "the certificate authority will come from $CERTIFICATE"

# --- 4. Images ------------------------------------------------------------------
step 'Images'
if [ -n "$FROM_IMAGES" ]; then
  [ -f "$FROM_IMAGES" ] || stop "No such file: $FROM_IMAGES"
  docker load -i "$FROM_IMAGES" < /dev/null >/dev/null
  ok "loaded from $FROM_IMAGES"
elif [ "$PULL" = 1 ]; then
  quiet_compose pull --quiet
  ok 'downloaded'
else
  ok 'using the images already on this computer'
fi

# --- 5. Start --------------------------------------------------------------------
step 'Starting the database, the app and HTTPS'
# The API runs as `node`, but Docker makes a new volume's folder root's when
# the image has none there, so every backup and upload failed with EACCES
# (the backups folder stayed empty). Hand both to `node` before the API
# starts: on every install and update, so an install made before this is
# fixed too. --no-deps: nothing else starts for it; run creates the volumes.
quiet_compose run --rm --no-deps -T -u root --entrypoint chown api node:node /backups /files >/dev/null \
  || stop 'Could not give the app its backups and files folders (chown in the api image).'
ok 'the backups and files folders belong to the app'
quiet_compose up -d --remove-orphans >/dev/null
# KWTECH_HEALTH_TIMEOUT: seconds to wait (default 6 minutes); shortened by tests.
for _ in $(seq 1 $(( ${KWTECH_HEALTH_TIMEOUT:-360} / 5 ))); do
  api=$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q api)" 2>/dev/null || echo starting)
  web=$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q web)" 2>/dev/null || echo starting)
  [ "$api" = healthy ] && [ "$web" = healthy ] && break
  sleep 5
done
if [ "$api" != healthy ] || [ "$web" != healthy ]; then
  for service in postgres api web caddy; do
    printf '\n--- %s, last lines ---\n' "$service" >&2
    quiet_compose logs --tail=25 "$service" >&2 || true
  done
  stop "Not healthy in time (api: $api, web: $web). The lines above say why. The shop's data is untouched; fix it and run this again."
fi
ok 'all healthy'

# Caddy makes the shop's certificate authority on its first HTTPS request;
# one now, so the certificate exists before the hand-off (and install.ps1
# can import it on this PC).
https_port=$(env_get KWTECH_HTTPS_PORT)
for _ in $(seq 1 24); do
  curl -sk -o /dev/null "https://127.0.0.1:${https_port:-443}/" < /dev/null 2>/dev/null || true
  quiet_compose exec -T caddy test -f /data/kwtech/pki/authorities/local/root.crt 2>/dev/null && break
  sleep 5
done
quiet_compose exec -T caddy test -f /data/kwtech/pki/authorities/local/root.crt 2>/dev/null \
  && ok "the shop's certificate authority exists" \
  || stop 'Caddy did not make the shop'"'"'s certificate. See: kwtech logs caddy'

# The old install's authority over the one just made, before install.ps1
# reads it for Windows. A no-op when it is already this install's.
if [ -n "$CERTIFICATE" ]; then
  "$DIR/kwtech" restore-certificate "$CERTIFICATE" --yes < /dev/null \
    || stop "The certificate from $CERTIFICATE was not used (the lines above say why). Fix it and run this again."
  ok "the certificate authority from $CERTIFICATE"
fi

# --- 6. First setup, or the shop's backup ------------------------------------------
step 'The shop and its first people'
organizations=$(quiet_compose exec -T postgres psql -U kwtech -d kwtech -tAc 'select count(*) from perm_organization' 2>/dev/null || echo 0)
if [ "${organizations:-0}" != 0 ]; then
  ok 'already set up (first setup is never run twice)'
  # Never over a shop's data from the installer: that is kwtech restore's
  # job, which asks first.
  [ -n "$RESTORE" ] && ok "not restoring $RESTORE over this shop's data (to replace it: kwtech restore FILE)"
elif [ -n "$RESTORE" ]; then
  "$DIR/kwtech" restore "$RESTORE" --yes < /dev/null \
    || stop "The backup $RESTORE was not restored (the lines above say why). Fix it and run this again, or run it without --restore to set up a new shop."
  ok "the shop's data from $RESTORE"
elif interactive; then
  compose run --rm api first-setup
elif [ "$NEW_INSTALL" = 0 ]; then
  # An existing install with no shop yet (first setup was stopped), run with
  # nobody typing: `kwtech update`, which reads from /dev/null. First setup
  # here failed on "No answer for Organization name", and the update rolled
  # back a release that was healthy (found 2027-01-02). The shop is set up
  # on purpose instead, by a person.
  ok 'no shop yet: set it up with kwtech first-setup, or load a backup with kwtech restore FILE'
else
  # Piped: the answers wait on standard input, one per line (#206).
  compose run --rm -T api first-setup
fi

# --- 7. Hand-off -------------------------------------------------------------------
mac=''
if [ "$OS" = Darwin ]; then
  iface=$(route -n get default 2>/dev/null | awk '/interface:/ { print $2 }' || true)
  [ -n "$iface" ] && mac=$(ifconfig "$iface" 2>/dev/null | awk '/ether/ { print $2; exit }' || true)
else
  iface=$(ip -o -4 addr show 2>/dev/null | awk -v a="$ADDRESS" '{ split($4, p, "/"); if (p[1] == a) { print $2; exit } }' || true)
  [ -n "$iface" ] && [ -r "/sys/class/net/$iface/address" ] && mac=$(cat "/sys/class/net/$iface/address")
fi
url="https://$ADDRESS${https_port:+:$https_port}"
{
  echo "kwtech install record ($(date '+%Y-%m-%d'))"
  echo "  version   $(env_get KWTECH_VERSION)"
  echo "  computer  $(hostname)"
  echo "  address   $ADDRESS"
  echo "  MAC       ${mac:-unknown}"
  echo "  folder    $DIR"
} > "$DIR/RECORD.txt"

cat <<DONE

Done. kwtech runs at $url

Left to do by hand (INSTALL.md has each step):
  1. Reserve $ADDRESS on the router for this computer${mac:+ (MAC $mac)}, so phones keep finding it.
  2. On each phone, tablet and other PC: open the Local network page (Server, Local network),
     scan QR code 1 to install the shop's certificate, then QR code 2 to open the app.
  3. On each PC with a printer: install the print agent (install-print-agent.ps1) and pair it.

$DIR/RECORD.txt holds this install's details: keep a copy at the shop.
DONE
