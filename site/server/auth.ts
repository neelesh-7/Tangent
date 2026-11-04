/**
 * Optional accounts: username + password, cookie session (tg_session).
 * Session tokens are 32 random bytes (base64url); only sha256(token) is stored.
 */
import express from 'express'
import type { Request, RequestHandler, Response, Router } from 'express'
import { createHash, randomBytes } from 'node:crypto'
import type { Db, UserRecord } from './db.ts'
import { clientIp, sendError } from './http.ts'
import { dummyVerify, hashPassword, verifyPassword, warmUpDummyHash } from './password.ts'
import { RateLimiter } from './rateLimit.ts'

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

export interface SessionUser {
  id: number
  username: string
  createdAt: number
  tokenHash: string
}

export interface AuthOptions {
  db: Db
  secureCookies: boolean
  /** successful sign-ups allowed per IP per hour */
  signupLimitPerHour: number
  now?: () => number
}

export interface Auth {
  /** Reads tg_session, attaches the signed-in user, slides the expiry. Mount before `router`. */
  session: RequestHandler
  /** /auth/signup, /auth/login, /auth/logout, /me (mount under /api). */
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

function field(body: unknown, key: string): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const value: unknown = (body as Record<string, unknown>)[key]
  return typeof value === 'string' ? value : undefined
}

function account(user: { username: string; createdAt: number }) {
  return { username: user.username, createdAt: user.createdAt }
}

export function createAuth(opts: AuthOptions): Auth {
  const { db, secureCookies } = opts
  const now = opts.now ?? Date.now
  const users = new WeakMap<Request, SessionUser>()
  const loginFailures = new RateLimiter({ limit: LOGIN_FAILURE_LIMIT, windowMs: LOGIN_WINDOW_MS, now })
  const signups = new RateLimiter({ limit: opts.signupLimitPerHour, windowMs: SIGNUP_WINDOW_MS, now })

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
  const json = express.json({ limit: '16kb' })

  router.post('/auth/signup', json, async (req, res) => {
    const username = field(req.body, 'username')?.trim()
    const password = field(req.body, 'password')
    if (username === undefined || !isValidUsername(username)) return sendError(res, 400, 'invalid_username')
    if (password === undefined || !isValidPassword(password)) return sendError(res, 400, 'weak_password')

    const ip = clientIp(req)
    if (signups.isLimited(ip)) return sendError(res, 429, 'rate_limited')
    if (db.findUserByUsername(username)) return sendError(res, 409, 'username_taken')

    const { hash, salt } = await hashPassword(password)
    // ON CONFLICT DO NOTHING closes the race between the check above and this insert.
    const user = db.createUser(username, hash, salt, now())
    if (!user) return sendError(res, 409, 'username_taken')
    signups.hit(ip)

    startSession(req, res, user)
    res.status(201).json({ account: account(user) })
  })

  router.post('/auth/login', json, async (req, res) => {
    const username = field(req.body, 'username')?.trim()
    const password = field(req.body, 'password')
    if (username === undefined || password === undefined) return sendError(res, 400, 'invalid_body')

    // Valid usernames are <= 24 chars; the cap keeps junk keys small in memory.
    const key = `${clientIp(req)}|${username.toLowerCase().slice(0, 64)}`
    if (loginFailures.isLimited(key)) return sendError(res, 429, 'rate_limited')

    const plausible = isValidUsername(username) && password.length <= PASSWORD_MAX * 2
    const user = plausible ? db.findUserByUsername(username) : undefined
    let ok = false
    if (user) ok = await verifyPassword(password, { hash: user.passHash, salt: user.salt })
    else await dummyVerify(password.slice(0, PASSWORD_MAX))

    if (!user || !ok) {
      loginFailures.hit(key)
      return sendError(res, 401, 'bad_credentials')
    }
    loginFailures.reset(key)
    startSession(req, res, user)
    res.json({ account: account(user) })
  })

  router.post('/auth/logout', json, (req, res) => {
    const signedIn = users.get(req)
    const token = readToken(req)
    if (signedIn) db.deleteSession(signedIn.tokenHash)
    else if (token) db.deleteSession(hashToken(token))
    clearSessionCookie(res)
    res.json({ ok: true })
  })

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
    },
  }
}
