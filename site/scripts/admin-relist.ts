/**
 * Give an account that signed up AFTER its name went on ADMIN_USERNAMES admin access: forget when the
 * name was first listed, so the next server start lists it afresh (the account is then older than the
 * listing). Check first that the account really belongs to that person.
 *
 *   DB_PATH=/var/lib/tangent/tangent.db npx tsx scripts/admin-relist.ts <username>
 *
 * Then restart the server. It changes nothing for a name that has no account.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const dbPath = resolve(process.env.DB_PATH ?? 'data/tangent.db')
const name = (process.argv[2] ?? '').trim().toLowerCase()

if (!/^[a-z0-9_.-]{3,24}$/.test(name)) {
  console.error('Usage: npx tsx scripts/admin-relist.ts <username>')
  process.exit(2)
}
if (!existsSync(dbPath)) {
  console.error(`No database at ${dbPath}`)
  process.exit(1)
}

const db = new DatabaseSync(dbPath)
try {
  const user = db.prepare('SELECT created_at FROM users WHERE username = ? COLLATE NOCASE').get(name)
  if (!user) {
    console.error(`${name} has no account yet: sign up first, then run this again.`)
    process.exit(1)
  }
  const made = new Date(Number(user.created_at)).toISOString().slice(0, 16).replace('T', ' ')
  const gone = db.prepare('DELETE FROM admin_names WHERE name = ?').run(name).changes
  console.log(
    gone
      ? `${name} (account made ${made} UTC) will be an admin after the restart, if it is still on ADMIN_USERNAMES.`
      : `${name} was not listed yet; nothing to change. Add it to ADMIN_USERNAMES and restart.`,
  )
} finally {
  db.close()
}
