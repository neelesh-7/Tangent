/**
 * Checks the site's sign-out controls run before signing out, and what to do once a sign-out goes
 * ahead. Code the site loads only on some pages registers them when it loads, so the site bundle
 * never imports it: the admin dashboard's upload (src/admin/currentUpload.ts) asks first while it
 * runs, then pauses it and clears its "Uploaded" notice, even when the admin signs out from a page
 * of the site (the upload carries on there after View site).
 */

/** Returns false to stay signed in (it may ask the user first). */
export type SignOutGuard = () => boolean

interface Entry {
  readonly check: SignOutGuard
  readonly signingOut: (() => void) | undefined
}

const entries = new Set<Entry>()

/**
 * Adds a check, and what to do once a sign-out goes ahead (`signingOut`: it runs only when every
 * check agreed, so nothing changes for a user who chose to stay signed in). Returns a function
 * that removes both.
 */
export function addSignOutGuard(guard: SignOutGuard, signingOut?: () => void): () => void {
  const entry: Entry = { check: guard, signingOut }
  entries.add(entry)
  return () => {
    entries.delete(entry)
  }
}

/**
 * Call it right before signing out. True when signing out may go ahead: every check agreed (true
 * with none registered), and then every `signingOut` has run. Stops at the first no, and then runs
 * none of them.
 */
export function canSignOut(): boolean {
  const all = [...entries]
  for (const entry of all) if (!entry.check()) return false
  for (const entry of all) entry.signingOut?.()
  return true
}
