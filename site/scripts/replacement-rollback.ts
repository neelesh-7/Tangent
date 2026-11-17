/**
 * After a replacement's commit was reverted (docs/REUPLOAD.md, "Rolling back"): mark its job rolled back
 * (published, or failed after its push, to rejected), so the next replacement of that lesson starts from
 * the video that plays again. Only the newest replacement of a lesson can be rolled back, newest first.
 *
 *   sudo -u tangent DB_PATH=/var/lib/tangent/tangent.db node_modules/.bin/tsx scripts/replacement-rollback.ts <jobId>
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { rollBackReplacement } from '../server/admin.ts'
import { openDb } from '../server/db.ts'

const dbPath = resolve(process.env.DB_PATH ?? 'data/tangent.db')
const jobId = (process.argv[2] ?? '').trim()
// openDb would create an empty database at a wrong path
if (!existsSync(dbPath)) {
  console.error(`No database at ${dbPath}`)
  process.exit(1)
}
const db = openDb(dbPath)
try {
  const result = rollBackReplacement(db, jobId, Date.now())
  if (result === 'rolled_back') console.log(`job ${jobId}: rolled back; the lesson's previous video counts as live again`)
  else {
    console.error(result === 'not_a_replacement' ? `${jobId} is not a replacement job` : `job ${jobId} has not gone live`)
    process.exitCode = 1
  }
} finally {
  db.close()
}
