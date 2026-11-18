#!/usr/bin/env bash
# Ship a committed version of site/ to the Oracle VM, install it, and restart the API.
# Only committed files go (git archive), and the VM needs no GitHub credentials.
#
# Usage, from the repo root in Git Bash:
#   bash site/ops/oracle-vm/deploy.sh            # deploy HEAD
#   bash site/ops/oracle-vm/deploy.sh <commit>   # deploy another commit (rollback)
#   bash site/ops/oracle-vm/deploy.sh --setup    # run setup.sh on the VM first
# Env: TANGENT_VM (default ubuntu@40.233.105.205), TANGENT_VM_KEY (default ~/.ssh/tangent_oracle).
set -euo pipefail

VM="${TANGENT_VM:-ubuntu@40.233.105.205}"
KEY="${TANGENT_VM_KEY:-$HOME/.ssh/tangent_oracle}"
SETUP=0
REF=HEAD
for arg in "$@"; do
  case "$arg" in
    --setup) SETUP=1 ;;
    -*) echo "Unknown option: $arg" >&2; exit 1 ;;
    *) REF="$arg" ;;
  esac
done

ROOT="$(git rev-parse --show-toplevel)"
SHA="$(git -C "$ROOT" rev-parse --short=12 "$REF^{commit}")"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
SSH=(ssh -i "$KEY" -o BatchMode=yes -o ConnectTimeout=20 "$VM")

echo "deploying $SHA ($(git -C "$ROOT" log -1 --format=%s "$SHA")) to $VM"
git -C "$ROOT" archive --format=tar.gz -o "$TMP/site.tar.gz" "$SHA" site
scp -q -i "$KEY" -o BatchMode=yes "$TMP/site.tar.gz" "$VM:/tmp/tangent-$SHA.tar.gz"

if [ "$SETUP" = 1 ]; then
  "${SSH[@]}" "rm -rf /tmp/tangent-setup && mkdir -p /tmp/tangent-setup && tar -xzf /tmp/tangent-$SHA.tar.gz -C /tmp/tangent-setup && sudo bash /tmp/tangent-setup/site/ops/oracle-vm/setup.sh && rm -rf /tmp/tangent-setup"
fi

"${SSH[@]}" "sudo SHA=$SHA bash -s" <<'REMOTE'
set -euo pipefail
rel="/opt/tangent/releases/$SHA"
as_tangent() { sudo -u tangent -H env PATH=/usr/local/bin:/usr/bin:/bin "$@"; }

rm -rf "$rel"
install -d -o tangent -g tangent "$rel"
tar -xzf "/tmp/tangent-$SHA.tar.gz" -C "$rel" --no-same-owner
rm -f "/tmp/tangent-$SHA.tar.gz"
chown -R tangent:tangent "$rel"

cd "$rel/site"
echo "npm ci (a few minutes on the small VM)"
as_tangent npm ci --no-audit --no-fund --loglevel=error
if grep -q '"build:admin"' package.json; then
  echo "building the admin dashboard"
  # The live dashboard is a page of the site; with ADMIN_SITE_URL in the unit, /admin here redirects
  # there and this copy is only a fallback (an older release, or the unit without ADMIN_SITE_URL).
  # Replace a video shows "Course as of commit <sha>": the course is bundled into the dashboard
  as_tangent TANGENT_ADMIN_BUILD_COMMIT="$SHA" npm run build:admin --silent
fi

ln -sfn "$rel" /opt/tangent/current.new
mv -Tf /opt/tangent/current.new /opt/tangent/current
systemctl restart tangent

for _ in $(seq 1 45); do
  if curl -fsS http://127.0.0.1:8787/api/health >/dev/null 2>&1; then break; fi
  sleep 1
done
if ! curl -fsS http://127.0.0.1:8787/api/health; then
  echo
  echo "The API did not answer. Last log lines:" >&2
  journalctl -u tangent -n 30 --no-pager >&2
  exit 1
fi
echo
echo "healthy: $SHA"

# keep the three newest releases (the current one is always among them)
ls -1dt /opt/tangent/releases/* | tail -n +4 | xargs -r rm -rf
REMOTE

echo "public check:"
curl -fsS "https://api.stayonthetangent.ca/api/health" || echo "(not reachable over HTTPS yet: Caddy may still be getting its certificate)"
echo
