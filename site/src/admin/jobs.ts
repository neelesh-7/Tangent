/**
 * Job helpers for the admin dashboard: validating the server's JSON, status labels and the
 * actions each status allows, times, and the hash routes. Pure (no DOM), unit-tested.
 */
import type { CalloutKind, Extras, Job, JobStatus, JobUpload, Pair, PairKind } from './types'

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

/** A time as ms since the epoch: accepts ms, seconds (older than 2001 as ms) or an ISO string. */
export function toMs(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v < 1e12 ? v * 1000 : v
  if (typeof v === 'string' && v !== '') {
    const t = Date.parse(v)
    return Number.isFinite(t) ? t : null
  }
  return null
}

const PAIR_KINDS: readonly PairKind[] = ['derivative', 'equal', 'value']
const CALLOUT_KINDS: readonly CalloutKind[] = ['correction', 'key-step']

export function normalizePair(v: unknown): Pair | null {
  if (!isRecord(v)) return null
  const kind = PAIR_KINDS.includes(v.kind as PairKind) ? (v.kind as PairKind) : 'derivative'
  const pair: Pair = { label: str(v.label), kind, f: str(v.f), answer: str(v.answer), var: str(v.var, 'x') || 'x' }
  if (typeof v.at === 'string' && v.at !== '') pair.at = v.at
  else if (typeof v.at === 'number' && Number.isFinite(v.at)) pair.at = String(v.at)
  const order = typeof v.order === 'number' ? v.order : typeof v.order === 'string' ? Number(v.order) : NaN
  if (Number.isInteger(order) && order > 1) pair.order = order
  if (v.positive === true) pair.positive = true
  return pair
}

export function normalizeExtras(v: unknown): Extras {
  const out: Extras = { chapters: [], callouts: [] }
  if (!isRecord(v)) return out
  if (Array.isArray(v.chapters)) {
    for (const c of v.chapters) {
      if (isRecord(c) && typeof c.t === 'number' && Number.isFinite(c.t)) out.chapters.push({ t: c.t, title: str(c.title) })
    }
  }
  if (Array.isArray(v.callouts)) {
    for (const c of v.callouts) {
      if (!isRecord(c) || typeof c.t !== 'number' || !Number.isFinite(c.t)) continue
      const kind = CALLOUT_KINDS.includes(c.kind as CalloutKind) ? (c.kind as CalloutKind) : 'correction'
      out.callouts.push({ t: c.t, until: num(c.until, c.t), kind, text: str(c.text) })
    }
  }
  return out
}

function normalizeUpload(v: unknown): JobUpload | null {
  if (!isRecord(v) || typeof v.id !== 'string') return null
  return {
    id: v.id,
    filename: str(v.filename),
    ext: str(v.ext),
    size: num(v.size),
    chunkSize: num(v.chunkSize),
    chunks: num(v.chunks),
    receivedCount: num(v.receivedCount),
    sha256: strOrNull(v.sha256),
  }
}

/** Validates one job from GET /api/admin/jobs(/:id); null when it has no id. */
export function normalizeJob(v: unknown): Job | null {
  if (!isRecord(v) || typeof v.id !== 'string' || v.id === '') return null
  return {
    id: v.id,
    unitId: str(v.unitId),
    slug: str(v.slug),
    title: str(v.title),
    summary: str(v.summary),
    status: str(v.status, 'unknown'),
    step: str(v.step),
    createdAt: toMs(v.createdAt),
    updatedAt: toMs(v.updatedAt),
    heartbeatAt: toMs(v.heartbeatAt),
    upload: normalizeUpload(v.upload),
    answers: Array.isArray(v.answers) ? v.answers.map(normalizePair).filter((p): p is Pair => p !== null) : [],
    extras: normalizeExtras(v.extras),
    outputs: Array.isArray(v.outputs) ? v.outputs.filter((o): o is string => typeof o === 'string') : [],
    report: isRecord(v.report) ? v.report : null,
    result: isRecord(v.result) ? v.result : null,
    lessonId: strOrNull(v.lessonId),
    note: strOrNull(v.note),
    log: Array.isArray(v.log) ? v.log.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))) : null,
  }
}

export type StatusTone = 'neutral' | 'brand' | 'accent' | 'success' | 'danger' | 'warning' | 'outline'

const STATUS: Record<JobStatus, { label: string; tone: StatusTone }> = {
  uploading: { label: 'Uploading', tone: 'neutral' },
  queued: { label: 'Queued', tone: 'neutral' },
  processing: { label: 'Processing', tone: 'brand' },
  ready_for_review: { label: 'Ready for review', tone: 'accent' },
  approved: { label: 'Approved', tone: 'brand' },
  publishing: { label: 'Publishing', tone: 'brand' },
  published: { label: 'Published', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  rejected: { label: 'Rejected', tone: 'outline' },
}

export function statusInfo(status: string): { label: string; tone: StatusTone } {
  return (STATUS as Record<string, { label: string; tone: StatusTone }>)[status] ?? { label: status.replace(/_/g, ' '), tone: 'outline' }
}

/** Board examples, chapters and callouts may change in these states (contract). */
export function canEditInputs(status: string): boolean {
  return ['uploading', 'queued', 'processing', 'ready_for_review', 'failed'].includes(status)
}

/**
 * Why a job's board examples, chapters, callouts and new times can't change (canEditInputs is
 * false), as the start of a sentence. A rejected job says how it stopped, since one whose upload
 * was cancelled never reached review.
 */
export function lockedReason(status: string, step: string): string {
  if (status === 'rejected') {
    if (step === 'upload_cancelled') return "This job's upload was cancelled"
    if (step === 'rolled-back') return 'This job was rolled back'
    return 'This job was rejected'
  }
  return 'This job is past review'
}

export const canApprove = (status: string): boolean => status === 'ready_for_review'
export const canReject = (status: string): boolean => status === 'queued' || status === 'ready_for_review' || status === 'failed'

/** The worker is meant to be busy with these; a quiet heartbeat is worth pointing out. */
export const isWorking = (status: string): boolean => status === 'processing' || status === 'publishing'

/** Finished one way or the other: nothing more will happen without a person. */
export const isFinal = (status: string): boolean => status === 'published' || status === 'rejected'

/** "just now", "4 min ago", "3 h ago", then a date. */
export function relativeTime(ms: number | null, now: number): string {
  if (ms === null) return 'never'
  const s = Math.round((now - ms) / 1000)
  if (s < 45) return 'just now'
  const min = Math.round(s / 60)
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  return absoluteTime(ms)
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' })

export function absoluteTime(ms: number | null): string {
  return ms === null ? 'never' : DATE_FORMAT.format(new Date(ms))
}

/** The parts of a formatted date that belong to its time of day. */
const TIME_PARTS = new Set<Intl.DateTimeFormatPartTypes>(['hour', 'minute', 'second', 'dayPeriod'])

/**
 * relativeTime cut where a narrow column may break it: a date over a day old is its date and its
 * time ("Dec 4, 2026," and "11:01 p.m."), each kept on one line, so it takes two lines rather than
 * three; anything newer is one piece. Joined by a space, the pieces read as relativeTime.
 */
export function relativeTimePieces(ms: number | null, now: number): string[] {
  const text = relativeTime(ms, now)
  if (ms === null || text !== absoluteTime(ms)) return [text]
  const parts = DATE_FORMAT.formatToParts(new Date(ms))
  const at = parts.findIndex((p) => TIME_PARTS.has(p.type))
  if (at <= 0) return [text]
  // every space a plain one: the parts keep the narrow no-break space before "p.m." that format() gives as a plain space
  const join = (from: number, to?: number) =>
    parts
      .slice(from, to)
      .map((p) => p.value)
      .join('')
      .replace(/\p{Zs}/gu, ' ')
      .trim()
  return [join(0, at), join(at)]
}

/** 1431471070 → "1.33 GB" (binary units, the way the upload limit is set). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '?'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = bytes / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${units[i]}`
}

/** A count and its noun, singular for exactly one: (1, 'chunk') gives "1 chunk", (3, 'chunk') "3 chunks". */
export function countOf(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-CA')} ${n === 1 ? one : many}`
}

/** How much of an upload the server holds: "0 of 1 chunk", "2 of 5 chunks". */
export function chunksReceived(received: number, chunks: number): string {
  return `${received.toLocaleString('en-CA')} of ${countOf(chunks, 'chunk')}`
}

export type Route =
  /** the dashboard's home (admin/home/HomePage.tsx): this week's figures and the latest jobs */
  | { view: 'home' }
  | { view: 'jobs' }
  | { view: 'new' }
  | { view: 'job'; id: string }
  /** Replace a video: the list of live lessons, or one lesson's form */
  | { view: 'replace'; lessonId: string | null }
  /** Analytics: a tab, the lesson of the lesson tab, and the filters as a query string (without '?') */
  | { view: 'analytics'; tab: string; id?: string; query: string }

/** Lesson ids and the like in a hash route. */
const ROUTE_ID = '[A-Za-z0-9_.:-]{1,120}'
const REPLACE_RE = new RegExp(`^replace(?:/(${ROUTE_ID}))?$`)
const ANALYTICS_RE = new RegExp(`^analytics(?:/([a-z][a-z-]{0,39})(?:/(${ROUTE_ID}))?)?$`)
/** What a filter query may hold: from=2026-11-01&to=2026-11-17&unit=mcv4u.u1&source=accounts, percent-encoded. */
const QUERY_RE = /^[A-Za-z0-9_.:~%&=+-]{0,400}$/
export const ANALYTICS_DEFAULT_TAB = 'overview'

/**
 * "#/" (the home), "#/jobs", "#/new", "#/jobs/<id>", "#/replace", "#/replace/<lessonId>", and
 * "#/analytics[/<tab>[/<id>]][?<query>]" (tab overview when left out); anything else (no hash, '#',
 * an unknown route) is the home.
 */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
  if (path === 'jobs') return { view: 'jobs' }
  if (path === 'new') return { view: 'new' }
  const m = /^jobs\/([A-Za-z0-9_-]{1,100})$/.exec(path)
  if (m) return { view: 'job', id: m[1] }
  const r = REPLACE_RE.exec(path)
  if (r) return { view: 'replace', lessonId: r[1] ?? null }
  const q = path.indexOf('?')
  const a = ANALYTICS_RE.exec(q === -1 ? path : path.slice(0, q))
  if (a) {
    const query = q === -1 ? '' : path.slice(q + 1)
    const route: Extract<Route, { view: 'analytics' }> = { view: 'analytics', tab: a[1] ?? ANALYTICS_DEFAULT_TAB, query: QUERY_RE.test(query) ? query : '' }
    if (a[2] !== undefined) route.id = a[2]
    return route
  }
  return { view: 'home' }
}

/**
 * Is `hash` one of the dashboard's routes (no hash, '#', or '#/...')? Other hashes are places in the
 * page (the skip link's #main), and the page showing stays.
 */
export function isRouteHash(hash: string): boolean {
  return hash === '' || hash === '#' || hash.startsWith('#/')
}

export function routeHash(route: Route): string {
  if (route.view === 'home') return '#/'
  if (route.view === 'new') return '#/new'
  if (route.view === 'job') return `#/jobs/${route.id}`
  if (route.view === 'replace') return route.lessonId === null ? '#/replace' : `#/replace/${route.lessonId}`
  if (route.view === 'analytics') return `#/analytics/${route.tab}${route.id !== undefined ? `/${route.id}` : ''}${route.query ? `?${route.query}` : ''}`
  return '#/jobs'
}
