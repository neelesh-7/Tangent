#!/usr/bin/env bash
# Copy the newest nightly database backup from the VM to site/data/backups/ (gitignored).
# It holds password hashes and learners' progress: keep it on this laptop only.
# Usage, from the repo root in Git Bash: bash site/ops/oracle-vm/pull-backup.sh
set -euo pipefail

VM="${TANGENT_VM:-ubuntu@40.233.105.205}"
KEY="${TANGENT_VM_KEY:-$HOME/.ssh/tangent_oracle}"
ROOT="$(git rev-parse --show-toplevel)"
DEST="$ROOT/site/data/backups"
SSH=(ssh -i "$KEY" -o BatchMode=yes "$VM")

latest="$("${SSH[@]}" 'sudo sh -c "ls -1t /var/lib/tangent/backups/backup-*.db 2>/dev/null | head -n 1"')"
if [ -z "$latest" ]; then
  echo "No backup on the VM yet (the timer runs nightly; run 'sudo systemctl start tangent-backup' there to make one now)." >&2
  exit 1
fi
mkdir -p "$DEST"
name="$(basename "$latest")"
"${SSH[@]}" "sudo cat '$latest'" > "$DEST/$name.part"
mv "$DEST/$name.part" "$DEST/$name"
echo "saved $DEST/$name ($(wc -c < "$DEST/$name") bytes)"
