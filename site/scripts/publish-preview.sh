#!/usr/bin/env bash
# Publish a COMMITTED version of the site to the review preview, https://preview.stayonthetangent.ca,
# on the Oracle VM. Never the live site: that is publish-committed.sh. For showing work (for example
# a redesign) to the owner and the teacher before it goes live; run it again to update the preview.
#
#   bash site/scripts/publish-preview.sh             # publish HEAD
#   bash site/scripts/publish-preview.sh <commit>    # publish another commit or branch
#   bash site/scripts/publish-preview.sh --remove    # take the preview down (then delete the DNS record)
#
# The preview is the static site built against the LIVE API (owner request, Nov 26: "use the live
# server"), so sign-in, synced progress, the account pages and the admin dashboard work there with
# the real accounts and data: what an admin does on the preview's dashboard really happens. The API
# accepts the preview's origin (CORS_ORIGINS in ops/oracle-vm/tangent.service). Usage counts stay
# off (VITE_STATS=0), so review visits are never counted. VITE_PREVIEW=1 also shows draft content
# with its label (the home page quotes). Posters,
# captions, teasers and covers ship with it; the 720p lesson videos do not: Caddy sends
# /media/videos/* to the live site, which has the same files (a video the live site lacks is
# listed below and will not play). Every page answers noindex, and robots.txt disallows all.
#
# Builds from a throwaway git worktree of the commit (as publish-committed.sh does), so unfinished
# files in the main tree never reach the preview. Windows + Git Bash only.
# Needs: the Cloudflare A record preview -> 40.233.105.205 (DNS only, grey cloud) and the SSH key.
# On the VM it writes /var/www/preview (the build) and /etc/caddy/preview.caddy, and makes sure
# /etc/caddy/Caddyfile imports it. setup.sh (deploy.sh --setup) rewrites the Caddyfile, which drops
# that import: run this again afterwards to bring the preview back.
# Env: TANGENT_VM (default ubuntu@40.233.105.205), TANGENT_VM_KEY (default ~/.ssh/tangent_oracle).
set -euo pipefail
HOST=preview.stayonthetangent.ca
LIVE=https://stayonthetangent.ca
API=https://api.stayonthetangent.ca
VM="${TANGENT_VM:-ubuntu@40.233.105.205}"
KEY="${TANGENT_VM_KEY:-$HOME/.ssh/tangent_oracle}"
SSH=(ssh -i "$KEY" -o BatchMode=yes -o ConnectTimeout=20 "$VM")
REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
REF=HEAD
REMOVE=0
for arg in "$@"; do
  case "$arg" in
    --remove) REMOVE=1 ;;
    -*) echo "Unknown option: $arg" >&2; exit 1 ;;
    *) REF=$arg ;;
  esac
done

if [ "$REMOVE" = 1 ]; then
  "${SSH[@]}" "sudo bash -s" <<'REMOTE'
set -euo pipefail
sed -i '\#^import /etc/caddy/preview.caddy$#d' /etc/caddy/Caddyfile
rm -f /etc/caddy/preview.caddy
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
systemctl reload caddy
rm -rf /var/www/preview /var/www/preview.new /var/www/preview.old
REMOTE
  echo "preview removed from the VM; delete the 'preview' A record in Cloudflare too"
  exit 0
fi

SHA=$(git -C "$REPO" rev-parse --short=12 "$REF^{commit}")
TMP=$(mktemp -d)
WT=$TMP/tangent-preview
OUT=$TMP/build
WIN_WT=$(cygpath -w "$WT")
WIN_REPO=$(cygpath -w "$REPO")
cleanup() {
  cd "$REPO"
  if [ -e "$WT/site/node_modules" ]; then cmd //c "rmdir $WIN_WT\\site\\node_modules" >/dev/null || true; fi
  git -C "$REPO" worktree remove --force "$WT" 2>/dev/null || true
  git -C "$REPO" worktree prune
  rm -rf "$TMP"
}
trap cleanup EXIT
git -C "$REPO" worktree add --detach "$WT" "$SHA" >/dev/null
cmd //c "mklink /J $WIN_WT\\site\\node_modules $WIN_REPO\\site\\node_modules" >/dev/null
echo "preview of $(git -C "$REPO" log --oneline -1 "$SHA")"

# 1. The live API must accept this origin, or sign-in fails there (a CORS preflight answers with it).
allow=$(curl -s -o /dev/null -D - -X OPTIONS "$API/api/me" -H "Origin: https://$HOST" \
  -H 'Access-Control-Request-Method: GET' | tr -d '\r' | grep -i '^access-control-allow-origin:' | cut -d' ' -f2 || true)
if [ "$allow" != "https://$HOST" ]; then
  echo "$API does not accept https://$HOST yet (CORS_ORIGINS in ops/oracle-vm/tangent.service); sign-in would fail" >&2
  exit 1
fi

# 2. Type-check, then build the static site against the live API, with drafts shown and no counts.
cd "$WT/site"
npx tsc -b
VITE_STATIC_SITE=1 VITE_API_ORIGIN="$API" VITE_STATS=0 VITE_PREVIEW=1 VITE_BUILD_COMMIT="$SHA" \
  npx vite build --outDir "$OUT" --emptyOutDir --logLevel warn

# 3. Lesson media from the commit (no demo files), except the 720p videos (the live site's, see above).
for sub in posters captions teasers covers; do mkdir -p "$OUT/media/$sub"; done
for f in media/posters/*.jpg media/captions/*.vtt media/teasers/*.mp4 media/covers/*.webp media/covers/atlas.json; do
  [ -e "$f" ] || continue
  case "$(basename "$f")" in demo*) continue ;; esac
  cp "$f" "$OUT/${f}"
done

# 4. Out of search, and client-side routes load the app (Caddy also sends unknown paths to index.html).
sed -i 's#<head>#<head>\n    <meta name="robots" content="noindex, nofollow" />#' "$OUT/index.html"
grep -q 'name="robots" content="noindex' "$OUT/index.html"
printf 'User-agent: *\nDisallow: /\n' > "$OUT/robots.txt"

# 5. The videos this commit's lessons play from the live site must be there. A video replaced from
# the admin dashboard (lessons/video-overrides/) plays from the media host instead, so its old file
# is left out, as deploy-pages.mjs does.
replaced=$(grep -h '^// tangent-video-override ' src/content/mcv4u/lessons/video-overrides/*.ts 2>/dev/null |
  grep -o '"replacesSrcSd": *"/media/videos/[^"]*"' | sed 's#.*/media/videos/##; s#"##' || true)
missing=0
for name in $(grep -ho "srcSd: *'/media/videos/[^']*'" src/content/mcv4u/lessons/*.ts | sed "s#.*/media/videos/##; s#'##" | sort -u); do
  if printf '%s\n' "$replaced" | grep -qxF "$name"; then continue; fi
  code=$(curl -s -o /dev/null -I -w '%{http_code}' "$LIVE/media/videos/$name" || true)
  if [ "$code" != 200 ]; then echo "  not on the live site (will not play): $name ($code)"; missing=$((missing + 1)); fi
done

# 6. Upload and swap in one step, then make sure Caddy serves it.
tar -C "$OUT" -czf "$TMP/preview.tgz" .
SIZE=$(du -sh "$OUT" | cut -f1)
scp -q -i "$KEY" -o BatchMode=yes "$TMP/preview.tgz" "$VM:/tmp/tangent-preview.tgz"
# The VM sometimes drops the SSH connection after the remote steps have finished, so an SSH error
# is not taken as failure here: step 7 decides by checking that the preview serves this build.
remote_ok=1
"${SSH[@]}" "sudo HOST=$HOST LIVE=$LIVE bash -s" <<'REMOTE' || remote_ok=0
set -euo pipefail
rm -rf /var/www/preview.new /var/www/preview.old
mkdir -p /var/www/preview.new
tar -xzf /tmp/tangent-preview.tgz -C /var/www/preview.new --no-same-owner
rm -f /tmp/tangent-preview.tgz
chmod -R u=rwX,go=rX /var/www/preview.new
if [ -d /var/www/preview ]; then mv /var/www/preview /var/www/preview.old; fi
mv /var/www/preview.new /var/www/preview
rm -rf /var/www/preview.old
cat > /etc/caddy/preview.caddy <<CADDY
# The review preview (site/scripts/publish-preview.sh); not the live site. Remove with --remove.
$HOST {
	encode gzip
	header {
		X-Robots-Tag "noindex, nofollow"
		X-Content-Type-Options "nosniff"
		Cache-Control "no-cache"
		-Server
	}
	# the 720p lesson videos are the live site's (the same files)
	handle /media/videos/* {
		redir $LIVE{uri} 302
	}
	handle {
		root * /var/www/preview
		try_files {path} /index.html
		file_server
	}
}
CADDY
grep -qx 'import /etc/caddy/preview.caddy' /etc/caddy/Caddyfile || printf '\nimport /etc/caddy/preview.caddy\n' >> /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || { caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile; exit 1; }
systemctl reload caddy
REMOTE

# 7. Check it serves this build: its index.html names this build's hashed files (a first run may
# need a minute for Caddy's certificate).
ok=0
for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
  if curl -fsS -o "$TMP/served.html" "https://$HOST/" && cmp -s "$TMP/served.html" "$OUT/index.html"; then ok=1; break; fi
  sleep 10
done
if [ "$ok" = 1 ]; then
  if [ "$remote_ok" = 0 ]; then echo "(the SSH connection dropped at the end, but the remote steps had finished)"; fi
  echo "Preview: https://$HOST/ ($SHA, $SIZE without videos; $missing video(s) missing on the live site)"
elif [ "$remote_ok" = 0 ]; then
  echo "The remote steps failed (see above), and https://$HOST/ does not serve $SHA" >&2
  exit 1
else
  echo "Uploaded $SHA, but https://$HOST/ does not serve it yet (DNS record, or Caddy still getting its certificate)" >&2
  exit 1
fi
