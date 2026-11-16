/**
 * Back up the server database with VACUUM INTO (a consistent copy, safe while the server runs),
 * then keep only the newest BACKUP_KEEP copies.
 *
 *   DB_PATH=/var/lib/tangent/tangent.db BACKUP_DIR=/var/lib/tangent/backups npx tsx scripts/backup-db.ts
 *
 * On the Oracle VM a systemd timer runs it nightly (ops/oracle-vm/tangent-backup.timer). Run it by hand
 * before any deploy that changes the schema: sudo systemctl start tangent-backup
 */
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const dbPath = resolve(process.env.DB_PATH ?? 'data/tangent.db')
const dir = resolve(process.env.BACKUP_DIR ?? 'data/backups')
const keep = Math.max(1, Math.trunc(Number(process.env.BACKUP_KEEP ?? 14)) || 14)

if (!existsSync(dbPath)) {
  console.error(`No database at ${dbPath}`)
  process.exit(1)
}
mkdirSync(dir, { recursive: true, mode: 0o700 })

const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const out = join(dir, `backup-${stamp}.db`)
const db = new DatabaseSync(dbPath)
try {
  db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`)
} finally {
  db.close()
}

const old = readdirSync(dir)
  .filter((f) => /^backup-.+\.db$/.test(f))
  .sort()
  .reverse()
  .slice(keep)
for (const f of old) unlinkSync(join(dir, f))

console.log(`backed up to ${out}${old.length ? `, removed ${old.length} old backup(s)` : ''}`)
