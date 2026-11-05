/**
 * "Report a mistake": anonymous reports about a question, a lesson or the site.
 *
 * - No account needed. There is no name, email or contact field: only the whitelisted
 *   fields below are stored, anything else in the body is ignored.
 * - No IP address is stored, in SQLite or in memory. Rate limits key on an HMAC of the IP
 *   under a random salt that lives in memory only and is replaced every UTC day, so a key
 *   can't be turned back into an address or linked across days.
 * - `user_id` is set only when the request carries a session cookie; the client sends it only when
 *   the dialog told the reporter that the report is linked to their account (src/lib/reports.ts).
 * - `GET /api/reports` (newest first) exists only when ADMIN_TOKEN is set, and only answers
 *   requests that send it in the `x-admin-token` header. See server/README.md.
 */
import express from 'express'
import type { Request, Response, Router } from 'express'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { Auth } from './auth.ts'
import type { Db, ReportRecord } from './db.ts'
import { clientIp, sendError } from './http.ts'
import { RateLimiter } from './rateLimit.ts'

export const REPORT_KINDS = ['problem', 'lesson', 'site'] as const
export const REPORT_CATEGORIES = ['wrong-answer', 'unclear', 'typo', 'video', 'other'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]
export type ReportCategory = (typeof REPORT_CATEGORIES)[number]

/** Longest message, in characters (code points). */
export const REPORT_MESSAGE_MAX = 1000
export const REPORT_BODY_LIMIT = '8kb'
/** Reports accepted per IP per hour. */
export const DEFAULT_REPORTS_LIMIT = 20
/** Reports accepted per hour from everyone together: a ceiling on table growth during a flood. */
export const DEFAULT_REPORTS_GLOBAL_LIMIT = 2000
/** ADMIN_TOKEN values shorter than this are ignored (the admin view stays off). */
export const ADMIN_TOKEN_MIN_LENGTH = 16

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const ADMIN_FAILURE_LIMIT = 10
const ADMIN_FAILURE_WINDOW_MS = 10 * 60 * 1000
const ADMIN_LIST_DEFAULT = 50
const ADMIN_LIST_MAX = 200

const ID_RE = /^[A-Za-z0-9_.:-]{1,100}$/
const PATH_MAX = 300
const DIFFICULTY_MAX = 10
// C0 controls except tab and newline, DEL, and C1 controls (matching them is the point).
// oxlint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g
/**
 * Invisible characters that can make the admin output (curl, sqlite3, a log) lie about what was
 * sent: zero-width characters, bidi marks, embeddings, overrides and isolates, and the BOM.
 */
const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g
/** Anything a page address never contains raw: whitespace, every control character, the invisible ones above. */
// oxlint-disable-next-line no-control-regex
const BAD_PATH_RE = /[\s\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/

export interface ReportContextRecord {
  lessonId?: string
  skillId?: string
  seed?: number
  difficulty?: number
  path?: string
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v)

/**
 * Trimmed message with line endings normalised and control and invisible (zero-width, bidi)
 * characters removed; null when empty.
 * Returns undefined when the value isn't a string (or null/absent) or is too long.
 */
export function cleanMessage(raw: unknown): string | null | undefined {
  if (raw === undefined || raw === null) return null
  if (typeof raw !== 'string') return undefined
  const text = raw.replace(/\r\n?/g, '\n').replace(CONTROL_RE, '').replace(INVISIBLE_RE, '').trim()
  if ([...text].length > REPORT_MESSAGE_MAX) return undefined
  return text === '' ? null : text
}

function cleanPath(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const path = raw.split('#')[0] ?? ''
  if (!path.startsWith('/') || path.startsWith('//') || path.length > PATH_MAX) return undefined
  // browsers send addresses percent-encoded, so any of these raw is a forgery: drop the path
  if (BAD_PATH_RE.test(path)) return undefined
  return path
}

/**
 * Keeps only the whitelisted context fields that are well formed (a malformed one is dropped
 * rather than failing the whole report). Returns undefined when `raw` isn't an object.
 */
export function cleanContext(raw: unknown): ReportContextRecord | undefined {
  if (raw === undefined || raw === null) return {}
  if (!isRecord(raw)) return undefined
  const out: ReportContextRecord = {}
  if (typeof raw.lessonId === 'string' && ID_RE.test(raw.lessonId)) out.lessonId = raw.lessonId
  if (typeof raw.skillId === 'string' && ID_RE.test(raw.skillId)) out.skillId = raw.skillId
  if (typeof raw.seed === 'number' && Number.isSafeInteger(raw.seed)) out.seed = raw.seed
  if (typeof raw.difficulty === 'number' && Number.isInteger(raw.difficulty) && raw.difficulty >= 0 && raw.difficulty <= DIFFICULTY_MAX) {
    out.difficulty = raw.difficulty
  }
  const path = cleanPath(raw.path)
  if (path !== undefined) out.path = path
  return out
}

/**
 * Turns an IP into an opaque rate-limit key. The HMAC salt is random, kept in memory only and
 * replaced at each UTC midnight; the previous day's salt is kept for one more day so a limit
 * window that spans midnight still counts the hits made just before it.
 */
export function createIpHasher(now: () => number = Date.now) {
  let day = Number.NaN
  let salt = randomBytes(32)
  let previous: Buffer | undefined

  function rotate(): void {
    const today = Math.floor(now() / DAY_MS)
    if (today === day) return
    previous = today === day + 1 ? salt : undefined
    salt = randomBytes(32)
    day = today
  }

  const mac = (key: Buffer, ip: string) => createHmac('sha256', key).update(ip).digest('base64url')

  return {
    /** `current` for recording hits; `previous` (yesterday's key, if any) only for counting. */
    keys(ip: string): { current: string; previous?: string } {
      rotate()
      return { current: mac(salt, ip), previous: previous ? mac(previous, ip) : undefined }
    },
  }
}

export interface ReportsOptions {
  db: Db
  auth: Auth
  /** reports accepted per IP per hour */
  limitPerHour: number
  /** reports accepted per hour across all IPs */
  globalLimitPerHour: number
  /** enables GET /reports; ignored when shorter than ADMIN_TOKEN_MIN_LENGTH */
  adminToken?: string
  now?: () => number
}

export interface Reports {
  /** POST / and (admin only) GET /, mounted at /api/reports */
  router: Router
  dispose(): void
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

function queryInt(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d{1,16}$/.test(value)) return undefined
  const n = Number(value)
  return Number.isSafeInteger(n) ? n : undefined
}

function parseContextJson(json: string): unknown {
  try {
    return JSON.parse(json) as unknown
  } catch {
    return {}
  }
}

function toAdminRow(r: ReportRecord) {
  return {
    id: r.id,
    createdAt: r.createdAt,
    date: new Date(r.createdAt).toISOString(),
    kind: r.kind,
    category: r.category,
    message: r.message,
    context: parseContextJson(r.contextJson),
    userId: r.userId,
  }
}

function tooMany(res: Response, retryInMs: number): void {
  res.setHeader('Retry-After', String(Math.max(1, Math.ceil(retryInMs / 1000))))
  sendError(res, 429, 'rate_limited')
}

export function createReports(opts: ReportsOptions): Reports {
  const { db, auth } = opts
  const now = opts.now ?? Date.now
  const hasher = createIpHasher(now)
  const perIp = new RateLimiter({ limit: opts.limitPerHour, windowMs: HOUR_MS, now })
  const everyone = new RateLimiter({ limit: opts.globalLimitPerHour, windowMs: HOUR_MS, now })
  const adminFailures = new RateLimiter({ limit: ADMIN_FAILURE_LIMIT, windowMs: ADMIN_FAILURE_WINDOW_MS, now })
  const adminDigest = opts.adminToken && opts.adminToken.length >= ADMIN_TOKEN_MIN_LENGTH ? digest(opts.adminToken) : undefined

  const router = express.Router()
  router.use(express.json({ limit: REPORT_BODY_LIMIT }))

  router.post('/', (req, res) => {
    const { current, previous } = hasher.keys(clientIp(req))
    const used = perIp.count(current) + (previous ? perIp.count(previous) : 0)
    if (used >= perIp.limit) return tooMany(res, Math.max(perIp.resetIn(current), previous ? perIp.resetIn(previous) : 0))
    if (everyone.isLimited('all')) return tooMany(res, everyone.resetIn('all'))

    const body: unknown = req.body
    if (!isRecord(body)) return sendError(res, 400, 'invalid_body')
    if (!isOneOf(REPORT_KINDS, body.kind)) return sendError(res, 400, 'invalid_kind')
    if (!isOneOf(REPORT_CATEGORIES, body.category)) return sendError(res, 400, 'invalid_category')
    const message = cleanMessage(body.message)
    if (message === undefined) return sendError(res, 400, 'invalid_message')
    const context = cleanContext(body.context)
    if (context === undefined) return sendError(res, 400, 'invalid_context')

    perIp.hit(current)
    everyone.hit('all')
    db.insertReport({
      createdAt: now(),
      kind: body.kind,
      category: body.category,
      message,
      contextJson: JSON.stringify(context),
      userId: auth.currentUser(req)?.id ?? null,
    })
    res.status(201).json({ ok: true })
  })

  router.get('/', (req: Request, res: Response) => {
    if (!adminDigest) return sendError(res, 404, 'not_found')
    const { current } = hasher.keys(clientIp(req))
    if (adminFailures.isLimited(current)) return tooMany(res, adminFailures.resetIn(current))
    const sent = req.get('x-admin-token')
    if (sent === undefined || !timingSafeEqual(digest(sent), adminDigest)) {
      adminFailures.hit(current)
      return sendError(res, 403, 'forbidden')
    }
    const limit = Math.min(ADMIN_LIST_MAX, Math.max(1, queryInt(req.query.limit) ?? ADMIN_LIST_DEFAULT))
    const beforeId = queryInt(req.query.before)
    const rows = db.listReports({ limit, beforeId })
    res.json({
      reports: rows.map(toAdminRow),
      nextBefore: rows.length === limit ? (rows[rows.length - 1]?.id ?? null) : null,
    })
  })

  return {
    router,
    dispose() {
      perIp.dispose()
      everyone.dispose()
      adminFailures.dispose()
    },
  }
}
