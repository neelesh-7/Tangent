/**
 * Checks the site's sign-out controls run before signing out. Code the site loads only on some
 * pages registers one when it loads, so the site bundle never imports it: the admin dashboard's
 * upload (src/admin/currentUpload.ts) asks first while it runs and pauses it, even when the admin
 * signs out from a page of the site (the upload carries on there after View site).
 */

/** Returns false to stay signed in (it may ask the user first). */
export type SignOutGuard = () => boolean

const guards = new Set<SignOutGuard>()

/** Adds a check; returns a function that removes it. */
export function addSignOutGuard(guard: SignOutGuard): () => void {
  guards.add(guard)
  return () => {
    guards.delete(guard)
  }
}

/** True when signing out may go ahead: every check agreed (true with none registered). Stops at the first no. */
export function canSignOut(): boolean {
  for (const guard of [...guards]) if (!guard()) return false
  return true
}
