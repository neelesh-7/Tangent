/**
 * Optional accounts: username + password, cookie session (tg_session).
 * Session tokens are 32 random bytes (base64url); only sha256(token) is stored.
 * The sign-up and sign-in limits key on a daily-rotating HMAC of the IP (reports.ts
 * createIpHasher), so no IP address is kept, not even in memory.
 */
import express from 'express'
import type { Request, RequestHandler, Response, Router } from 'express'
import { createHash, randomBytes } from 'node:crypto'
import type { ServerMetric } from '../src/lib/stats/contract.ts'
import type { Db, UserRecord } from './db.ts'
import { clientIp, jsonBody, sendError } from './http.ts'
import { dummyVerify, hashPassword, verifyPassword, warmUpDummyHash } from './password.ts'
import { RateLimiter } from './rateLimit.ts'
import { createIpHasher, ipLockout, type IpKeys } from './reports.ts'

export const SESSION_COOKIE = 'tg_session'
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
/** A session is re-extended (and the cookie re-issued) once it is more than a day old. */
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/
export const PASSWORD_MIN = 6
export const PASSWORD_MAX = 200

const LOGIN_FAILURE_LIMIT = 10
const LOGIN_WINDOW_MS = 10 * 60 * 1000
const SIGNUP_WINDOW_MS = 60 * 60 * 1000
/**
 * Change-password attempts per *session* per window. Counted per session, not
 * per account, so another session (a cookie left on a shared PC, or a stolen
 * one) can't lock the owner out of changing the password: the one way to
 * sign every other session out. A session that uses up its tries is signed out.
 * Delete-account password tries count against the same per-session budget.
 */
export const PASSWORD_CHANGE_LIMIT = 10
const PASSWORD_CHANGE_WINDOW_MS = 10 * 60 * 1000

export interface SessionUser {
  id: number
  username: string
  createdAt: number
  tokenHash: string
}

export interface AuthOptions {
  db: Db
  secureCookies: boolean
  /** sign-ups allowed per IP per hour (each counted once past the checks, before its account is made) */
  signupLimitPerHour: number
  /** sign-ups allowed per hour from everyone together, counted the same way (a ceiling on storage growth during a flood) */
  signupGlobalLimitPerHour?: number
  now?: () => number
  /**
   * A sign-up, sign-in or failed sign-in happened (the anonymous counts, stats.ts). Carries no
   * username or IP; anything it throws is ignored.
   */
  onEvent?: (metric: ServerMetric) => void
  /**
   * True for a username on ADMIN_USERNAMES (compare lower-cased). Such an account can't be deleted
   * from the site (409 admin_account): the name comes off the list first, so nobody locks the
   * dashboard by mistake or frees a listed name. Default: no name is an admin.
   */
  isAdminName?: (username: string) => boolean
  /**
   * True for an account that passes the admin gate (admin.ts AdminAccess.isAdmin: listed, and made
   * before its name was first listed). Such an account's answers (GET /me, sign-in, change-password)
   * carry `account.admin: true`, so the site can offer the dashboard; everyone else's leave `admin`
   * out. Nothing about other accounts or the list is ever sent. Default: nobody.
   */
  isAdmin?: (user: { username: string; createdAt: number }) => boolean
}

/** Default ceiling on sign-ups per hour across all IPs. */
export const DEFAULT_SIGNUP_GLOBAL_LIMIT = 1_000
const GLOBAL_KEY = '*'

export interface Auth {
  /** Reads tg_session, attaches the signed-in user, slides the expiry. Mount before `router`. */
  session: RequestHandler
  /** /auth/signup, /auth/login, /auth/logout, /auth/change-password, /auth/delete-account, /me (mount under /api). */
  router: Router
  /** 401 unless signed in. */
  requireUser: RequestHandler
  currentUser(req: Request): SessionUser | undefined
  dispose(): void
}

export function isValidUsername(username: string): boolean {
  return USERNAME_RE.test(username)
}

/** Length in code points, so emoji and accented characters count as one. */
export function isValidPassword(password: string): boolean {
  if (password.length > PASSWORD_MAX * 2) return false
  const len = [...password].length
  return len >= PASSWORD_MIN && len <= PASSWORD_MAX
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** 429 rate_limited, with Retry-After: the seconds until the limit lets the next try through. */
function tooMany(res: Response, retryInMs: number): void {
  res.setHeader('Retry-After', String(Math.max(1, Math.ceil(retryInMs / 1000))))
  sendError(res, 429, 'rate_limited')
}

function field(body: unknown, key: string): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const value: unknown = (body as Record<string, unknown>)[key]
  return typeof value === 'string' ? value : undefined
}

export interface AccountJson {
  username: string
  createdAt: number
  /** present (and true) only for an admin: AuthOptions.isAdmin */
  admin?: true
}

export function createAuth(opts: AuthOptions): Auth {
  const { db, secureCookies } = opts
  const now = opts.now ?? Date.now
  const users = new WeakMap<Request, SessionUser>()
  const loginFailures = new RateLimiter({ limit: LOGIN_FAILURE_LIMIT, windowMs: LOGIN_WINDOW_MS, now })
  const signups = new RateLimiter({ limit: opts.signupLimitPerHour, windowMs: SIGNUP_WINDOW_MS, now })
  const allSignups = new RateLimiter({ limit: opts.signupGlobalLimitPerHour ?? DEFAULT_SIGNUP_GLOBAL_LIMIT, windowMs: SIGNUP_WINDOW_MS, now })
  const passwordChanges = new RateLimiter({ limit: PASSWORD_CHANGE_LIMIT, windowMs: PASSWORD_CHANGE_WINDOW_MS, now })
  const ipHasher = createIpHasher(now)
  const isAdminName = opts.isAdminName ?? (() => false)
  const isAdmin = opts.isAdmin ?? (() => false)
  /** The account as every route answers it; `admin` only for an admin, so other answers stay as they were. */
  const account = (user: { username: string; createdAt: number }): AccountJson =>
    isAdmin(user) ? { username: user.username, createdAt: user.createdAt, admin: true } : { username: user.username, createdAt: user.createdAt }
  /**
   * One statement, and only while this session still exists: a session signed out meanwhile (a
   * password change elsewhere, a parallel delete) deletes nothing, and neither does a reused id.
   * PRAGMA foreign_keys is on, so sessions, progress and account_facts go with the row, and
   * reports, uploads and lesson_jobs keep theirs with a NULL user (db.ts schema).
   */
  const deleteUserStmt = db.sqlite.prepare('DELETE FROM users WHERE id = ? AND id IN (SELECT user_id FROM sessions WHERE token_hash = ?)')
  const emit = (metric: ServerMetric) => {
    try {
      opts.onEvent?.(metric)
    } catch {
      // counting must never break a sign-in
    }
  }
  /**
   * Today's IP key (to record new hits under) and yesterday's (counted too, by ipLockout, so a
   * limit holds across 00:00 UTC), each with `suffix`.
   */
  const limiterKeys = (req: Request, suffix = ''): IpKeys => {
    const { current, previous } = ipHasher.keys(clientIp(req))
    return { current: current + suffix, previous: previous === undefined ? undefined : previous + suffix }
  }

  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: secureCookies, path: '/' } as const
  warmUpDummyHash()

  function readToken(req: Request): string | undefined {
    const cookies: unknown = req.cookies
    const token = field(cookies, SESSION_COOKIE)
    return token !== undefined && TOKEN_RE.test(token) ? token : undefined
  }

  function setSessionCookie(res: Response, token: string): void {
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS })
  }

  function clearSessionCookie(res: Response): void {
    res.clearCookie(SESSION_COOKIE, cookieOptions)
  }

  /** Ends any session the request already carries, then starts a fresh one for `user`. */
  function startSession(req: Request, res: Response, user: UserRecord): void {
    const previous = readToken(req)
    if (previous) db.deleteSession(hashToken(previous))
    const token = randomBytes(32).toString('base64url')
    const t = now()
    db.createSession(hashToken(token), user.id, t, t + SESSION_TTL_MS)
    setSessionCookie(res, token)
  }

  const session: RequestHandler = (req, res, next) => {
    const token = readToken(req)
    if (token === undefined) {
      if (field(req.cookies, SESSION_COOKIE) !== undefined) clearSessionCookie(res)
      return next()
    }
    const tokenHash = hashToken(token)
    const found = db.findSession(tokenHash)
    const t = now()
    if (!found || found.expiresAt <= t) {
      if (found) db.deleteSession(tokenHash)
      clearSessionCookie(res)
      return next()
    }
    if (found.expiresAt - t < SESSION_TTL_MS - REFRESH_AFTER_MS) {
      db.extendSession(tokenHash, t + SESSION_TTL_MS)
      setSessionCookie(res, token)
    }
    users.set(req, { id: found.user.id, username: found.user.username, createdAt: found.user.createdAt, tokenHash })
    next()
  }

  const currentUser = (req: Request): SessionUser | undefined => users.get(req)

  const requireUser: RequestHandler = (req, res, next) => {
    if (!users.has(req)) return sendError(res, 401, 'unauthenticated')
    next()
  }

  const router = express.Router()
  // Parsed per route (not router.use) so this small limit never applies to /api/progress.
  const json = jsonBody('16kb')

  router.post('/auth/signup', json, async (req, res) => {
    const username = field(req.body, 'username')?.trim()
    const password = field(req.body, 'password')
    if (username === undefined || !isValidUsername(username)) return sendError(res, 400, 'invalid_username')
    if (password === undefined || !isValidPassword(password)) return sendError(res, 400, 'weak_password')

    const ipKeys = limiterKeys(req)
    const perIpWait = ipLockout(signups, ipKeys)
    if (perIpWait !== undefined) return tooMany(res, perIpWait)
    if (allSignups.isLimited(GLOBAL_KEY)) return tooMany(res, allSignups.resetIn(GLOBAL_KEY))
    if (db.findUserByUsername(username)) return sendError(res, 409, 'username_taken')
    // Counted before the await, so sign-ups sent in parallel can't pass either limit. One that then
    // loses the race for the name below (409) still counts, which only a racing client sees.
    signups.hit(ipKeys.current)
    allSignups.hit(GLOBAL_KEY)

    const { hash, salt } = await hashPassword(password)
    // ON CONFLICT DO NOTHING closes the race between the check above and this insert.
    const user = db.createUser(username, hash, salt, now())
    if (!user) return sendError(res, 409, 'username_taken')

    startSession(req, res, user)
    res.status(201).json({ account: account(user) })
    emit('auth.signup')
  })

  router.post('/auth/login', json, async (req, res) => {
    const username = field(req.body, 'username')?.trim()
    const password = field(req.body, 'password')
    if (username === undefined || password === undefined) return sendError(res, 400, 'invalid_body')

    // Valid usernames are <= 24 chars; the cap keeps junk keys small in memory.
    const keys = limiterKeys(req, `|${username.toLowerCase().slice(0, 64)}`)
    const lockedFor = ipLockout(loginFailures, keys)
    if (lockedFor !== undefined) return tooMany(res, lockedFor)
    // Counted as a failure before the password check (so parallel guesses count too, as in
    // change-password and delete-account); a right password clears the count below.
    loginFailures.hit(keys.current)

    const plausible = isValidUsername(username) && password.length <= PASSWORD_MAX * 2
    const user = plausible ? db.findUserByUsername(username) : undefined
    let ok = false
    if (user) ok = await verifyPassword(password, { hash: user.passHash, salt: user.salt })
    else await dummyVerify(password.slice(0, PASSWORD_MAX))

    if (!user || !ok) {
      emit('auth.login_fail')
      return sendError(res, 401, 'bad_credentials')
    }
    loginFailures.reset(keys.current)
    if (keys.previous !== undefined) loginFailures.reset(keys.previous)
    startSession(req, res, user)
    res.json({ account: account(user) })
    emit('auth.login')
  })

  router.post('/auth/logout', json, (req, res) => {
    const signedIn = users.get(req)
    const token = readToken(req)
    if (signedIn) db.deleteSession(signedIn.tokenHash)
    else if (token) db.deleteSession(hashToken(token))
    clearSessionCookie(res)
    res.json({ ok: true })
  })

  /**
   * Signed-in users only. Body `{ currentPassword, newPassword }` (`{ current, next }` is accepted too,
   * and so is the path /auth/password). On success every session of the account is revoked (other
   * devices are signed out) and this device gets a fresh session cookie.
   */
  router.post(['/auth/change-password', '/auth/password'], json, async (req, res) => {
    const signedIn = users.get(req)
    if (!signedIn) return sendError(res, 401, 'unauthenticated')
    const current = field(req.body, 'currentPassword') ?? field(req.body, 'current')
    const next = field(req.body, 'newPassword') ?? field(req.body, 'next')
    if (current === undefined || next === undefined) return sendError(res, 400, 'invalid_body')
    if (!isValidPassword(next)) return sendError(res, 400, 'weak_password')

    // Counted before checking (so parallel guesses count too) and per session (see PASSWORD_CHANGE_LIMIT).
    const key = `session:${signedIn.tokenHash}`
    passwordChanges.hit(key)
    if (passwordChanges.count(key) > PASSWORD_CHANGE_LIMIT) {
      passwordChanges.reset(key)
      db.deleteSession(signedIn.tokenHash)
      clearSessionCookie(res)
      return sendError(res, 401, 'too_many_tries')
    }

    const user = db.findUserById(signedIn.id)
    if (!user) return sendError(res, 401, 'unauthenticated')
    const ok = current.length <= PASSWORD_MAX * 2 && (await verifyPassword(current, { hash: user.passHash, salt: user.salt }))
    // 403, not 401: the session is fine, only the typed password is wrong.
    if (!ok) return sendError(res, 403, 'bad_credentials')
    passwordChanges.reset(key)

    const { hash, salt } = await hashPassword(next)
    if (!db.updatePassword(user.id, hash, salt)) return sendError(res, 401, 'unauthenticated')
    db.deleteSessionsForUser(user.id)
    startSession(req, res, user)
    res.json({ ok: true, account: account(user) })
  })

  /**
   * Signed-in users only. Body `{ password }`. Deletes the account (its sessions, saved progress and
   * account facts go with it; reports and uploads it made stay, with no user) and clears the cookie
   * like logout. Wrong passwords count against this session's change-password budget. Logs nothing.
   */
  router.post('/auth/delete-account', json, async (req, res) => {
    const signedIn = users.get(req)
    if (!signedIn) return sendError(res, 401, 'unauthenticated')
    const password = field(req.body, 'password')
    if (password === undefined) return sendError(res, 400, 'invalid_body')
    // Before the password check, so an admin's session can't be used to guess the password here either.
    if (isAdminName(signedIn.username.toLowerCase())) return sendError(res, 409, 'admin_account')

    // Checked and counted before the await (so parallel guesses count too), per session (see PASSWORD_CHANGE_LIMIT).
    const key = `session:${signedIn.tokenHash}`
    if (passwordChanges.count(key) >= PASSWORD_CHANGE_LIMIT) return tooMany(res, passwordChanges.resetIn(key))
    passwordChanges.hit(key)

    const user = db.findUserById(signedIn.id)
    if (!user) return sendError(res, 401, 'unauthenticated')
    const ok = password.length <= PASSWORD_MAX * 2 && (await verifyPassword(password, { hash: user.passHash, salt: user.salt }))
    // 403, as change-password: the session is fine, only the typed password is wrong.
    if (!ok) return sendError(res, 403, 'bad_credentials')
    passwordChanges.reset(key)

    const deleted = Number(deleteUserStmt.run(user.id, signedIn.tokenHash).changes) > 0
    clearSessionCookie(res)
    // signed out while the password was being checked (another device changed it, or a double click)
    if (!deleted) return sendError(res, 401, 'unauthenticated')
    res.json({ ok: true })
  })

  /** `{ account: { username, createdAt, admin? } }`: `admin: true` only for an admin (AuthOptions.isAdmin). */
  router.get('/me', (req, res) => {
    const user = users.get(req)
    if (!user) return sendError(res, 401, 'unauthenticated')
    res.json({ account: account(user) })
  })

  return {
    session,
    router,
    requireUser,
    currentUser,
    dispose() {
      loginFailures.dispose()
      signups.dispose()
      allSignups.dispose()
      passwordChanges.dispose()
    },
  }
}
