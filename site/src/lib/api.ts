/**
 * Tiny JSON client for the Tangent server (docs/ARCHITECTURE.md → "Server API").
 *
 * - Cookie session. By default the API is this site's own origin (`credentials: 'same-origin'`).
 *   When the build sets API_ORIGIN (the static site on GitHub Pages calling
 *   https://api.stayonthetangent.ca), every path is prefixed with it and the cookie goes along
 *   cross-origin (`credentials: 'include'`); the API host allows that origin with CORS_ORIGINS.
 * - POST/PUT always carry `Content-Type: application/json` (the server rejects
 *   anything else as CSRF defence), even with an empty body.
 * - Transport failures and timeouts become `ApiError` with status 0.
 */
import { API_ORIGIN } from '../config'
import type { Account } from './progress/types'

/** Error codes produced by the client itself (the server's own codes pass through). */
export type ClientErrorCode = 'network' | 'timeout' | 'bad_response'

export class ApiError extends Error {
  /** HTTP status, or 0 when no response arrived (offline, DNS, timeout). */
  readonly status: number
  /** server `error` field (e.g. "username_taken"), a ClientErrorCode, or `http_<status>` */
  readonly code: string

  constructor(status: number, code: string, message?: string) {
    super(message ?? `API error ${status} (${code})`)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }

  /** True when the request never got an answer (worth retrying later). */
  get isNetwork(): boolean {
    return this.status === 0
  }
}

export const DEFAULT_TIMEOUT_MS = 15_000

type Method = 'GET' | 'POST' | 'PUT'

interface RawResponse {
  status: number
  data: unknown
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

async function send(method: Method, path: string, body?: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<RawResponse> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const init: RequestInit = { method, credentials: API_ORIGIN ? 'include' : 'same-origin', headers }
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body ?? {})
  }

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  init.signal = controller.signal

  let res: Response
  let text: string
  try {
    res = await fetch(API_ORIGIN + path, init)
    text = await res.text()
  } catch {
    throw new ApiError(0, timedOut ? 'timeout' : 'network')
  } finally {
    clearTimeout(timer)
  }

  let data: unknown = undefined
  if (text !== '') {
    try {
      data = JSON.parse(text) as unknown
    } catch {
      if (res.ok) throw new ApiError(res.status, 'bad_response')
    }
  }
  return { status: res.status, data }
}

function errorFrom(r: RawResponse): ApiError {
  const code = isRecord(r.data) && typeof r.data.error === 'string' ? r.data.error : `http_${r.status}`
  return new ApiError(r.status, code)
}

function ensureOk(r: RawResponse): RawResponse {
  if (r.status < 200 || r.status >= 300) throw errorFrom(r)
  return r
}

/**
 * Validates `{ username, createdAt, admin? }` (createdAt may arrive as ms or an ISO string).
 * `admin` is kept only when it is exactly `true` (an admin account); otherwise it is left out.
 */
export function parseAccount(v: unknown): Account | null {
  if (!isRecord(v) || typeof v.username !== 'string' || v.username === '') return null
  const created = typeof v.createdAt === 'number' ? v.createdAt : typeof v.createdAt === 'string' ? Date.parse(v.createdAt) : NaN
  const account: Account = { username: v.username, createdAt: Number.isFinite(created) ? created : 0 }
  if (v.admin === true) account.admin = true
  return account
}

function accountFrom(r: RawResponse): Account {
  const account = isRecord(r.data) ? parseAccount(r.data.account) : null
  if (!account) throw new ApiError(r.status, 'bad_response')
  return account
}

function versionFrom(r: RawResponse): number {
  const version = isRecord(r.data) ? r.data.version : undefined
  if (typeof version !== 'number' || !Number.isFinite(version)) throw new ApiError(r.status, 'bad_response')
  return version
}

/** Server copy of the learner's progress. `state` is untrusted — validate before use. */
export interface RemoteProgress {
  state: unknown
  version: number
}

export type PutProgressResult = { status: 'ok'; version: number } | { status: 'conflict'; state: unknown; version: number }

export const api = {
  async health(): Promise<boolean> {
    try {
      const r = await send('GET', '/api/health', undefined, 5_000)
      return r.status === 200 && isRecord(r.data) && r.data.ok === true
    } catch {
      return false
    }
  },

  async signup(username: string, password: string): Promise<Account> {
    return accountFrom(ensureOk(await send('POST', '/api/auth/signup', { username, password })))
  },

  async login(username: string, password: string): Promise<Account> {
    return accountFrom(ensureOk(await send('POST', '/api/auth/login', { username, password })))
  },

  async logout(): Promise<void> {
    ensureOk(await send('POST', '/api/auth/logout'))
  },

  /** The signed-in account (`admin: true` for an admin account), or null when there is no valid session. */
  async me(timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Account | null> {
    const r = await send('GET', '/api/me', undefined, timeoutMs)
    if (r.status === 401) return null
    return accountFrom(ensureOk(r))
  },

  async getProgress(): Promise<RemoteProgress> {
    const r = ensureOk(await send('GET', '/api/progress'))
    return { state: isRecord(r.data) ? (r.data.state ?? null) : null, version: versionFrom(r) }
  },

  /**
   * Change the signed-in account's password (server/auth.ts):
   * POST /api/auth/password { current, next } → 200 { ok: true, account } and a fresh session
   * cookie (every other session of the account is signed out);
   * 403 { error: 'bad_credentials' } (current password wrong), 400 { error: 'weak_password' },
   * 401 { error: 'unauthenticated' } (no session), 429 { error: 'rate_limited' }.
   * An older server without the route answers 404 (ApiError code 'http_404' or 'not_found').
   */
  async changePassword(current: string, next: string): Promise<void> {
    ensureOk(await send('POST', '/api/auth/password', { current, next }))
  },

  /**
   * Delete the signed-in account (server/auth.ts): POST /api/auth/delete-account { password } →
   * 200 { ok: true } (the account, its sessions and its saved progress are gone, and the session
   * cookie is cleared); 403 { error: 'bad_credentials' } (wrong password), 409 { error: 'admin_account' }
   * (the name is on ADMIN_USERNAMES), 401 { error: 'unauthenticated' } (no session),
   * 400 { error: 'invalid_body' }, 429 { error: 'rate_limited' } (same per-session budget as change-password).
   * An older server without the route answers 404.
   */
  async deleteAccount(password: string): Promise<void> {
    ensureOk(await send('POST', '/api/auth/delete-account', { password }))
  },

  /** Uploads `state` if the server is still at `baseVersion`; otherwise returns the server's copy. */
  async putProgress(state: unknown, baseVersion: number): Promise<PutProgressResult> {
    const r = await send('PUT', '/api/progress', { state, baseVersion })
    if (r.status === 409) {
      const remote = isRecord(r.data) ? r.data : {}
      if (remote.error !== 'conflict') throw errorFrom(r)
      return { status: 'conflict', state: remote.state ?? null, version: versionFrom(r) }
    }
    return { status: 'ok', version: versionFrom(ensureOk(r)) }
  },
}

export type Api = typeof api
