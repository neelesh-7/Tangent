/**
 * Give an account that signed up AFTER its name went on ADMIN_USERNAMES admin access: forget when the
 * name was first listed, so the next server start lists it afresh (the account is then older than the
 * listing). First have the person confirm they made that account (they sign in to it themselves).
 *
 *   DB_PATH=/var/lib/tangent/tangent.db npx tsx scripts/admin-relist.ts <username>
 *
 * Then restart the server. It changes nothing for a name that has no account.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { relistAdminName } from '../server/admin.ts'
import { openDb } from '../server/db.ts'

const dbPath = resolve(process.env.DB_PATH ?? 'data/tangent.db')
const name = (process.argv[2] ?? '').trim().toLowerCase()

if (!/^[a-z0-9_.-]{3,24}$/.test(name)) {
  console.error('Usage: npx tsx scripts/admin-relist.ts <username>')
  process.exit(2)
}
// openDb would create an empty database at a wrong path
if (!existsSync(dbPath)) {
  console.error(`No database at ${dbPath}`)
  process.exit(1)
}

const db = openDb(dbPath)
try {
  const result = relistAdminName(db, name)
  if (result === 'no_account') {
    console.error(`${name} has no account yet: sign up first, then run this again.`)
    process.exitCode = 1
  } else {
    console.log(
      result === 'relisted'
        ? `${name} will be an admin after the restart, if it is still on ADMIN_USERNAMES.`
        : `${name} was not listed yet; nothing to change. Add it to ADMIN_USERNAMES and restart.`,
    )
  }
} finally {
  db.close()
}
