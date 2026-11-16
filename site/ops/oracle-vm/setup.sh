#!/usr/bin/env bash
# Set up a fresh Ubuntu 24.04 VM (Oracle Cloud Always Free) as Tangent's API and media host.
# Safe to run again: every step checks first. Run on the VM as root:
#   sudo bash setup.sh
# deploy.sh --setup copies this folder to the VM and runs it.
#
# What it does:
#   - a 2 GB swap file (the free AMD machine has 1 GB of memory; npm ci needs more)
#   - Node 24 from nodejs.org, checked against the published SHA-256
#   - Caddy from its official apt repository (automatic HTTPS)
#   - the tangent system user, /opt/tangent (code) and /var/lib/tangent (data)
#   - iptables rules for ports 80 and 443 (Oracle's Ubuntu image rejects them by default)
#   - the systemd units (API service, nightly backup timer) and the Caddyfile
# It never creates or reads /etc/tangent/tangent.env: the owner writes the secrets there.
set -euo pipefail

if [ "$(id -u)" != 0 ]; then
  echo "Run with sudo." >&2
  exit 1
fi

HERE="$(cd "$(dirname "$0")" && pwd)"
NODE_MAJOR=24
export DEBIAN_FRONTEND=noninteractive

say() { printf '\n== %s\n' "$*"; }

say "packages"
apt-get update -q
apt-get install -y -q curl ca-certificates gnupg xz-utils debian-keyring debian-archive-keyring apt-transport-https iptables-persistent sqlite3

say "swap"
if ! swapon --show=NAME --noheadings | grep -qx /swapfile; then
  if [ ! -f /swapfile ]; then
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile
fi
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
echo 'vm.swappiness=10' > /etc/sysctl.d/90-tangent.conf
sysctl -q -p /etc/sysctl.d/90-tangent.conf

say "node $NODE_MAJOR"
case "$(uname -m)" in
  x86_64) NODE_ARCH=x64 ;;
  aarch64) NODE_ARCH=arm64 ;;
  *) echo "Unsupported CPU: $(uname -m)" >&2; exit 1 ;;
esac
current_major="$(command -v node >/dev/null && node -p 'process.versions.node.split(".")[0]' || echo none)"
if [ "$current_major" != "$NODE_MAJOR" ]; then
  base="https://nodejs.org/dist/latest-v${NODE_MAJOR}.x"
  sums="$(curl -fsSL "$base/SHASUMS256.txt")"
  file="$(printf '%s\n' "$sums" | awk -v want="linux-${NODE_ARCH}.tar.xz" 'index($2, want) && substr($2, length($2) - length(want) + 1) == want { print $2; exit }')"
  sum="$(printf '%s\n' "$sums" | awk -v f="$file" '$2 == f { print $1 }')"
  [ -n "$file" ] && [ -n "$sum" ] || { echo "Could not find the Node $NODE_MAJOR download." >&2; exit 1; }
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/$file" "$base/$file"
  echo "$sum  $tmp/$file" | sha256sum -c --quiet -
  tar -xJf "$tmp/$file" -C /usr/local --strip-components=1 --no-same-owner \
    --exclude='*/CHANGELOG.md' --exclude='*/README.md' --exclude='*/LICENSE'
  rm -rf "$tmp"
fi
node -v

say "caddy"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' -o /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
  apt-get install -y -q caddy
fi
caddy version

say "user and folders"
id tangent >/dev/null 2>&1 || useradd --system --home-dir /opt/tangent --shell /usr/sbin/nologin tangent
install -d -o tangent -g tangent -m 755 /opt/tangent /opt/tangent/releases
# 711: Caddy may pass through to media/, but cannot list or read anything else
install -d -o tangent -g tangent -m 711 /var/lib/tangent
install -d -o tangent -g tangent -m 700 /var/lib/tangent/uploads /var/lib/tangent/backups
install -d -o tangent -g tangent -m 755 /var/lib/tangent/media /var/lib/tangent/media/videos
install -d -o root -g root -m 755 /etc/tangent
if [ ! -f /etc/tangent/tangent.env ]; then
  echo "NOTE: /etc/tangent/tangent.env is missing. Run set-tangent-secrets.sh on the laptop before go-live."
fi

say "firewall (ports 80 and 443)"
for port in 80 443; do
  if ! iptables -C INPUT -p tcp -m state --state NEW --dport "$port" -j ACCEPT 2>/dev/null; then
    reject_line="$(iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" { print $1; exit }')"
    if [ -n "$reject_line" ]; then
      iptables -I INPUT "$reject_line" -p tcp -m state --state NEW --dport "$port" -j ACCEPT
    else
      iptables -A INPUT -p tcp -m state --state NEW --dport "$port" -j ACCEPT
    fi
  fi
done
netfilter-persistent save >/dev/null

say "systemd units and Caddyfile"
install -m 644 "$HERE/tangent.service" /etc/systemd/system/tangent.service
install -m 644 "$HERE/tangent-backup.service" /etc/systemd/system/tangent-backup.service
install -m 644 "$HERE/tangent-backup.timer" /etc/systemd/system/tangent-backup.timer
install -m 644 "$HERE/Caddyfile" /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable --now tangent-backup.timer >/dev/null
systemctl enable tangent >/dev/null
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
systemctl enable caddy >/dev/null
systemctl reload caddy 2>/dev/null || systemctl restart caddy

say "done"
echo "Next: deploy.sh ships the code and starts the API."
