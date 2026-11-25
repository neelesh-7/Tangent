/**
 * Who may see the dashboard on the site's /admin page (src/pages/AdminPage.tsx). The page uses the
 * site's own sign-in: the account menu's session (lib/progress/sync.ts) says who is signed in, and
 * GET /api/admin/me (the server's admin gate) says whether that account is an admin. The account's
 * `admin` flag from GET /api/me only decides whether the account menu offers the page.
 *
 * Also the API host's own build's check (checkHostAuth, AdminApp.tsx), and what both hosts do when
 * the session ends while the dashboard is in use (heldOutcome, adminPageView): its pages stay
 * mounted under a sign-in prompt, so whatever was typed and not saved survives.
 */
import { ApiError, api } from '../lib/api'
import type { Account } from '../lib/progress/types'
import { adminApi, errorText } from './adminApi'

/** What the admin API said about the signed-in account. */
export type AdminAccess =
  | { kind: 'checking' }
  | { kind: 'ready'; username: string }
  /** 403 forbidden: signed in, but not an admin */
  | { kind: 'not-admin' }
  /** 404: ADMIN_USERNAMES is empty on the server */
  | { kind: 'off' }
  /** 401: the session ended (signed out elsewhere, expired) */
  | { kind: 'session-ended' }
  | { kind: 'error'; message: string }

/** Asks GET /api/admin/me. Never throws. */
export async function checkAdminAccess(): Promise<AdminAccess> {
  try {
    const me = await adminApi.me()
    return { kind: 'ready', username: me.username }
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) return { kind: 'session-ended' }
      if (err.status === 404) return { kind: 'off' }
      if (err.status === 403 && err.code !== 'cross_site_request') return { kind: 'not-admin' }
    }
    return { kind: 'error', message: errorText(err) }
  }
}

/** What the /admin page shows. */
export type AdminPageState =
  /** a build without accounts (the static site with no API host): no dashboard either */
  | { kind: 'no-accounts' }
  | { kind: 'checking' }
  | { kind: 'signed-out' }
  | { kind: 'not-admin'; username: string }
  | { kind: 'off' }
  | { kind: 'session-ended' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; username: string }

export interface AdminPageInput {
  /** FEATURES.accounts */
  accounts: boolean
  /** the site's signed-in account (useAccount) */
  account: Account | null
  /** false while a remembered session is still being checked with GET /api/me */
  ready: boolean
  /** the admin API's answer for that account */
  access: AdminAccess
}

export function adminPageState({ accounts, account, ready, access }: AdminPageInput): AdminPageState {
  if (!accounts) return { kind: 'no-accounts' }
  if (!account) return ready ? { kind: 'signed-out' } : { kind: 'checking' }
  // GET /api/admin/me runs alongside the site's own check of a remembered session (GET /api/me,
  // `ready`), so a host that doesn't answer costs one wait, not two back to back. The admin gate's
  // answer settles it, except a 401: that waits for the site's check, which then signs out here
  if (!ready && (access.kind === 'checking' || access.kind === 'session-ended')) return { kind: 'checking' }
  if (access.kind === 'not-admin') return { kind: 'not-admin', username: account.username }
  return access
}

/** Usernames are case-insensitive: the server keys accounts by the lower-cased name. */
export function sameUsername(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

/** The answers both hosts can have about the signed-in account (AdminPageState covers them all). */
type AccessAnswer = Exclude<AdminPageState, { kind: 'no-accounts' }>

/**
 * The session ended while the dashboard showed `held`'s pages, which stay mounted under a sign-in
 * prompt so unsaved edits survive. What an answer about who is signed in now (`signedIn`, null for
 * nobody or not known) means for them:
 * - 'resume': the same admin passed the admin gate again, so the prompt closes and the pages carry on;
 * - 'prompt': still signed out, or not settled yet (checking, no answer), so the prompt stays;
 * - 'fallback': another account, not an admin any more, or the dashboard turned off: the usual gates.
 */
export function heldOutcome(answer: AccessAnswer, signedIn: string | null, held: string): 'resume' | 'prompt' | 'fallback' {
  if (answer.kind === 'ready') return sameUsername(answer.username, held) ? 'resume' : 'fallback'
  if (signedIn !== null && !sameUsername(signedIn, held)) return 'fallback'
  if (answer.kind === 'signed-out' || answer.kind === 'session-ended' || answer.kind === 'checking' || answer.kind === 'error') return 'prompt'
  return 'fallback'
}

/** What the sign-in prompt over a held dashboard shows: the sign-in form, a spinner, or an error to retry. */
export type AdminPrompt = { kind: 'signed-out' } | { kind: 'checking' } | { kind: 'error'; message: string }

/** What /admin shows: a gate, or the dashboard for `username` (with the sign-in prompt over it, or not). */
export type AdminPageView =
  | { kind: 'gate'; state: Exclude<AdminPageState, { kind: 'ready' }> }
  | { kind: 'dashboard'; username: string; prompt: AdminPrompt | null }

/**
 * The /admin page's view from its state, who is signed in on the site (`signedIn`) and `held`: the
 * admin whose dashboard was showing, or null. The page keeps `held` at the dashboard's username
 * while it shows, and lets it go on an explicit sign-out (the sign-in gate shows then, as before).
 */
export function adminPageView(state: AdminPageState, signedIn: string | null, held: string | null): AdminPageView {
  if (held !== null && state.kind !== 'no-accounts' && heldOutcome(state, signedIn, held) === 'prompt') {
    const prompt: AdminPrompt =
      state.kind === 'checking' ? { kind: 'checking' } : state.kind === 'error' ? { kind: 'error', message: state.message } : { kind: 'signed-out' }
    return { kind: 'dashboard', username: held, prompt }
  }
  if (state.kind === 'ready') return { kind: 'dashboard', username: state.username, prompt: null }
  return { kind: 'gate', state }
}

/** What the API host's own build shows (AdminApp.tsx), from checkHostAuth. */
export type HostAuth =
  | { kind: 'checking' }
  | { kind: 'signed-out' }
  | { kind: 'not-admin'; username: string }
  | { kind: 'off' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; username: string }

/**
 * The API host's own build: who is signed in (GET /api/me) and the admin gate's answer (GET
 * /api/admin/me), asked together so a host that doesn't answer costs one wait, not two back to
 * back. The gate's answer counts only once GET /api/me reports an account. Never throws.
 */
export async function checkHostAuth(): Promise<HostAuth> {
  const gate = adminApi.me().then(
    (me) => ({ ok: true as const, me }),
    (err: unknown) => ({ ok: false as const, err }),
  )
  try {
    const account = await api.me()
    if (!account) return { kind: 'signed-out' }
    const answer = await gate
    if (answer.ok) return { kind: 'ready', username: answer.me.username }
    const { err } = answer
    if (err instanceof ApiError) {
      if (err.status === 401) return { kind: 'signed-out' }
      if (err.status === 404) return { kind: 'off' }
      if (err.status === 403 && err.code !== 'cross_site_request') return { kind: 'not-admin', username: account.username }
    }
    return { kind: 'error', message: errorText(err) }
  } catch (err) {
    return { kind: 'error', message: errorText(err) }
  }
}
