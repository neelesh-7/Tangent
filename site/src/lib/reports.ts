/**
 * "Report a mistake" client (POST /api/reports, see server/README.md).
 *
 * No account, no name, no email: a report is a category, an optional message and the
 * context the page passes in (lesson, skill, seed, difficulty, path). If the network is
 * down, the report waits in localStorage and is sent on the next `online` event or page load.
 *
 * Reports go out without cookies (`credentials: 'omit'`) unless the learner was told, in the
 * dialog, that the report is linked to their account, and is still signed in as that account
 * when it is sent. So a session the server still holds after an offline sign-out, or an account
 * someone signs in to later, never gets a report it didn't ask for. A linked report sends the
 * cookie with `'same-origin'`, or `'include'` when the build sets API_ORIGIN (the API on its own
 * host, which every request is then sent to).
 */
import { API_ORIGIN } from '../config'

/** Where a report came from and what it is about. Passed to `ReportButton` by the page. */
export interface ReportContext {
  /** where the report came from */
  kind: 'problem' | 'lesson' | 'site'
  lessonId?: string
  skillId?: string
  seed?: number
  difficulty?: number
  /** current URL path (defaults to the page's path + query when the report is sent) */
  path?: string
}

export type ReportKind = ReportContext['kind']
export type ReportCategory = 'wrong-answer' | 'unclear' | 'typo' | 'video' | 'other'

export const REPORT_CATEGORIES: readonly { id: ReportCategory; label: string }[] = [
  { id: 'wrong-answer', label: 'Wrong answer or solution' },
  { id: 'unclear', label: 'Confusing or unclear' },
  { id: 'typo', label: 'Typo' },
  { id: 'video', label: 'Video or notes' },
  { id: 'other', label: 'Something else' },
]

/** Longest message the server accepts, in characters. */
export const REPORT_MESSAGE_MAX = 1000
const PATH_MAX = 300

/** Exactly what goes over the wire. */
export interface ReportPayload {
  kind: ReportKind
  category: ReportCategory
  message?: string
  context: Omit<ReportContext, 'kind'>
}

/** The chip selected when the dialog opens. */
export function defaultCategory(kind: ReportKind): ReportCategory {
  return kind === 'problem' ? 'wrong-answer' : kind === 'lesson' ? 'video' : 'other'
}

function currentPath(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const { pathname, search } = window.location
  if (pathname.length + search.length <= PATH_MAX) return pathname + search
  return pathname.length <= PATH_MAX ? pathname : undefined
}

/** First `max` characters (code points, so an emoji is never cut in half). */
function clip(text: string, max: number): string {
  const chars = [...text]
  return chars.length > max ? chars.slice(0, max).join('') : text
}

/** Builds the request body. Blank messages are left out; the path defaults to the current page. */
export function buildReport(context: ReportContext, category: ReportCategory, message: string, path: string | undefined = currentPath()): ReportPayload {
  const out: ReportPayload = { kind: context.kind, category, context: {} }
  const text = clip(message.trim(), REPORT_MESSAGE_MAX)
  if (text !== '') out.message = text
  const ctx = out.context
  if (context.lessonId) ctx.lessonId = context.lessonId
  if (context.skillId) ctx.skillId = context.skillId
  if (typeof context.seed === 'number' && Number.isSafeInteger(context.seed)) ctx.seed = context.seed
  if (typeof context.difficulty === 'number' && Number.isInteger(context.difficulty)) ctx.difficulty = context.difficulty
  const p = context.path ?? path
  if (p && p.startsWith('/') && p.length <= PATH_MAX) ctx.path = p
  return out
}

/** Plain-language list of what the report will include, for the dialog. */
export function describeContext(context: ReportContext): string {
  const parts: string[] = []
  if (context.kind === 'problem' && (context.skillId || context.seed !== undefined)) parts.push('this question (so we can recreate it)')
  if (context.lessonId) parts.push('the lesson')
  parts.push('the address of this page')
  if (parts.length === 1) return parts[0]
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

export type SendReportResult =
  | { status: 'sent' }
  /** no response at all: offline, DNS failure, timeout */
  | { status: 'offline' }
  | { status: 'rate-limited'; retryAfterSec?: number }
  | { status: 'error'; httpStatus: number; code: string }

export interface SendOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  /** send the session cookie, linking the report to the signed-in account (only after the dialog said so) */
  linkAccount?: boolean
}

export const REPORT_TIMEOUT_MS = 15_000

export async function sendReport(payload: ReportPayload, opts: SendOptions = {}): Promise<SendReportResult> {
  const doFetch = opts.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined)
  if (!doFetch) return { status: 'offline' }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? REPORT_TIMEOUT_MS)
  let res: Response
  try {
    res = await doFetch(`${API_ORIGIN}/api/reports`, {
      method: 'POST',
      credentials: opts.linkAccount !== true ? 'omit' : API_ORIGIN ? 'include' : 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
  } catch {
    return { status: 'offline' }
  } finally {
    clearTimeout(timer)
  }
  if (res.ok) return { status: 'sent' }
  if (res.status === 429) {
    const retry = Number(res.headers.get('retry-after'))
    return { status: 'rate-limited', retryAfterSec: Number.isFinite(retry) && retry > 0 ? retry : undefined }
  }
  let code = `http_${res.status}`
  try {
    const data: unknown = await res.json()
    if (typeof data === 'object' && data !== null && typeof (data as { error?: unknown }).error === 'string') code = (data as { error: string }).error
  } catch {
    // not JSON (e.g. a proxy error page)
  }
  return { status: 'error', httpStatus: res.status, code }
}

// ---------------------------------------------------------------------------
// Offline queue
// ---------------------------------------------------------------------------

export const REPORT_QUEUE_KEY = 'tangent.report.queue'
const QUEUE_MAX = 10
const QUEUE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000

export interface QueuedReport {
  id: string
  payload: ReportPayload
  queuedAt: number
  /** username the report is linked to (the dialog said so); sent with the cookie only while still signed in as them */
  account?: string
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function isQueued(v: unknown): v is QueuedReport {
  if (typeof v !== 'object' || v === null) return false
  const q = v as { id?: unknown; payload?: { kind?: unknown; category?: unknown }; queuedAt?: unknown }
  return (
    typeof q.id === 'string' && typeof q.queuedAt === 'number' && typeof q.payload?.kind === 'string' && typeof q.payload?.category === 'string'
  )
}

export function readReportQueue(storage: StorageLike | null = defaultStorage(), now = Date.now()): QueuedReport[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(REPORT_QUEUE_KEY)
    const list: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.filter(isQueued).filter((q) => now - q.queuedAt < QUEUE_MAX_AGE_MS) : []
  } catch {
    return []
  }
}

function writeQueue(storage: StorageLike, items: QueuedReport[]): boolean {
  try {
    if (items.length === 0) storage.removeItem(REPORT_QUEUE_KEY)
    else storage.setItem(REPORT_QUEUE_KEY, JSON.stringify(items))
    return true
  } catch {
    return false
  }
}

/**
 * Saves a report to send later. False when storage is unavailable (private mode, quota).
 * `account`: the username it is linked to, when the dialog told the learner so.
 */
export function queueReport(payload: ReportPayload, storage: StorageLike | null = defaultStorage(), now = Date.now(), account?: string | null): boolean {
  if (!storage) return false
  const id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  const item: QueuedReport = { id, payload, queuedAt: now }
  if (account) item.account = account
  const items = [...readReportQueue(storage, now), item].slice(-QUEUE_MAX)
  return writeQueue(storage, items)
}

/** Who is signed in right now (username), for linking queued reports; null when signed out. */
export type CurrentAccount = () => string | null

let flushing: Promise<number> | null = null

/**
 * Sends queued reports in order; returns how many went through. Stops at the first one that
 * can't be delivered right now (offline, rate limited, server error) and keeps the rest. A report
 * the server rejects as invalid (4xx) is dropped, since retrying would never succeed.
 */
export function flushReportQueue(opts: SendOptions & { storage?: StorageLike | null; currentAccount?: CurrentAccount } = {}): Promise<number> {
  flushing ??= (async () => {
    const storage = opts.storage === undefined ? defaultStorage() : opts.storage
    if (!storage) return 0
    let sent = 0
    const tried = new Set<string>()
    for (;;) {
      const next = readReportQueue(storage).find((q) => !tried.has(q.id))
      if (!next) break
      tried.add(next.id)
      // linked only if it was linked when written and the same account is still signed in
      const linkAccount = next.account !== undefined && (opts.currentAccount ?? currentAccount)() === next.account
      const result = await sendReport(next.payload, { ...opts, linkAccount })
      const done = result.status === 'sent' || (result.status === 'error' && result.httpStatus >= 400 && result.httpStatus < 500)
      if (!done) break
      if (result.status === 'sent') sent += 1
      // Re-read before writing: another tab may have queued something meanwhile.
      writeQueue(storage, readReportQueue(storage).filter((q) => q.id !== next.id))
    }
    return sent
  })().finally(() => {
    flushing = null
  })
  return flushing
}

let started = false
let currentAccount: CurrentAccount = () => null

/** Idempotent: sends queued reports now (if any) and whenever the browser comes back online. */
export function startReportQueue(account?: CurrentAccount): void {
  if (account) currentAccount = account
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('online', () => void flushReportQueue())
  if (readReportQueue().length > 0 && navigator.onLine !== false) {
    window.setTimeout(() => void flushReportQueue(), 2_000)
  }
}
