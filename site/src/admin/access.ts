/**
 * Who may see the dashboard on the site's /admin page (src/pages/AdminPage.tsx). The page uses the
 * site's own sign-in: the account menu's session (lib/progress/sync.ts) says who is signed in, and
 * GET /api/admin/me (the server's admin gate) says whether that account is an admin. The account's
 * `admin` flag from GET /api/me only decides whether the account menu offers the page.
 */
import { ApiError } from '../lib/api'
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
  if (!ready) return { kind: 'checking' }
  if (!account) return { kind: 'signed-out' }
  if (access.kind === 'not-admin') return { kind: 'not-admin', username: account.username }
  return access
}
