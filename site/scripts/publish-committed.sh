#!/usr/bin/env bash
# Publish a COMMITTED version of the site to GitHub Pages (https://stayonthetangent.ca).
#
#   bash site/scripts/publish-committed.sh            # publish HEAD
#   bash site/scripts/publish-committed.sh <commit>   # publish an older commit
#   bash site/scripts/publish-committed.sh --dry-run  # build and stage only, no push
#
# Builds from a throwaway git worktree of the commit, so half-finished files in the main
# tree (for example other agents mid-edit) can never reach the live site. The worktree gets
# directory junctions to the main tree's site/node_modules and deploy/ (videos and the
# published repo), runs scripts/deploy-pages.mjs, then removes the junctions FIRST (rmdir on a
# junction deletes only the link) and the worktree after. Windows + Git Bash only.
set -euo pipefail
REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
PUSH=--push
REF=HEAD
for arg in "$@"; do
  case "$arg" in
    --dry-run) PUSH= ;;
    *) REF=$arg ;;
  esac
done
WT=$(mktemp -d)/tangent-publish
WIN_WT=$(cygpath -w "$WT")
WIN_REPO=$(cygpath -w "$REPO")
cleanup() {
  if [ -e "$WT/site/node_modules" ]; then cmd //c "rmdir $WIN_WT\\site\\node_modules" >/dev/null || true; fi
  if [ -e "$WT/deploy" ]; then cmd //c "rmdir $WIN_WT\\deploy" >/dev/null || true; fi
  git -C "$REPO" worktree remove --force "$WT" 2>/dev/null || true
  git -C "$REPO" worktree prune
}
trap cleanup EXIT
git -C "$REPO" worktree add --detach "$WT" "$REF" >/dev/null
cmd //c "mklink /J $WIN_WT\\site\\node_modules $WIN_REPO\\site\\node_modules" >/dev/null
cmd //c "mklink /J $WIN_WT\\deploy $WIN_REPO\\deploy" >/dev/null
cd "$WT/site"
echo "publishing $(git log --oneline -1)${PUSH:+ (push)}${PUSH:- (dry run, no push)}"
node scripts/deploy-pages.mjs $PUSH 2>&1 | grep -E "Staged|->|Site:|rror|up-to-date"
