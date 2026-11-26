/**
 * The admin dashboard's API (/api/admin/*): upload a recording in chunks, follow the
 * pipeline job, edit its board examples, chapters and callouts, watch the preview, and
 * approve or reject it. The dashboard is a page of the site (https://stayonthetangent.ca/admin,
 * src/admin/), signed in with the site's own account. On the API host, /admin redirects there
 * when ADMIN_SITE_URL is set (`adminDashboardRedirect`); without it (local dev) the built
 * dist-admin/ is still served at /admin (`adminDashboardStatic`).
 *
 * Access (`gate`), in this order:
 * - 404 for every route unless ADMIN_USERNAMES lists someone;
 * - 403 `cross_site_request` when Sec-Fetch-Site is present and is neither same-origin nor
 *   same-site (the site and the API host share the registrable domain, so the dashboard's calls
 *   are same-site; another site's are cross-site, and a typed address is `none`);
 * - 401 `unauthenticated` without a session (the usual tg_session sign-in);
 * - 403 `forbidden` unless the account passes `AdminAccess.isAdmin`: the username, lower-cased,
 *   is in ADMIN_USERNAMES and the account was made before the name was first listed.
 * GET /api/me reports the same rule as `admin: true` (auth.ts), so the site can show the
 * dashboard in the account menu. Under CORS for CORS_ORIGINS like the rest of /api (cors.ts), so
 * the site can read the answers; every write still passes the CSRF guard's Origin check (http.ts).
 *
 * Why the second half: sign-up is open on the API host (learners sign up there), so a listed name
 * that has no account yet could be signed up by anyone. The time each name was first listed is
 * kept in the database (`admin_names`, so a restart doesn't reset it), and an account made at or
 * after that time gets nothing. Each admin therefore signs up first, then the name is listed and
 * the service restarted. At startup the server warns (with counts, never names) about listed
 * names that have no account or whose account came too late.
 *
 * Uploads (see server/README.md, "Admin dashboard and worker"): POST /uploads checks the
 * name, size, free disk space and the two-at-once limit and creates the upload and its job;
 * PUT /uploads/:id/chunks/:n streams one chunk (exactly chunkSize bytes except the last) into
 * its place in UPLOAD_DIR/raw/<uuid><ext>; POST /uploads/:id/complete checks every chunk is in
 * and the size matches, hashes the file as a stream and queues the job.
 *
 * Replacing a live lesson's video (docs/REUPLOAD.md): POST /uploads with a `replaces` block makes a
 * replacement job (job_replacements), refused with 409 stale_base unless it starts from the
 * replacement that is live now; PUT /jobs/:id/extras then also takes `moments`, `posterT` and title
 * callouts; GET /jobs/:id/retime serves the worker's proposed new times; approve answers 409
 * retime_incomplete until every notes and Rewatch moment has a new time and every time fits the new
 * video (retimeGaps); and reject answers 409 already_live for a replacement that failed after its
 * commit reached GitHub main (db.ts replacementWentLive). The jobs list leaves out each replacement's
 * `replaces.base`; GET /jobs/:id has it.
 */
import express from 'express'
import type { Request, RequestHandler, Response, Router } from 'express'
import { randomUUID } from 'node:crypto'
import { open, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Auth } from './auth.ts'
import { contentSecurityPolicy } from './csp.ts'
import { replacementWentLive, type Db, type JobStatus, type LessonJobRecord } from './db.ts'
import { sendError } from './http.ts'
import type { MountAdmin } from './statsTypes.ts'
import {
  DISK_HEADROOM_BYTES,
  MAX_CHUNKS,
  MAX_CONCURRENT_UPLOADS,
  MEDIA_PUBLIC_ORIGIN_DEFAULT,
  SLUG_MAX,
  SLUG_RE,
  UNIT_ID_RE,
  UPLOAD_EXTENSIONS,
  UUID_RE,
  UploadActivity,
  cleanText,
  ensureUploadDirs,
  freeBytes,
  hasFtyp,
  isClientAbort,
  isOctetStream,
  jobOutputsDir,
  parseExtras,
  parseReplaceBase,
  rawFilePath,
  replacementMediaId,
  sha256File,
  toJobJson,
  writeRequestBody,
  type AnswerPair,
  type CalloutKind,
  type JobCallout,
  type JobExtras,
  type ReplaceBaseJson,
  type ReplaceMomentJson,
  type ReplaceMomentKind,
  type StatfsFn,
} from './uploads.ts'

export const ANSWERS_MAX = 50
export const ANSWER_STRING_MAX = 300
export const CHAPTERS_MAX = 50
export const CALLOUTS_MAX = 50
export const CHAPTER_TITLE_MAX = 120
export const CALLOUT_TEXT_MAX = 300
/** A callout is one or two paragraphs. */
export const CALLOUT_PARAGRAPHS_MAX = 2
/** Moments a replacement may re-time (the base's and the extras'). */
export const MOMENTS_MAX = 600
/** A replacement's stored ReplaceBase. */
export const REPLACE_BASE_MAX_BYTES = 128 * 1024
/** POST /uploads with a `replaces` block (up to 600 moments). */
const UPLOAD_JSON_LIMIT = '160kb'
/** 'mcv4u.u2.power-rule': the unit id (UNIT_ID_RE) and a slug. */
export const LESSON_ID_RE = /^[a-z][a-z0-9]{0,15}\.u[1-9][0-9]?(?:-[0-9]+)?\.[a-z0-9]+(?:-[a-z0-9]+)*$/
export const LESSON_ID_MAX = 100
/** e.g. `notes:qr-ex-example` or `rewatch:30.9` */
const MOMENT_KEY_RE = /^[A-Za-z0-9_.:-]{1,120}$/
const MOMENT_LABEL_MAX = 300
const MEDIA_PATH_MAX = 300
/** A lesson file's 720p video: on the site (/media/videos/...) or on the media host (https://.../videos/...). */
const VIDEO_PATH_RE = /^(?:\/media\/videos\/|https:\/\/[a-z0-9.-]+\/videos\/)[A-Za-z0-9][A-Za-z0-9._-]*\.mp4$/
const POSTER_PATH_RE = /^\/media\/posters\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpg|jpeg|png|webp)$/
/** The worker reads these captions from the repo (site/<path>), so only this shape. */
const CAPTIONS_PATH_RE = /^\/media\/captions\/[A-Za-z0-9][A-Za-z0-9._-]*\.vtt$/
/** A base second this close to a moment's key takes that moment (src/content/videoOverride.ts MOMENT_MATCH_SEC). */
const MOMENT_MATCH_SEC = 0.05
/** Times up to this far past the new video's end move onto its end (make_lesson.py END_SLACK). */
const END_SLACK_SEC = 1
/** The worker's result rounds the new video's length to 0.1 s (worker.py, `durationSec`). */
const DURATION_ROUNDING_SEC = 0.05
export const TITLE_MAX = 120
export const SUMMARY_MAX = 500
export const NOTE_MAX = 1000
const FILENAME_MAX = 200
/** Jobs the list returns (newest first). */
const JOBS_LIST_MAX = 100
/** Chapter and callout times are final-video seconds; no lesson is anywhere near 4 hours. */
const VIDEO_SECONDS_MAX = 4 * 60 * 60

/**
 * Sec-Fetch-Site values the gate lets through: the API host itself (dist-admin in local dev) and the
 * site (stayonthetangent.ca, api.* and media.* are one registrable domain). Never cross-site or none.
 */
const ADMIN_FETCH_SITES: ReadonlySet<string> = new Set(['same-origin', 'same-site'])

/** Answers and extras can change until the job is approved (and again after it fails). */
export const EDITABLE_STATUSES: readonly JobStatus[] = ['uploading', 'queued', 'processing', 'ready_for_review', 'failed']

export interface AdminOptions {
  db: Db
  auth: Auth
  /**
   * Who is an admin, made once at startup (createAdminAccess) and shared with auth for /api/me.
   * Default: made here from `adminUsernames`.
   */
  access?: AdminAccess
  /** lower-cased usernames, used only without `access`; empty turns every admin route into a 404 */
  adminUsernames?: readonly string[]
  uploadDir: string
  uploadMaxBytes: number
  uploadChunkBytes: number
  statfs: StatfsFn
  activity: UploadActivity
  now?: () => number
  logInfo?: (msg: string) => void
  /** Startup warnings about the admin list (counts only, never names), used only without `access`. */
  logWarn?: (msg: string) => void
  /** Extra admin routes (the analytics), mounted right behind the gate. */
  mount?: MountAdmin
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * Startup warnings for listed names that can't be used: names with no account (an account signed
 * up now would come too late), and accounts made after their name was listed. Counts only.
 */
export function adminListWarnings(db: Db, listedAt: ReadonlyMap<string, number>): string[] {
  let missing = 0
  let late = 0
  for (const [name, since] of listedAt) {
    const user = db.findUserByUsername(name)
    if (!user) missing++
    else if (user.createdAt >= since) late++
  }
  const out: string[] = []
  if (missing > 0) {
    out.push(
      `[tangent] ADMIN_USERNAMES lists ${plural(missing, 'name', 'names')} with no account. An account signed up under a listed name ` +
        'later gets no admin rights until the person confirms they made it and scripts/admin-relist.ts <name> is run, then a restart ' +
        '(server/README.md, "Who gets in")',
    )
  }
  if (late > 0) {
    out.push(
      `[tangent] ADMIN_USERNAMES lists ${plural(late, 'name', 'names')} whose account was made after the name was listed, so it has no ` +
        'admin rights. Once the person confirms they made it, run scripts/admin-relist.ts <name> and restart (server/README.md, "Who gets in")',
    )
  }
  return out
}

export interface AdminAccess {
  /** name (lower-cased) → when it was first listed (`admin_names`); empty while ADMIN_USERNAMES is unset */
  readonly listedAt: ReadonlyMap<string, number>
  /**
   * The admin gate's rule: the username, lower-cased, is listed and the account was made before the
   * name was first listed. Also behind `admin: true` on GET /api/me (auth.ts).
   */
  isAdmin(user: { username: string; createdAt: number }): boolean
}

/**
 * Syncs ADMIN_USERNAMES into `admin_names` (keeping when each name was first listed, forgetting
 * names taken off the list) and logs the startup warnings (counts only). Once per app.
 */
export function createAdminAccess(opts: {
  db: Db
  adminUsernames: readonly string[]
  now?: () => number
  logWarn?: (msg: string) => void
}): AdminAccess {
  const now = opts.now ?? Date.now
  const listedAt = opts.db.syncAdminNames(opts.adminUsernames, now())
  for (const warning of adminListWarnings(opts.db, listedAt)) opts.logWarn?.(warning)
  return {
    listedAt,
    isAdmin(user) {
      const since = listedAt.get(user.username.toLowerCase())
      // an account made after its name was listed may be someone else who took the name first
      return since !== undefined && user.createdAt < since
    },
  }
}

/**
 * scripts/admin-relist.ts: forget when `name` was first listed, so the next start lists it afresh and an
 * account made after the old listing becomes an admin. Only for a name that has an account; the caller
 * must have checked that the account belongs to that person.
 */
export function relistAdminName(db: Db, name: string): 'relisted' | 'not_listed' | 'no_account' {
  if (!db.findUserByUsername(name)) return 'no_account'
  return db.forgetAdminName(name) ? 'relisted' : 'not_listed'
}

/**
 * After a replacement's commit was reverted (docs/REUPLOAD.md, "Rolling back"): a job that went live
 * (replacementWentLive: published, or failed after its push) goes to rejected, so the server no longer
 * counts its video as the one that plays, and the next replacement of the lesson starts from the one
 * before (or the lesson file's own video). A dry run, or a job that never reached GitHub, is
 * 'not_published'.
 */
export function rollBackReplacement(db: Db, jobId: string, now: number): 'rolled_back' | 'not_a_replacement' | 'not_published' {
  if (!UUID_RE.test(jobId) || !db.findReplacement(jobId)) return 'not_a_replacement'
  const job = db.findJob(jobId)
  if (!job || !replacementWentLive(job)) return 'not_published'
  const updated = db.updateJob(jobId, { status: 'rejected', step: 'rolled-back', note: 'Rolled back: its commit was reverted.' }, now, {
    expectStatus: [job.status],
    log: ['rolled back: its commit was reverted, so the lesson plays the video it had before'],
  })
  return updated ? 'rolled_back' : 'not_published'
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The browser's file name as display text: no folders, no control characters, at most 200 characters. */
export function cleanFilename(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const base = raw.split(/[\\/]/).pop() ?? ''
  const name = cleanText(base, FILENAME_MAX)
  return name ? name : undefined
}

/** '.mov' | '.mp4' | '.m4v' (lower-cased), or undefined. */
export function uploadExtension(filename: string): string | undefined {
  const m = /\.([A-Za-z0-9]+)$/.exec(filename)
  const ext = m ? `.${m[1]?.toLowerCase()}` : ''
  return (UPLOAD_EXTENSIONS as readonly string[]).includes(ext) ? ext : undefined
}

function answerString(raw: unknown, required: boolean): string | undefined | null {
  if (raw === undefined || raw === null || raw === '') return required ? null : undefined
  if (typeof raw !== 'string') return null
  const text = cleanText(raw, ANSWER_STRING_MAX)
  if (text === undefined || (required && text === '')) return null
  return text
}

/** One board example in check_answers.py --job format, or null when malformed. Unknown keys are dropped. */
export function cleanAnswerPair(raw: unknown): AnswerPair | null {
  if (!isRecord(raw)) return null
  const label = answerString(raw.label, false)
  const f = answerString(raw.f, true)
  const answer = answerString(raw.answer, true)
  if (label === null || !f || !answer) return null
  if (raw.kind !== 'derivative' && raw.kind !== 'equal' && raw.kind !== 'value') return null
  const variable = raw.var === undefined || raw.var === '' ? 'x' : raw.var
  if (typeof variable !== 'string' || !/^[A-Za-z]$/.test(variable)) return null
  const pair: AnswerPair = { label: label ?? '', kind: raw.kind, f, answer, var: variable }
  if (raw.at !== undefined && raw.at !== null && raw.at !== '') {
    if (typeof raw.at === 'number') {
      if (!Number.isFinite(raw.at)) return null
      pair.at = raw.at
    } else {
      const at = answerString(raw.at, true)
      if (!at) return null
      pair.at = at
    }
  }
  if (raw.order !== undefined && raw.order !== null) {
    if (typeof raw.order !== 'number' || !Number.isInteger(raw.order) || raw.order < 1 || raw.order > 5) return null
    pair.order = raw.order
  }
  if (raw.positive !== undefined && raw.positive !== null) {
    if (typeof raw.positive !== 'boolean') return null
    pair.positive = raw.positive
  }
  return pair
}

export function cleanAnswers(body: unknown): AnswerPair[] | undefined {
  const pairs: unknown = isRecord(body) ? body.pairs : undefined
  if (!Array.isArray(pairs) || pairs.length > ANSWERS_MAX) return undefined
  const out: AnswerPair[] = []
  for (const raw of pairs) {
    const pair = cleanAnswerPair(raw)
    if (!pair) return undefined
    out.push(pair)
  }
  return out
}

const isSeconds = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= VIDEO_SECONDS_MAX

/**
 * Callout text: one or two paragraphs (a blank line between them, as the hand-built lessons write
 * them), at most 300 characters. Tabs become spaces, line ends are trimmed and longer runs of blank
 * lines become one. Undefined when empty, too long or more than two paragraphs.
 */
export function cleanCalloutText(raw: unknown): string | undefined {
  const text = cleanText(raw, CALLOUT_TEXT_MAX, { multiline: true })
  if (!text) return undefined
  const tidy = text
    .replace(/\t/g, ' ')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
  return tidy.split('\n\n').length > CALLOUT_PARAGRAPHS_MAX ? undefined : tidy
}

/** One callout {t, until, kind, text} of one of `kinds`, or undefined when malformed. */
function cleanCallout(c: unknown, kinds: readonly CalloutKind[]): JobCallout | undefined {
  if (!isRecord(c) || !isSeconds(c.t) || !isSeconds(c.until) || c.until <= c.t) return undefined
  if (!kinds.includes(c.kind as CalloutKind)) return undefined
  const text = cleanCalloutText(c.text)
  if (!text) return undefined
  return { t: c.t, until: c.until, kind: c.kind as CalloutKind, text }
}

function cleanChapters(raw: unknown): { t: number; title: string }[] | undefined {
  if (!Array.isArray(raw) || raw.length > CHAPTERS_MAX) return undefined
  const out: { t: number; title: string }[] = []
  for (const c of raw) {
    if (!isRecord(c) || !isSeconds(c.t)) return undefined
    const title = cleanText(c.title, CHAPTER_TITLE_MAX)
    if (!title) return undefined
    out.push({ t: c.t, title })
  }
  return out
}

/**
 * A replacement job's moments: [lesson-file seconds, new-video seconds or null (not in the new
 * video)], at most 600, sorted by the first; undefined when malformed or a time is listed twice.
 */
export function cleanMoments(raw: unknown): [number, number | null][] | undefined {
  if (!Array.isArray(raw) || raw.length > MOMENTS_MAX) return undefined
  const out: [number, number | null][] = []
  for (const m of raw) {
    if (!Array.isArray(m) || m.length !== 2 || !isSeconds(m[0]) || !(m[1] === null || isSeconds(m[1]))) return undefined
    out.push([m[0], m[1] as number | null])
  }
  out.sort((a, b) => a[0] - b[0])
  for (let i = 1; i < out.length; i++) if (out[i][0] === out[i - 1][0]) return undefined
  return out
}

const CALLOUT_KINDS_NEW: readonly CalloutKind[] = ['correction', 'key-step']
const CALLOUT_KINDS_REPLACE: readonly CalloutKind[] = ['correction', 'key-step', 'title']

/**
 * Chapters and callouts in final-video seconds, sorted by time; undefined when anything is malformed.
 * Callout text may have two paragraphs. A replacement job (`replace`) also takes `title` callouts,
 * `moments` (cleanMoments) and `posterT` (seconds or null); a new lesson's job refuses those (an
 * empty `moments` or a null `posterT` is ignored), so generated lessons keep to correction and key-step.
 */
export function cleanExtras(body: unknown, opts: { replace?: boolean } = {}): JobExtras | undefined {
  if (!isRecord(body)) return undefined
  const chapters = cleanChapters(body.chapters ?? [])
  const callouts = body.callouts ?? []
  if (!chapters || !Array.isArray(callouts) || callouts.length > CALLOUTS_MAX) return undefined
  const kinds = opts.replace ? CALLOUT_KINDS_REPLACE : CALLOUT_KINDS_NEW
  const out: JobExtras = { chapters, callouts: [] }
  for (const c of callouts) {
    const callout = cleanCallout(c, kinds)
    if (!callout) return undefined
    out.callouts.push(callout)
  }
  out.chapters.sort((a, b) => a.t - b.t)
  out.callouts.sort((a, b) => a.t - b.t)
  const rawMoments = body.moments ?? []
  const posterT = body.posterT ?? null
  if (opts.replace) {
    const moments = cleanMoments(rawMoments)
    if (!moments || !(posterT === null || isSeconds(posterT))) return undefined
    out.moments = moments
    out.posterT = posterT
  } else if (!Array.isArray(rawMoments) || rawMoments.length > 0 || posterT !== null) {
    return undefined
  }
  return out
}

// ---------------------------------------------------------------------------
// Replacing a live lesson's video (POST /uploads `replaces`; src/admin/replaceTypes.ts)
// ---------------------------------------------------------------------------

const MOMENT_KINDS: readonly ReplaceMomentKind[] = ['chapter', 'notes', 'rewatch', 'callout']
const isUuidOrNull = (v: unknown): v is string | null => v === null || (typeof v === 'string' && UUID_RE.test(v))
const isLength = (v: unknown): v is number => isSeconds(v) && v > 0

/** A path or URL from the dashboard's bundled course, checked against `re`; '' only when `optional`. */
function mediaPath(raw: unknown, re: RegExp, optional = false): string | undefined {
  if (typeof raw !== 'string') return undefined
  if (raw === '') return optional ? '' : undefined
  return raw.length <= MEDIA_PATH_MAX && re.test(raw) ? raw : undefined
}

function cleanReplaceBase(raw: unknown): ReplaceBaseJson | undefined {
  if (!isRecord(raw) || !isRecord(raw.live)) return undefined
  const live = raw.live
  if (!isUuidOrNull(raw.overrideJobId) || !isLength(raw.durationSec) || !isLength(live.durationSec)) return undefined
  const srcSd = mediaPath(raw.srcSd, VIDEO_PATH_RE)
  // what plays now: the lesson file's own video, or the live override's on the media host
  const src = mediaPath(live.src, VIDEO_PATH_RE)
  const poster = mediaPath(live.poster, POSTER_PATH_RE, true)
  const captions = mediaPath(live.captions, CAPTIONS_PATH_RE, true)
  if (srcSd === undefined || src === undefined || poster === undefined || captions === undefined) return undefined
  if (!Array.isArray(live.callouts) || live.callouts.length > CALLOUTS_MAX) return undefined
  const callouts: JobCallout[] = []
  for (const c of live.callouts) {
    const callout = cleanCallout(c, CALLOUT_KINDS_REPLACE)
    if (!callout) return undefined
    callouts.push(callout)
  }
  const chapters = cleanChapters(raw.chapters)
  if (!chapters || typeof raw.chaptersLocked !== 'boolean') return undefined
  if (!Array.isArray(raw.moments) || raw.moments.length > MOMENTS_MAX) return undefined
  const moments: ReplaceMomentJson[] = []
  const keys = new Set<string>()
  for (const m of raw.moments) {
    if (!isRecord(m) || !MOMENT_KINDS.includes(m.kind as ReplaceMomentKind)) return undefined
    if (typeof m.key !== 'string' || !MOMENT_KEY_RE.test(m.key) || keys.has(m.key)) return undefined
    const label = cleanText(m.label, MOMENT_LABEL_MAX)
    if (label === undefined || !isSeconds(m.base) || !isSeconds(m.live)) return undefined
    keys.add(m.key)
    moments.push({ kind: m.kind as ReplaceMomentKind, key: m.key, label, base: m.base, live: m.live })
  }
  return {
    overrideJobId: raw.overrideJobId,
    durationSec: raw.durationSec,
    srcSd,
    live: { src, poster, captions, durationSec: live.durationSec, callouts },
    chapters,
    chaptersLocked: raw.chaptersLocked,
    moments,
  }
}

export interface CleanReplace {
  lessonId: string
  mode: 'final' | 'raw'
  captions: 'new' | 'keep'
  poster: 'new' | 'keep'
  base: ReplaceBaseJson
  /** `base` as stored (at most REPLACE_BASE_MAX_BYTES) */
  baseJson: string
}

/**
 * The `replaces` block of POST /uploads (replaceTypes.ts ReplaceStart), checked and normalised, or
 * undefined (400 invalid_replaces). The upload's own unitId, slug, title and summary stay the
 * lesson's current values; mode, captions and poster have no default.
 */
export function cleanReplace(raw: unknown): CleanReplace | undefined {
  if (!isRecord(raw)) return undefined
  const { lessonId, mode, captions, poster } = raw
  if (typeof lessonId !== 'string' || lessonId.length > LESSON_ID_MAX || !LESSON_ID_RE.test(lessonId)) return undefined
  if (mode !== 'final' && mode !== 'raw') return undefined
  if (captions !== 'new' && captions !== 'keep') return undefined
  if (poster !== 'new' && poster !== 'keep') return undefined
  const base = cleanReplaceBase(raw.base)
  if (!base) return undefined
  const baseJson = JSON.stringify(base)
  if (Buffer.byteLength(baseJson) > REPLACE_BASE_MAX_BYTES) return undefined
  return { lessonId, mode, captions, poster, base, baseJson }
}

/**
 * Why a replacement job can't be approved yet (empty: it can): every notes and Rewatch moment of the
 * lesson needs a new time or "not in the new video" in `extras.moments` (matched by its lesson-file
 * second, like mapVideoTime), and when the notes follow the chapters, the new video keeps their count
 * and titles.
 *
 * With `newDurationSec` (the worker's processing result), every time must also fit the videos the way
 * make_video_override.py checks them at publish, so a job it would refuse is caught here, while it can
 * still be fixed: moment keys within the lesson file's video, new times, chapter starts and callout
 * starts at most END_SLACK past the new video's end, and the poster frame (when the job makes a new
 * poster) within it.
 */
export function retimeGaps(
  base: ReplaceBaseJson,
  extras: JobExtras,
  opts: { newDurationSec?: number | null; poster?: 'new' | 'keep' } = {},
): string[] {
  const gaps: string[] = []
  const moments = extras.moments ?? []
  const keys = moments.map((m) => m[0])
  const missing = (base.moments ?? []).filter(
    (m) => (m.kind === 'notes' || m.kind === 'rewatch') && !keys.some((k) => Math.abs(k - m.base) <= MOMENT_MATCH_SEC + 1e-6),
  )
  if (missing.length > 0) gaps.push(`${missing.length} notes or Rewatch moment(s) have no new time`)
  if (base.chaptersLocked) {
    const want = (base.chapters ?? []).map((c) => c.title)
    const got = extras.chapters.map((c) => c.title)
    if (got.length !== want.length || want.some((title, i) => got[i] !== title)) {
      gaps.push(`the notes follow the chapters, so the new video needs the same ${want.length} chapter titles`)
    }
  }
  if (typeof base.durationSec === 'number') {
    const outside = keys.filter((k) => k > base.durationSec + 1e-6).length
    if (outside > 0) gaps.push(`${outside} moment(s) are past the end of the lesson file's ${base.durationSec} s video`)
  }
  const newDuration = opts.newDurationSec
  if (typeof newDuration === 'number' && Number.isFinite(newDuration) && newDuration > 0) {
    // the worker rounds the length to 0.1 s, so the real end may be up to 0.05 s earlier
    const end = newDuration + END_SLACK_SEC - DURATION_ROUNDING_SEC
    const late: [string, number][] = [
      ['new moment time(s)', moments.filter(([, v]) => v !== null && v > end).length],
      ['chapter start(s)', extras.chapters.filter((c) => c.t > end).length],
      ['callout start(s)', extras.callouts.filter((c) => c.t >= end).length],
    ]
    for (const [what, n] of late) {
      if (n > 0) gaps.push(`${n} ${what} past the end of the new ${newDuration} s video`)
    }
    const posterT = extras.posterT ?? null
    if (opts.poster === 'new' && posterT !== null && posterT > newDuration) {
      gaps.push(`the poster frame at ${posterT} s is past the end of the new ${newDuration} s video`)
    }
  }
  return gaps
}

/** The new video's length in seconds from a job's processing result (worker.py), or null. */
function processedDuration(job: LessonJobRecord): number | null {
  if (job.resultJson === null) return null
  try {
    const result: unknown = JSON.parse(job.resultJson)
    const d = isRecord(result) ? result.durationSec : undefined
    return typeof d === 'number' && Number.isFinite(d) && d > 0 ? d : null
  } catch {
    return null
  }
}

function param(req: Request, name: string): string {
  const v: unknown = req.params[name]
  return typeof v === 'string' ? v : ''
}

function chunkIndex(raw: string): number | undefined {
  if (!/^\d{1,9}$/.test(raw)) return undefined
  const n = Number(raw)
  return Number.isSafeInteger(n) ? n : undefined
}

function isMissingFile(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 'ENOENT'
}

export function createAdminRouter(opts: AdminOptions): Router {
  const { db, auth, uploadDir, uploadMaxBytes, uploadChunkBytes, statfs, activity } = opts
  const now = opts.now ?? Date.now
  const logInfo = opts.logInfo ?? (() => {})
  const access = opts.access ?? createAdminAccess({ db, adminUsernames: opts.adminUsernames ?? [], now, logWarn: opts.logWarn })
  const { listedAt } = access

  const router = express.Router()

  const gate: RequestHandler = (req, res, next) => {
    if (listedAt.size === 0) return sendError(res, 404, 'not_found')
    const site = req.get('sec-fetch-site')
    if (site !== undefined && !ADMIN_FETCH_SITES.has(site)) return sendError(res, 403, 'cross_site_request')
    const user = auth.currentUser(req)
    if (!user) return sendError(res, 401, 'unauthenticated')
    if (!access.isAdmin(user)) return sendError(res, 403, 'forbidden')
    next()
  }
  router.use(gate)
  opts.mount?.(router, { listedAt })

  const smallJson = express.json({ limit: '16kb' })
  const uploadJson = express.json({ limit: UPLOAD_JSON_LIMIT })
  const editJson = express.json({ limit: '256kb' })

  function findJob(req: Request, res: Response): LessonJobRecord | undefined {
    const id = param(req, 'id')
    const job = UUID_RE.test(id) ? db.findJob(id) : undefined
    if (!job) sendError(res, 404, 'not_found')
    return job
  }

  router.get('/me', (req, res) => {
    const user = auth.currentUser(req)
    res.json({ username: user?.username ?? '', admin: true })
  })

  /**
   * A new lesson's recording, or (with `replaces`) a new video for a live lesson. A replacement
   * keeps the lesson's unitId, slug, title and summary in the usual fields, gets the media id
   * <slug>-<first 8 of the job id>, and is refused with 409 stale_base unless it starts from the
   * replacement that is live now (`base.overrideJobId`, null for the lesson's own video).
   */
  router.post('/uploads', uploadJson, async (req, res) => {
    const body: unknown = req.body
    if (!isRecord(body)) return sendError(res, 400, 'invalid_body')
    const filename = cleanFilename(body.filename)
    if (filename === undefined) return sendError(res, 400, 'invalid_filename')
    const ext = uploadExtension(filename)
    if (ext === undefined) return sendError(res, 400, 'invalid_extension')
    const size = body.size
    if (typeof size !== 'number' || !Number.isSafeInteger(size) || size < 1 || size > uploadMaxBytes) {
      return sendError(res, 400, 'invalid_size')
    }
    const chunks = Math.ceil(size / uploadChunkBytes)
    if (chunks > MAX_CHUNKS) return sendError(res, 400, 'invalid_size')
    const unitId = body.unitId
    if (typeof unitId !== 'string' || !UNIT_ID_RE.test(unitId)) return sendError(res, 400, 'invalid_unit')
    const slug = body.slug
    if (typeof slug !== 'string' || slug.length > SLUG_MAX || !SLUG_RE.test(slug)) return sendError(res, 400, 'invalid_slug')
    const title = cleanText(body.title, TITLE_MAX)
    if (!title) return sendError(res, 400, 'invalid_title')
    // make_lesson.py needs a summary for the lesson card, so an empty one is refused here
    const summary = cleanText(body.summary ?? '', SUMMARY_MAX)
    if (!summary) return sendError(res, 400, 'invalid_summary')
    const replace = body.replaces === undefined || body.replaces === null ? undefined : cleanReplace(body.replaces)
    if (replace === undefined && body.replaces !== undefined && body.replaces !== null) return sendError(res, 400, 'invalid_replaces')

    await ensureUploadDirs(uploadDir)
    const free = await freeBytes(statfs, uploadDir)

    // From here to createUploadJob nothing awaits, so two requests can't both take the last slot.
    // One active job per slug, a new lesson's or a replacement's.
    if (db.findActiveJobBySlug(slug)) return sendError(res, 409, 'job_exists')
    // the dashboard's bundled course must know the replacement that is live now (else redeploy it first)
    if (replace && (db.latestPublishedReplacement(replace.lessonId)?.id ?? null) !== replace.base.overrideJobId) {
      return sendError(res, 409, 'stale_base')
    }
    const uploading = db.listUploadsByStatus('uploading')
    if (uploading.length >= MAX_CONCURRENT_UPLOADS) return sendError(res, 409, 'too_many_uploads')
    // space the other unfinished uploads will still take
    const reserved = uploading.reduce((sum, u) => sum + Math.max(0, u.size - u.received.length * u.chunkSize), 0)
    if (free < size + reserved + DISK_HEADROOM_BYTES) return sendError(res, 507, 'insufficient_storage')

    const uploadId = randomUUID()
    const jobId = randomUUID()
    const mediaId = replace ? replacementMediaId(slug, jobId) : undefined
    const user = auth.currentUser(req)
    const t = now()
    db.createUploadJob(
      { id: uploadId, filename, ext, size, chunkSize: uploadChunkBytes, chunks, createdBy: user?.id ?? null },
      { id: jobId, unitId, slug, title, summary, lessonId: replace ? replace.lessonId : `${unitId}.${slug}`, createdBy: user?.id ?? null },
      t,
      replace && mediaId
        ? { mediaId, mode: replace.mode, captions: replace.captions, poster: replace.poster, baseJson: replace.baseJson }
        : undefined,
    )
    try {
      // the on-disk name is the upload's UUID; chunks are written into it in place
      await writeFile(rawFilePath(uploadDir, { id: uploadId, ext }), new Uint8Array(0), { flag: 'wx' })
    } catch (err) {
      db.setUploadStatus(uploadId, 'expired', t, { from: ['uploading'] })
      db.updateJob(jobId, { status: 'failed', step: 'upload_failed' }, t, { log: ['the server could not create the upload file'] })
      throw err
    }
    logInfo(`[tangent] job ${jobId}: upload started${replace ? ' (a replacement video)' : ''}`)
    res.status(201).json({ uploadId, jobId, chunkSize: uploadChunkBytes, chunks, ...(mediaId ? { mediaId } : {}) })
  })

  router.put('/uploads/:id/chunks/:n', async (req, res) => {
    if (!isOctetStream(req)) return sendError(res, 415, 'unsupported_media_type')
    const id = param(req, 'id')
    const upload = UUID_RE.test(id) ? db.findUpload(id) : undefined
    if (!upload) return sendError(res, 404, 'not_found')
    const n = chunkIndex(param(req, 'n'))
    if (n === undefined || n >= upload.chunks) return sendError(res, 400, 'invalid_chunk')
    if (upload.status !== 'uploading') return sendError(res, 409, 'upload_closed')
    if (activity.completing.has(id)) return sendError(res, 409, 'upload_busy')
    const expected = n === upload.chunks - 1 ? upload.size - n * upload.chunkSize : upload.chunkSize
    const declared = req.get('content-length')
    if (declared !== undefined && Number(declared) !== expected) return sendError(res, 400, 'invalid_chunk_size')

    activity.beginWrite(id)
    try {
      let fh
      try {
        fh = await open(rawFilePath(uploadDir, upload), 'r+')
      } catch (err) {
        if (isMissingFile(err)) return sendError(res, 409, 'upload_closed')
        throw err
      }
      // A repeat overwrites the chunk in place: until it has fully arrived again it doesn't count,
      // so a rewrite cut off half way can't leave a broken chunk marked as received.
      const wasReceived = db.forgetChunk(id, n, now())
      let result
      try {
        result = await writeRequestBody(req, fh, {
          position: n * upload.chunkSize,
          maxBytes: expected,
          // an MP4 / QuickTime file has `ftyp` at bytes 4-8; the worker's ffprobe checks the rest
          head: n === 0 ? { bytes: 8, ok: hasFtyp } : undefined,
        })
      } catch (err) {
        // The browser hung up part way (lid closed, connection lost): nobody to answer, nothing to
        // log. The chunk stays forgotten and the dashboard sends it again.
        if (isClientAbort(req, err)) return
        throw err
      } finally {
        await fh.close()
      }
      if (result.rejected) {
        // nothing was written, so the earlier copy of this chunk is still good
        if (wasReceived) db.markChunkReceived(id, n, now())
        return sendError(res, 400, 'invalid_file')
      }
      if (result.bytes !== expected) return sendError(res, 400, 'invalid_chunk_size')
    } finally {
      activity.endWrite(id)
    }
    const received = db.markChunkReceived(id, n, now())
    if (!received) return sendError(res, 409, 'upload_closed')
    res.json({ ok: true, receivedCount: received.length, chunks: upload.chunks })
  })

  router.get('/uploads/:id', (req, res) => {
    const id = param(req, 'id')
    const upload = UUID_RE.test(id) ? db.findUpload(id) : undefined
    if (!upload) return sendError(res, 404, 'not_found')
    res.json({ received: upload.received, chunks: upload.chunks, chunkSize: upload.chunkSize, size: upload.size, status: upload.status })
  })

  /** Hashes the finished file and queues the job; resolves with the sha256. */
  async function finishUpload(uploadId: string): Promise<string> {
    const upload = db.findUpload(uploadId)
    if (!upload) throw new Error('upload vanished')
    const sha256 = await sha256File(rawFilePath(uploadDir, upload))
    const t = now()
    if (db.setUploadStatus(uploadId, 'complete', t, { from: ['uploading'], sha256 })) {
      db.updateJob(upload.jobId, { status: 'queued', step: 'uploaded' }, t, {
        expectStatus: ['uploading'],
        log: ['upload complete; queued for the worker'],
      })
      logInfo(`[tangent] job ${upload.jobId}: upload complete, queued`)
    }
    return sha256
  }

  router.post('/uploads/:id/complete', smallJson, async (req, res) => {
    const id = param(req, 'id')
    const upload = UUID_RE.test(id) ? db.findUpload(id) : undefined
    if (!upload) return sendError(res, 404, 'not_found')
    const pending = activity.completing.get(id)
    if (pending) return res.json({ ok: true, sha256: await pending })
    if ((upload.status === 'complete' || upload.status === 'downloaded') && upload.sha256) {
      return res.json({ ok: true, sha256: upload.sha256 })
    }
    if (upload.status !== 'uploading') return sendError(res, 409, 'upload_closed')
    if (activity.isWriting(id)) return sendError(res, 409, 'upload_busy')
    if (upload.received.length !== upload.chunks) return sendError(res, 409, 'incomplete')
    let size: number
    try {
      size = (await stat(rawFilePath(uploadDir, upload))).size
    } catch (err) {
      if (isMissingFile(err)) return sendError(res, 409, 'upload_closed')
      throw err
    }
    if (size !== upload.size) return sendError(res, 409, 'size_mismatch')
    // a second request for the same upload waits for this one instead of hashing again
    const again = activity.completing.get(id)
    if (again) return res.json({ ok: true, sha256: await again })
    // checked again after the await above; from here new chunk writes and cancels see `completing` and stop
    if (activity.isWriting(id)) return sendError(res, 409, 'upload_busy')
    // a cancel may have landed during the stat; hashing on would answer "queued" for a rejected job
    if (db.findUpload(id)?.status !== 'uploading') return sendError(res, 409, 'upload_closed')
    const work = finishUpload(id)
    activity.completing.set(id, work)
    try {
      res.json({ ok: true, sha256: await work })
    } finally {
      activity.completing.delete(id)
    }
  })

  /**
   * Cancels an unfinished upload: frees its upload slot and slug, deletes what was sent, and marks
   * the job rejected. 409 upload_busy while a chunk is being written or the upload is completing
   * (the dashboard retries), 409 upload_closed once it is no longer uploading.
   */
  router.post('/uploads/:id/cancel', smallJson, async (req, res) => {
    const id = param(req, 'id')
    const upload = UUID_RE.test(id) ? db.findUpload(id) : undefined
    if (!upload) return sendError(res, 404, 'not_found')
    if (upload.status !== 'uploading') return sendError(res, 409, 'upload_closed')
    // has() covers the final hash too: cancelling then would reject a job that /complete reports as queued
    if (activity.has(id)) return sendError(res, 409, 'upload_busy')
    // no await between the checks above and this status change, so no chunk write or completion can start in between
    const t = now()
    if (!db.setUploadStatus(id, 'expired', t, { from: ['uploading'] })) return sendError(res, 409, 'upload_closed')
    db.updateJob(upload.jobId, { status: 'rejected', step: 'upload_cancelled' }, t, {
      expectStatus: ['uploading'],
      log: ['upload cancelled from the dashboard'],
    })
    await rm(rawFilePath(uploadDir, upload), { force: true })
    logInfo(`[tangent] job ${upload.jobId}: upload cancelled`)
    res.json({ ok: true })
  })

  // the list leaves out each replacement's stored base (up to 128 KB a job; the dashboard polls this)
  router.get('/jobs', async (_req, res) => {
    const jobs = db.listJobs(JOBS_LIST_MAX)
    res.json({ jobs: await Promise.all(jobs.map((job) => toJobJson(db, uploadDir, job, { base: false }))) })
  })

  router.get('/jobs/:id', async (req, res) => {
    const job = findJob(req, res)
    if (!job) return
    res.json(await toJobJson(db, uploadDir, job, { log: true }))
  })

  /** Applies an edit if `job` is in one of `allowed`; answers 409 otherwise. */
  async function editJob(
    res: Response,
    job: LessonJobRecord,
    allowed: readonly JobStatus[],
    patch: Parameters<Db['updateJob']>[1],
    log: string,
  ): Promise<void> {
    const updated = db.updateJob(job.id, patch, now(), { expectStatus: allowed, log: [log] })
    if (!updated) return sendError(res, 409, 'invalid_state')
    res.json({ ok: true, job: await toJobJson(db, uploadDir, updated, { log: true }) })
  }

  router.put('/jobs/:id/answers', editJson, async (req, res) => {
    const pairs = cleanAnswers(req.body)
    if (!pairs) return sendError(res, 400, 'invalid_answers')
    const job = findJob(req, res)
    if (!job) return
    await editJob(res, job, EDITABLE_STATUSES, { answersJson: JSON.stringify(pairs) }, `board examples saved (${pairs.length})`)
  })

  router.put('/jobs/:id/extras', editJson, async (req, res) => {
    const job = findJob(req, res)
    if (!job) return
    const replace = db.findReplacement(job.id) !== undefined
    const extras = cleanExtras(req.body, { replace })
    if (!extras) return sendError(res, 400, 'invalid_extras')
    const what = `${extras.chapters.length} chapters, ${extras.callouts.length} callouts`
    await editJob(
      res,
      job,
      EDITABLE_STATUSES,
      { extrasJson: JSON.stringify(extras) },
      replace
        ? `new times saved (${what}, ${extras.moments?.length ?? 0} moments)`
        : `chapters and callouts saved (${what})`,
    )
  })

  const files: [string, string, string][] = [
    ['preview', 'preview.mp4', 'video/mp4'],
    ['captions', 'captions.vtt', 'text/vtt; charset=utf-8'],
    ['poster', 'poster.jpg', 'image/jpeg'],
    // a replacement job's proposed new times (media/pipeline/retime.py)
    ['retime', 'retime.json', 'application/json; charset=utf-8'],
  ]
  for (const [route, name, type] of files) {
    router.get(`/jobs/:id/${route}`, (req, res, next) => {
      const job = findJob(req, res)
      if (!job) return
      // send keeps a Content-Type that is already set; no-store comes from the /api router
      res.setHeader('Content-Type', type)
      res.sendFile(join(jobOutputsDir(uploadDir, job.id), name), { cacheControl: false, dotfiles: 'deny' }, (err) => {
        // once streaming has started, an error is the player hanging up (seeking): nothing to answer
        if (err && !res.headersSent) next(err)
      })
    })
  }

  function decide(to: 'approved' | 'rejected', from: readonly JobStatus[]): RequestHandler {
    return async (req, res) => {
      const body: unknown = req.body
      const note = cleanText(isRecord(body) ? (body.note ?? '') : '', NOTE_MAX, { multiline: true })
      if (!isRecord(body) || note === undefined) return sendError(res, 400, 'invalid_note')
      const job = findJob(req, res)
      if (!job) return
      const replacement = from.includes(job.status) ? db.findReplacement(job.id) : undefined
      // a replacement goes live only once everything on the site that points into the video has its new
      // time, inside the new video
      if (to === 'approved' && replacement) {
        const gaps = retimeGaps(parseReplaceBase(replacement.baseJson), parseExtras(job.extrasJson, true), {
          newDurationSec: processedDuration(job),
          poster: replacement.poster,
        })
        if (gaps.length > 0) return sendError(res, 409, 'retime_incomplete')
      }
      // a replacement that failed after its push is on GitHub main and goes out with the next site
      // publish: rejecting it would make the server forget the video that plays (docs/REUPLOAD.md)
      if (to === 'rejected' && replacement && replacementWentLive(job)) return sendError(res, 409, 'already_live')
      const updated = db.updateJob(job.id, { status: to, step: to, note: note === '' ? undefined : note }, now(), {
        expectStatus: from,
        log: [to === 'approved' ? 'approved for publishing' : 'rejected'],
      })
      if (!updated) return sendError(res, 409, 'invalid_state')
      if (to === 'rejected') {
        // a recording the worker hasn't taken (still queued, or failed before its download) isn't wanted now
        const upload = db.findUploadForJob(job.id)
        if (upload && upload.status === 'complete' && db.setUploadStatus(upload.id, 'deleted', now(), { from: ['complete'] })) {
          await rm(rawFilePath(uploadDir, upload), { force: true })
        }
      }
      logInfo(`[tangent] job ${job.id}: ${to}`)
      res.json({ ok: true, job: await toJobJson(db, uploadDir, updated, { log: true }) })
    }
  }

  router.post('/jobs/:id/approve', smallJson, decide('approved', ['ready_for_review']))
  router.post('/jobs/:id/reject', smallJson, decide('rejected', ['queued', 'ready_for_review', 'failed']))

  return router
}

/**
 * ADMIN_SITE_URL: where /admin on the API host sends browsers now that the dashboard is a page of
 * the site, e.g. https://stayonthetangent.ca/admin. An absolute http(s) URL with no user name or
 * password, else undefined (unset, empty or unusable: /admin keeps serving dist-admin).
 */
export function parseAdminSiteUrl(raw: string | undefined): string | undefined {
  const v = raw?.trim() ?? ''
  if (v === '') return undefined
  let url: URL
  try {
    url = new URL(v)
  } catch {
    return undefined
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username !== '' || url.password !== '') return undefined
  return url.href
}

/**
 * /admin (and everything under it) on the API host once ADMIN_SITE_URL is set: a 302 to the
 * dashboard on the site. The browser keeps an old bookmark's #/jobs/... fragment across the redirect.
 */
export function adminDashboardRedirect(siteUrl: string): RequestHandler {
  return (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Robots-Tag', 'noindex')
    res.redirect(302, siteUrl)
  }
}

/**
 * Where the dashboard bundle's re-timing player loads a lesson's LIVE video from (RetimePanel.tsx,
 * replace.ts liveMediaUrl): the site for a /media/... path (src/admin/replace.ts SITE_ORIGIN) and the
 * media host for a replaced video (the origin of src/content/videoOverride.ts MEDIA_VIDEOS_URL, which
 * is also the server's MEDIA_PUBLIC_ORIGIN_DEFAULT). The server can't import those two files: they
 * import other src files without the .ts extension, which tsconfig.node.json's nodenext resolution
 * refuses. So the site origin is written here once, and admin.test.ts checks both against the bundle.
 */
export const DASHBOARD_MEDIA_ORIGINS: readonly string[] = ['https://stayonthetangent.ca', MEDIA_PUBLIC_ORIGIN_DEFAULT]

/**
 * The built dashboard (vite.admin.config.ts → dist-admin/), mounted at /admin on the API host when
 * ADMIN_SITE_URL is unset (local dev): admin.html for /admin/ (and for any extension-less path
 * under it, so a reload of a client route works), hashed /admin/assets/* cached for a year,
 * everything marked noindex.
 *
 * Its responses carry their own Content-Security-Policy in place of the app's: admin.html's inline
 * theme script by hash (read from the built file and re-checked after a rebuild, like the site's
 * index.html in production), and media-src/img-src for `mediaOrigins` (the app's CSP_MEDIA_ORIGINS)
 * plus DASHBOARD_MEDIA_ORIGINS. Every other response keeps the app's header.
 */
export function adminDashboardStatic(dir: string, opts: { mediaOrigins?: readonly string[] } = {}): Router {
  const router = express.Router()
  const indexFile = join(dir, 'admin.html')
  const mediaOrigins = [...new Set([...(opts.mediaOrigins ?? []), ...DASHBOARD_MEDIA_ORIGINS])]
  // replaces the header the app's middleware set: the document's policy governs its subresources
  router.use(contentSecurityPolicy({ indexFile, mediaOrigins }))
  router.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex')
    next()
  })
  router.use(
    '/assets',
    express.static(join(dir, 'assets'), { index: false, redirect: false, fallthrough: false, immutable: true, maxAge: '1y' }),
  )
  router.use(
    express.static(dir, {
      index: 'admin.html',
      dotfiles: 'ignore',
      maxAge: '1h',
      setHeaders(res: Response, path: string) {
        if (path.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache')
      },
    }),
  )
  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    if (/\.[A-Za-z0-9]+$/.test(req.path)) return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(indexFile, (err) => {
      if (err && !res.headersSent) next(err)
    })
  })
  return router
}
