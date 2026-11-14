#!/usr/bin/env bash
# Type-check and test a COMMITTED version of the site in a throwaway git worktree, so
# uncommitted work in the main tree can't affect the result.
#
#   bash site/scripts/check-committed.sh                      # HEAD, full test suite
#   bash site/scripts/check-committed.sh -- src/content       # HEAD, only these test paths
#   REF=<commit> bash site/scripts/check-committed.sh         # another commit
#
# The machine is often heavily loaded: the full suite takes 4 to 20 minutes, so run this in
# the background. Timing tests (perf.test.ts "well under 5 ms", search "stays fast and small")
# can fail under load; rerun them alone before treating them as real failures.
set -uo pipefail
REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
REF=${REF:-HEAD}
[ "${1:-}" = "--" ] && shift
WT=$(mktemp -d)/tangent-check
WIN_WT=$(cygpath -w "$WT")
WIN_REPO=$(cygpath -w "$REPO")
cleanup() {
  if [ -e "$WT/site/node_modules" ]; then cmd //c "rmdir $WIN_WT\\site\\node_modules" >/dev/null || true; fi
  git -C "$REPO" worktree remove --force "$WT" 2>/dev/null || true
  git -C "$REPO" worktree prune
}
trap cleanup EXIT
git -C "$REPO" worktree add --detach "$WT" "$REF" >/dev/null || { echo "ABORT: worktree add failed"; exit 1; }
cmd //c "mklink /J $WIN_WT\\site\\node_modules $WIN_REPO\\site\\node_modules" >/dev/null
cd "$WT/site"
echo "checking $(git log --oneline -1)"
npx tsc -b 2>&1 | grep "error TS" | head -20
echo "tsc exit ${PIPESTATUS[0]}"
npx oxlint src 2>&1 | grep -E "warning|error" | head -20
npx vitest run --testTimeout=180000 --hookTimeout=60000 "$@" 2>&1 | grep -E "Test Files|Tests |FAIL|×" | head -40
