/**
 * Account session + progress sync engine (docs/ARCHITECTURE.md → "Sync").
 * React-free; `account.ts` wraps it in a hook.
 *
 * Network policy: anonymous learners send no progress and no identifier. The
 * only API calls without an account are the anonymous counts in lib/stats
 * (POST /api/stats, text/plain, no cookie), skipped under GPC, DNT or the
 * Settings switch. We remember a signed-in session with a small hint in
 * localStorage ("tangent.account": account, with `admin: true` for an admin
 * account so the account menu can offer the dashboard, last synced server
 * version + fingerprint). Only when that hint exists do we call GET /api/me on
 * start-up. A session cookie without a hint (someone cleared localStorage but
 * not cookies) simply looks signed out; signing in again fixes it. That trade
 * keeps every anonymous page view free of account calls.
 *
 * While signed in:
 * - local changes are pushed 3 s after they stop (PUT with the last known
 *   version; on 409 we merge the server copy and retry, max 3 times);
 * - on start-up, window focus and tab show (throttled to 60 s) we pull,
 *   merge and push back whatever the server is missing;
 * - network failures set status 'offline' and retry with exponential backoff
 *   (also immediately on the 'online' event); a 401 ends the session locally.
 */
import { FEATURES } from '../../config'
import { ApiError, api, parseAccount } from '../api'
import { AccountError, checkPassword, checkUsername, toAccountError } from './accountErrors'
import { progressFingerprint } from './fingerprint'
import { mergeProgress } from './merge'
import { readFirstVisit } from './preferences'
import { normalizeProgress, withFirstVisit } from './state'
import { parseJson, safeStorage } from './storage'
import { flushProgress, getProgress, replaceProgress, subscribeChanges } from './store'
import type { Account, ProgressState, SyncStatus } from './types'

export const ACCOUNT_HINT_KEY = 'tangent.account'
/**
 * Set when sign-out couldn't reach the server: the server still holds that
 * session, so the logout is retried on the next start-up or 'online' event
 * (meanwhile reports are sent without the cookie, see lib/reports.ts).
 */
export const PENDING_LOGOUT_KEY = 'tangent.account.logout'
export const PUSH_DEBOUNCE_MS = 3_000
export const PULL_THROTTLE_MS = 60_000
export const MAX_CONFLICT_RETRIES = 3
export const RETRY_BASE_MS = 5_000
export const RETRY_MAX_MS = 5 * 60_000
/** How long sign-out waits for a final upload before giving up on it. */
export const SIGN_OUT_FLUSH_MS = 4_000
/** How long a delete that got no answer waits for GET /api/me to learn whether the session is gone. */
export const DELETE_CHECK_TIMEOUT_MS = 5_000

type SyncKind = 'push' | 'pull'

interface AccountHint {
  account: Account
  /** server version we last synced with; null = never synced on this device */
  version: number | null
  /** fingerprint of the state at that version */
  syncedFp: string | null
  /** deviceId of the local state we synced (it changes when progress is reset) */
  deviceId: string | null
}

export interface AccountSnapshot {
  account: Account | null
  status: SyncStatus
  /** ms epoch of the last successful sync in this page session */
  lastSyncedAt: number | null
  /** false while a remembered session is still being checked with the server */
  ready: boolean
}

// ---------------------------------------------------------------------------
// Hint persistence
// ---------------------------------------------------------------------------

function readHint(): AccountHint | null {
  const raw = parseJson(safeStorage().get(ACCOUNT_HINT_KEY))
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  const account = parseAccount(r.account)
  if (!account) return null
  return {
    account,
    version: typeof r.version === 'number' && Number.isFinite(r.version) ? r.version : null,
    syncedFp: typeof r.syncedFp === 'string' ? r.syncedFp : null,
    deviceId: typeof r.deviceId === 'string' ? r.deviceId : null,
  }
}

function writeHint(hint: AccountHint): void {
  safeStorage().set(ACCOUNT_HINT_KEY, JSON.stringify(hint))
}

function clearHint(): void {
  safeStorage().remove(ACCOUNT_HINT_KEY)
}

// ---------------------------------------------------------------------------
// Snapshot (for useSyncExternalStore)
// ---------------------------------------------------------------------------

let snapshot: AccountSnapshot | null = null
const listeners = new Set<() => void>()

function initialSnapshot(): AccountSnapshot {
  const hint = readHint()
  return hint
    ? { account: hint.account, status: 'syncing', lastSyncedAt: null, ready: false }
    : { account: null, status: 'local-only', lastSyncedAt: null, ready: true }
}

export function getAccountSnapshot(): AccountSnapshot {
  snapshot ??= initialSnapshot()
  return snapshot
}

export function subscribeAccount(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function update(patch: Partial<AccountSnapshot>): void {
  const cur = getAccountSnapshot()
  const next = { ...cur, ...patch }
  if (next.account === cur.account && next.status === cur.status && next.lastSyncedAt === cur.lastSyncedAt && next.ready === cur.ready) return
  snapshot = next
  for (const l of [...listeners]) l()
}

// ---------------------------------------------------------------------------
// Engine state
// ---------------------------------------------------------------------------

let started = false
/** Bumped on every sign-in/out so late responses from an old session are ignored. */
let epoch = 0
let inflight: Promise<void> | null = null
let inflightEpoch = -1
let queued: SyncKind | null = null
let pushTimer: ReturnType<typeof setTimeout> | null = null
let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryDelay = 0
let lastPullAt = 0

function clearTimers(): void {
  if (pushTimer !== null) clearTimeout(pushTimer)
  if (retryTimer !== null) clearTimeout(retryTimer)
  pushTimer = null
  retryTimer = null
}

function endSessionLocally(): void {
  epoch += 1
  clearTimers()
  queued = null
  retryDelay = 0
  clearHint()
  update({ account: null, status: 'local-only', lastSyncedAt: null, ready: true })
}

/** Finish a sign-out that couldn't reach the server. Signing in again since also ends that session (server side). */
async function retryPendingLogout(): Promise<void> {
  const storage = safeStorage()
  if (storage.get(PENDING_LOGOUT_KEY) === null) return
  if (readHint()) {
    storage.remove(PENDING_LOGOUT_KEY)
    return
  }
  try {
    await api.logout()
    storage.remove(PENDING_LOGOUT_KEY)
  } catch (e) {
    // any answer from the server settles it; no answer: try again later
    if (e instanceof ApiError && !e.isNetwork) storage.remove(PENDING_LOGOUT_KEY)
  }
}

function beginSession(account: Account, hint: Omit<AccountHint, 'account'>): void {
  startAccountSync()
  safeStorage().remove(PENDING_LOGOUT_KEY)
  epoch += 1
  clearTimers()
  queued = null
  retryDelay = 0
  lastPullAt = 0
  writeHint({ account, ...hint })
  update({ account, status: 'syncing', lastSyncedAt: null, ready: true })
}

function scheduleRetry(): void {
  retryDelay = retryDelay === 0 ? RETRY_BASE_MS : Math.min(RETRY_MAX_MS, retryDelay * 2)
  if (retryTimer !== null) clearTimeout(retryTimer)
  const jittered = Math.round(retryDelay * (0.8 + Math.random() * 0.4))
  retryTimer = setTimeout(() => {
    retryTimer = null
    void runSync('pull')
  }, jittered)
}

function handleFailure(e: unknown, myEpoch: number): void {
  if (myEpoch !== epoch) return
  if (e instanceof ApiError && e.status === 401) {
    endSessionLocally()
    return
  }
  update({ status: e instanceof ApiError && e.isNetwork ? 'offline' : 'error', ready: true })
  scheduleRetry()
}

function succeed(version: number, fp: string, deviceId: string): void {
  const hint = readHint()
  if (hint) writeHint({ ...hint, version, syncedFp: fp, deviceId })
  retryDelay = 0
  // a successful upload proves the server had nothing newer, so it counts as a fresh pull
  lastPullAt = Date.now()
  update({ status: 'synced', lastSyncedAt: Date.now(), ready: true })
}

// ---------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------

async function syncOnce(kind: SyncKind, myEpoch: number): Promise<void> {
  const hint = readHint()
  if (!hint) return
  if (retryTimer !== null) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  update({ status: 'syncing' })
  try {
    flushProgress()
    // Uploading without looking only makes sense if our last sync is from this very state lineage.
    const fastPush = kind === 'push' && hint.version !== null && hint.deviceId === getProgress().deviceId
    let remote: ProgressState | null = null
    let version: number
    let serverUnchanged: boolean
    if (fastPush && hint.version !== null) {
      version = hint.version
      serverUnchanged = true
    } else {
      lastPullAt = Date.now()
      const res = await api.getProgress()
      if (myEpoch !== epoch) return
      remote = normalizeProgress(res.state)
      version = res.version
      serverUnchanged = res.version === hint.version
    }

    for (let round = 0; round <= MAX_CONFLICT_RETRIES; round++) {
      flushProgress()
      const local = getProgress()
      // If the server hasn't moved since we last synced and this device wasn't reset,
      // local already contains everything the server has.
      const superset = serverUnchanged && hint.deviceId === local.deviceId
      let upload = local
      if (!superset && remote) upload = mergeProgress(local, remote)
      // this browser's first visit goes with the progress (the earliest is kept), so the Days active
      // calendar starts on the same day on every device signed into the account
      upload = withFirstVisit(upload, readFirstVisit())
      if (progressFingerprint(upload) !== progressFingerprint(local) || upload.firstVisit !== local.firstVisit) {
        replaceProgress(upload)
        // What this device holds now goes up and is fingerprinted: replaceProgress reads a set saved
        // the old way (in the server copy, or from a device still running an older version) the new
        // way (store.ts settleBonusAnswers), so the merge as made may differ from it. Uploading the
        // merge would leave the old copy on the server, and the fingerprints would never match.
        upload = getProgress()
      }
      const fp = progressFingerprint(upload)
      const serverFp = superset ? hint.syncedFp : remote ? progressFingerprint(remote) : null
      if (fp === serverFp) {
        succeed(version, fp, upload.deviceId)
        return
      }
      const res = await api.putProgress(upload, version)
      if (myEpoch !== epoch) return
      if (res.status === 'ok') {
        succeed(res.version, fp, upload.deviceId)
        return
      }
      remote = normalizeProgress(res.state)
      version = res.version
      serverUnchanged = false
    }
    throw new Error('sync: gave up after repeated conflicts')
  } catch (e) {
    handleFailure(e, myEpoch)
  }
}

/** Runs one sync at a time; requests made meanwhile are coalesced into one follow-up run (pull wins). */
function runSync(kind: SyncKind): Promise<void> {
  if (!readHint()) return Promise.resolve()
  if (inflight) {
    if (inflightEpoch !== epoch) return inflight.then(() => runSync(kind))
    queued = queued === 'pull' || kind === 'pull' ? 'pull' : 'push'
    return inflight
  }
  const myEpoch = epoch
  inflightEpoch = myEpoch
  inflight = (async () => {
    let next: SyncKind | null = kind
    while (next !== null && myEpoch === epoch) {
      queued = null
      await syncOnce(next, myEpoch)
      next = queued
    }
  })().finally(() => {
    inflight = null
  })
  return inflight
}

function schedulePush(): void {
  if (retryTimer !== null) return // the pending retry will carry these changes
  if (pushTimer !== null) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    pushTimer = null
    void runSync('push')
  }, PUSH_DEBOUNCE_MS)
}

function maybePull(): void {
  if (!getAccountSnapshot().account) return
  if (Date.now() - lastPullAt < PULL_THROTTLE_MS) return
  void runSync('pull')
}

async function verifySession(): Promise<void> {
  const myEpoch = epoch
  try {
    const account = await api.me()
    if (myEpoch !== epoch) return
    if (!account) {
      endSessionLocally()
      return
    }
    const hint = readHint()
    if (hint) writeHint({ ...hint, account })
    update({ account, ready: true })
    await runSync('pull')
  } catch (e) {
    handleFailure(e, myEpoch)
  }
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------

function onHintStorage(e: StorageEvent): void {
  if (e.key !== null && e.key !== ACCOUNT_HINT_KEY) return
  const hint = readHint()
  const cur = getAccountSnapshot()
  if (!hint) {
    if (cur.account) endSessionLocally()
    return
  }
  if (!cur.account || cur.account.username !== hint.account.username) {
    // signed in from another tab; that tab did the sync
    epoch += 1
    clearTimers()
    update({ account: hint.account, status: 'synced', ready: true })
  } else if (cur.account.admin !== hint.account.admin) {
    // the same session, checked again in another tab (GET /api/me), and its admin flag changed
    update({ account: hint.account })
  }
}

function onOnline(): void {
  void retryPendingLogout()
  const { account, status } = getAccountSnapshot()
  if (!account || (status !== 'offline' && status !== 'error')) return
  if (retryTimer !== null) clearTimeout(retryTimer)
  retryTimer = null
  void runSync('pull')
}

/**
 * Start the engine (idempotent). `useAccount` calls it; the app may also call
 * it once at boot. Makes no request unless a signed-in session is remembered.
 */
export function startAccountSync(): void {
  if (started || !FEATURES.accounts) return
  started = true
  subscribeChanges((source) => {
    // only this tab's own edits; other tabs push their own, and 'replace' is us
    if (source === 'local' && getAccountSnapshot().account) schedulePush()
  })
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('focus', maybePull)
    window.addEventListener('online', onOnline)
    window.addEventListener('storage', onHintStorage)
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') maybePull()
    })
  }
  if (readHint()) void verifySession()
  else void retryPendingLogout()
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/** Create an account and upload this device's progress to it. Throws AccountError. */
export async function signUp(username: string, password: string): Promise<void> {
  const invalid = checkUsername(username) ?? checkPassword(password, 'signup')
  if (invalid) throw new AccountError(invalid)
  let account: Account
  try {
    account = await api.signup(username.trim(), password)
  } catch (e) {
    // The sign-up limits are per hour (server/auth.ts), not the few minutes of a sign-in lockout.
    if (e instanceof ApiError && e.status === 429) throw new AccountError('signup_rate_limited')
    throw toAccountError(e)
  }
  flushProgress()
  beginSession(account, { version: 0, syncedFp: null, deviceId: getProgress().deviceId })
  await runSync('push')
}

/** Sign in, merge this device's progress with the account's, and keep them in sync. Throws AccountError. */
export async function signIn(username: string, password: string): Promise<void> {
  const invalid = checkUsername(username) ?? checkPassword(password, 'signin')
  if (invalid) throw new AccountError(invalid)
  let account: Account
  try {
    account = await api.login(username.trim(), password)
  } catch (e) {
    throw toAccountError(e)
  }
  beginSession(account, { version: null, syncedFp: null, deviceId: null })
  await runSync('pull')
}

/** One upload now, waited for at most SIGN_OUT_FLUSH_MS (it carries on after that, unless the session ends). */
async function uploadBriefly(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const giveUp = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, SIGN_OUT_FLUSH_MS)
  })
  await Promise.race([runSync('push'), giveUp])
  clearTimeout(timer)
}

/**
 * The account holds everything on this device: the last sync that came back was of this very
 * progress (same fingerprint, same device lineage). Video seconds still buffered are left out: the
 * sign-out's own upload carries them.
 */
function accountHasThisDevice(hint: AccountHint): boolean {
  const local = getProgress()
  return hint.version !== null && hint.syncedFp !== null && hint.deviceId === local.deviceId && hint.syncedFp === progressFingerprint(local)
}

/**
 * What the final upload before a sign-out found (uploadBeforeSignOut):
 * - 'synced': the account holds everything on this device;
 * - 'unsynced': it didn't get there (offline, a server error, or no answer in time) and the session
 *   is still on. Signing out then keeps that progress on this device, and the next sign-in here
 *   merges it into the account (signIn);
 * - 'signed-out': nobody is signed in any more (the session ended meanwhile, or never was).
 */
export type FinalUpload = 'synced' | 'unsynced' | 'signed-out'

/**
 * Sign-out's first step, so the site can ask before going ahead: one last upload of this device's
 * progress, waited for at most SIGN_OUT_FLUSH_MS. Signs nobody out; never throws. A failed upload is
 * retried as usual (the 'online' event, the backoff), so staying signed in still syncs it later.
 */
export async function uploadBeforeSignOut(): Promise<FinalUpload> {
  if (!readHint()) return 'signed-out'
  await uploadBriefly()
  const hint = readHint()
  if (!hint) return 'signed-out'
  return accountHasThisDevice(hint) ? 'synced' : 'unsynced'
}

/**
 * Sign out. Progress stays on this device; we try one last upload first (briefly). The site's Sign
 * out buttons call uploadBeforeSignOut first and ask when it says 'unsynced'
 * (components/account/useSignOutFlow.ts).
 */
export async function signOut(): Promise<void> {
  if (readHint()) await uploadBriefly()
  endSessionLocally()
  try {
    await api.logout()
    safeStorage().remove(PENDING_LOGOUT_KEY)
  } catch (e) {
    // Locally we're signed out already. If the server never heard, it still holds the session:
    // remember to end it there as soon as we can (start-up or 'online').
    if (!(e instanceof ApiError) || e.isNetwork) safeStorage().set(PENDING_LOGOUT_KEY, '1')
  }
}

/**
 * Change the signed-in account's password (current + new, 6 to 200
 * characters; no email involved). Progress and the session are unaffected.
 * Throws AccountError with `field` 'current' or 'password' when it belongs
 * to one of the boxes.
 */
export async function changePassword(current: string, next: string): Promise<void> {
  if (!getAccountSnapshot().account) throw new AccountError('not_signed_in')
  if (current === '') throw new AccountError('missing_current_password')
  const invalid = checkPassword(next, 'signup')
  if (invalid) throw new AccountError(invalid)
  if (next === current) throw new AccountError('same_password')
  try {
    await api.changePassword(current, next)
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.code === 'bad_credentials') throw new AccountError('wrong_current_password')
      if (e.status === 404) throw new AccountError('not_available')
      if (e.status === 401 && e.code === 'too_many_tries') {
        // the server signed this session out after too many wrong current passwords
        endSessionLocally()
        throw new AccountError('password_tries_signed_out')
      }
      if (e.status === 401) {
        endSessionLocally()
        throw new AccountError('not_signed_in')
      }
    }
    throw toAccountError(e)
  }
}

/**
 * Delete the signed-in account on the server (POST /api/auth/delete-account, needs the password).
 * On success this browser ends the session exactly like signOut's local part (hint cleared, sync
 * stopped, pending pushes cancelled) and KEEPS its progress; the server already cleared the cookie.
 * On failure nothing changes, except when the server has no session any more: then neither do we.
 * No answer at all (offline, a dropped connection, a timeout) can still mean the server deleted the
 * account, so it says it couldn't tell; it asks GET /api/me and, if the session is gone, signs out
 * here too (delete_unknown_signed_out). Throws AccountError: missing_password / wrong_password
 * (field 'password'), rate_limited, admin_account, delete_unknown, delete_unknown_signed_out,
 * delete_not_signed_in, delete_not_available, or another code.
 */
export async function deleteAccount(password: string): Promise<void> {
  if (!getAccountSnapshot().account) throw new AccountError('delete_not_signed_in')
  if (password === '') throw new AccountError('missing_password')
  // A sign-in or sign-out (here or in another tab) while we wait has already replaced this session.
  const myEpoch = epoch
  try {
    await api.deleteAccount(password)
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.isNetwork) {
        // A deleted account takes its sessions with it, so a 401 here means it may be gone.
        const sessionGone = await api.me(DELETE_CHECK_TIMEOUT_MS).then(
          (account) => account === null,
          () => false,
        )
        if (!sessionGone) throw new AccountError('delete_unknown')
        if (myEpoch === epoch) endSessionLocally()
        throw new AccountError('delete_unknown_signed_out')
      }
      if (e.code === 'bad_credentials') throw new AccountError('wrong_password')
      if (e.code === 'admin_account') throw new AccountError('admin_account')
      if (e.status === 429) throw new AccountError('rate_limited')
      if (e.status === 404) throw new AccountError('delete_not_available')
      if (e.status === 401) {
        if (myEpoch === epoch) endSessionLocally()
        throw new AccountError('delete_not_signed_in')
      }
    }
    throw toAccountError(e)
  }
  if (myEpoch === epoch) endSessionLocally()
}

/** Pull + merge + push right now (the "Sync now" button). */
export function syncNow(): Promise<void> {
  return runSync('pull')
}

/**
 * Ask the server again whether the remembered session is still valid (GET /api/me), as on
 * start-up: an ended session signs out here, a valid one refreshes the account (its admin flag)
 * and pulls. The admin dashboard calls it when one of its own calls answers 401. No-op signed out.
 */
export function recheckSession(): Promise<void> {
  if (!FEATURES.accounts || !readHint()) return Promise.resolve()
  return verifySession()
}

/**
 * The server's admin gate (GET /api/admin/me) answered for the signed-in `username`: the account's
 * admin flag follows it here and in the saved hint, so the account menu's "Admin dashboard" item
 * comes or goes without waiting for the next GET /api/me (a page load). No request; a no-op for
 * another account, nobody signed in, or a flag that already matches.
 */
export function setAccountAdmin(username: string, admin: boolean): void {
  const cur = getAccountSnapshot().account
  if (!cur || cur.username.toLowerCase() !== username.toLowerCase() || (cur.admin === true) === admin) return
  const account: Account = { username: cur.username, createdAt: cur.createdAt }
  if (admin) account.admin = true
  const hint = readHint()
  if (hint && hint.account.username === cur.username) writeHint({ ...hint, account })
  update({ account })
}
