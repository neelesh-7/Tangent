/**
 * Shared pieces of the admin dashboard (admin.ts) and the pipeline worker API (worker.ts):
 * settings, on-disk paths, streaming request bodies to disk, sha256 of a file, the Job JSON
 * both clients read, and the timed housekeeping (stale-job sweep, file cleanup).
 *
 * On disk, under UPLOAD_DIR:
 *   raw/<uploadUuid><ext>        the teacher's recording while it waits for the worker
 *   outputs/<jobId>/<name>       what the worker sent back (preview.mp4, poster.jpg, ...)
 * and under MEDIA_DIR:
 *   videos/<slug>-720p.mp4       published lesson videos (https://media.stayonthetangent.ca/videos/...)
 *   videos/<mediaId>-720p.mp4    a replaced lesson video, mediaId = <slug>-<first 8 of the job id>
 *                                (a new name every time: nothing is overwritten, the old file stays)
 *
 * File names on disk are always server-made (UUIDs, fixed names, validated slugs); the
 * browser's file name is display text only. Logs name job ids only: never tokens, cookies,
 * usernames or file contents.
 */
import type { Request } from 'express'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, readdir, rm, stat, statfs as fsStatfs, type FileHandle } from 'node:fs/promises'
import { join } from 'node:path'
import type { Db, LessonJobRecord, UploadRecord } from './db.ts'

export const UPLOAD_EXTENSIONS = ['.mov', '.mp4', '.m4v'] as const
/** 2 GiB. The largest recording so far is 1,431,471,070 bytes. */
export const DEFAULT_UPLOAD_MAX_BYTES = 2_147_483_648
/** 32 MiB per chunk. */
export const DEFAULT_UPLOAD_CHUNK_BYTES = 33_554_432
/** Caddy accepts request bodies up to 110 MB, so a chunk never goes above 100 MiB. */
export const MAX_UPLOAD_CHUNK_BYTES = 100 * 1024 * 1024
/** Worker outputs (the 720p preview is sized to stay under 90 MiB). */
export const OUTPUT_MAX_BYTES = 100 * 1024 * 1024
/** retime.json: a replacement job's proposed new times (media/pipeline/retime.py). */
export const OUTPUT_NAMES = ['preview.mp4', 'poster.jpg', 'captions.vtt', 'report.json', 'render.json', 'retime.json'] as const
export type OutputName = (typeof OUTPUT_NAMES)[number]
/** Free space that must remain on the upload disk after a new upload: 1 GiB. */
export const DISK_HEADROOM_BYTES = 1024 * 1024 * 1024
/** Uploads receiving chunks at the same time. */
export const MAX_CONCURRENT_UPLOADS = 2
/** More chunks than this means UPLOAD_CHUNK_BYTES is set far too small for the file. */
export const MAX_CHUNKS = 10_000
export const MEDIA_PUBLIC_ORIGIN_DEFAULT = 'https://media.stayonthetangent.ca'

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
/** A job in processing or publishing with no heartbeat for this long goes back to the queue. */
export const HEARTBEAT_TIMEOUT_MS = 30 * MINUTE_MS
export const SWEEP_INTERVAL_MS = 5 * MINUTE_MS
/** Uploads with no new chunk for this long are deleted (the job fails). */
export const INCOMPLETE_UPLOAD_TTL_MS = 48 * HOUR_MS
/** Outputs (and any raw file left) of published or rejected jobs are deleted after this long. */
export const FINISHED_JOB_RETENTION_MS = 30 * DAY_MS
/** Log lines a job's detail returns. */
export const JOB_LOG_TAIL = 200
/** report.json is parsed for the dashboard only up to this size. */
const REPORT_PARSE_MAX_BYTES = 2 * 1024 * 1024

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** A lesson slug: lower-case words joined by single hyphens, at most 60 characters. */
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const SLUG_MAX = 60
/** e.g. 'mcv4u.u3' (the unit number is the part after '.u'). */
/** 'mcv4u.u3', and the class's Unit 5.5 as 'mcv4u.u5-5' (the id course.ts uses). */
export const UNIT_ID_RE = /^[a-z][a-z0-9]{0,15}\.u[1-9][0-9]?(?:-[0-9]+)?$/

export interface DiskSpace {
  bavail: number | bigint
  bsize: number | bigint
}
export type StatfsFn = (path: string) => Promise<DiskSpace>

export const defaultStatfs: StatfsFn = (path) => fsStatfs(path)

/** ADMIN_USERNAMES: comma-separated; spaces trimmed, compared lower-cased. */
export function parseAdminUsernames(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter((name) => name !== '')
}

/** MEDIA_PUBLIC_ORIGIN: an http(s) origin; anything else falls back to the default. */
export function parseMediaOrigin(raw: string | undefined): string {
  const v = raw?.trim()
  if (!v) return MEDIA_PUBLIC_ORIGIN_DEFAULT
  try {
    const url = new URL(v)
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.origin
  } catch {
    // fall through
  }
  return MEDIA_PUBLIC_ORIGIN_DEFAULT
}

/** The two routes that take `application/octet-stream` (for createCsrfGuard's allowBinary); `req.path` is relative to /api. */
const BINARY_ROUTES = [/^\/admin\/uploads\/[^/]+\/chunks\/[^/]+\/?$/i, /^\/worker\/jobs\/[^/]+\/outputs\/[^/]+\/?$/i]

export function isBinaryUploadRoute(req: Request): boolean {
  return req.method === 'PUT' && BINARY_ROUTES.some((re) => re.test(req.path))
}

/** The binary routes take only `application/octet-stream` (the CSRF guard also lets JSON through). */
export function isOctetStream(req: Request): boolean {
  return (req.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() === 'application/octet-stream'
}

export function rawFilePath(uploadDir: string, upload: Pick<UploadRecord, 'id' | 'ext'>): string {
  return join(uploadDir, 'raw', `${upload.id}${upload.ext}`)
}

export function jobOutputsDir(uploadDir: string, jobId: string): string {
  return join(uploadDir, 'outputs', jobId)
}

/** MEDIA_DIR/videos/<this>: the published 720p video of a lesson (named by its slug, or a replacement's media id). */
export function publishedVideoName(slug: string): string {
  return `${slug}-720p.mp4`
}

/**
 * The media id of a replacement job: `<slug>-<first 8 characters of the job id>`. Computed by the
 * server only; it passes SLUG_RE (a UUID is lower-case hex), so it is also a safe file name.
 */
export function replacementMediaId(slug: string, jobId: string): string {
  return `${slug}-${jobId.slice(0, 8)}`
}

export function isOutputName(name: string): name is OutputName {
  return (OUTPUT_NAMES as readonly string[]).includes(name)
}

// C0 controls except tab and newline, DEL and C1 controls; then zero-width and bidi characters.
// oxlint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g
const INVISIBLE_RE = /[​-‏‪-‮⁠-⁤⁦-⁩﻿]/g

/**
 * Trimmed text with control, zero-width and bidi characters removed (and newlines too unless
 * `multiline`). Undefined when `raw` isn't a string or is longer than `max` characters.
 */
export function cleanText(raw: unknown, max: number, opts: { multiline?: boolean } = {}): string | undefined {
  if (typeof raw !== 'string') return undefined
  if (raw.length > max * 4) return undefined
  let text = raw.replace(/\r\n?/g, '\n').replace(CONTROL_RE, '').replace(INVISIBLE_RE, '')
  if (!opts.multiline) text = text.replace(/[\n\t]+/g, ' ')
  text = text.trim()
  return [...text].length > max ? undefined : text
}

export class BodyTooLargeError extends Error {
  readonly status = 413
  readonly expose = true
  constructor() {
    super('request body too large')
  }
}

export interface WriteBodyOptions {
  /** where the first byte of the body goes in the file */
  position: number
  /** more bytes than this aborts the request (BodyTooLargeError) */
  maxBytes: number
  /** checked once the first `headBytes` bytes are in, before anything is written */
  head?: { bytes: number; ok(head: Buffer): boolean }
}

export interface WriteBodyResult {
  /** body bytes received */
  bytes: number
  /** the head check failed: nothing was written and the rest of the body was discarded */
  rejected: boolean
}

async function writeAll(fh: FileHandle, buf: Buffer, position: number): Promise<void> {
  let done = 0
  while (done < buf.length) {
    const { bytesWritten } = await fh.write(buf, done, buf.length - done, position + done)
    if (bytesWritten <= 0) throw new Error('short write')
    done += bytesWritten
  }
}

/**
 * Streams a request body into `fh` at `opts.position`, a piece at a time (a few KiB in memory,
 * never the whole body). Each piece is written before the next is read, so a slow disk slows
 * the upload instead of filling memory.
 */
export async function writeRequestBody(req: AsyncIterable<unknown>, fh: FileHandle, opts: WriteBodyOptions): Promise<WriteBodyResult> {
  const { position, maxBytes, head } = opts
  let total = 0
  let written = 0
  let pending: Buffer[] = []
  let pendingBytes = 0
  let headDone = head === undefined || head.bytes <= 0
  let rejected = false

  for await (const raw of req) {
    const piece = Buffer.isBuffer(raw) ? raw : Buffer.from(raw as Uint8Array)
    total += piece.length
    if (total > maxBytes) throw new BodyTooLargeError()
    if (rejected) continue
    if (!headDone && head) {
      pending.push(piece)
      pendingBytes += piece.length
      if (pendingBytes < head.bytes) continue
      const first = Buffer.concat(pending)
      pending = []
      headDone = true
      if (!head.ok(first)) {
        rejected = true
        continue
      }
      await writeAll(fh, first, position)
      written += first.length
      continue
    }
    await writeAll(fh, piece, position + written)
    written += piece.length
  }
  if (!headDone && head) {
    const first = Buffer.concat(pending)
    if (!head.ok(first)) rejected = true
    else if (first.length > 0) await writeAll(fh, first, position)
  }
  return { bytes: total, rejected }
}

/**
 * True when reading a request body failed because the client went away (closed tab or laptop lid,
 * lost connection), which the upload routes expect and don't log: Node destroys the request with
 * an `aborted` ECONNRESET error when the socket closes. BodyTooLargeError and file-system errors
 * (ENOSPC, EIO, ...) are never an abort, even if the client has also gone.
 */
export function isClientAbort(req: { destroyed: boolean }, err: unknown): boolean {
  if (err instanceof BodyTooLargeError) return false
  if (typeof err !== 'object' || err === null) return false
  const code = 'code' in err ? err.code : undefined
  if (code === 'ECONNRESET' || code === 'ECONNABORTED' || code === 'ERR_STREAM_PREMATURE_CLOSE') return true
  if ('syscall' in err) return false
  return req.destroyed
}

/** An MP4 / QuickTime file starts with a box whose type, at bytes 4-8, is `ftyp`. */
export function hasFtyp(head: Buffer): boolean {
  return head.length >= 8 && head.toString('latin1', 4, 8) === 'ftyp'
}

/** sha256 (hex) of a file, read as a stream. */
export async function sha256File(path: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const piece of createReadStream(path, { highWaterMark: 1024 * 1024 })) hash.update(piece as Buffer)
  return hash.digest('hex')
}

/** Free bytes for an unprivileged user on the disk holding `dir`. */
export async function freeBytes(statfs: StatfsFn, dir: string): Promise<number> {
  const s = await statfs(dir)
  return Number(s.bavail) * Number(s.bsize)
}

// ---------------------------------------------------------------------------
// The Job JSON (admin list and detail, worker claim)
// ---------------------------------------------------------------------------

export interface AnswerPair {
  label: string
  kind: 'derivative' | 'equal' | 'value'
  f: string
  answer: string
  var: string
  at?: string | number
  order?: number
  positive?: boolean
}

/** 'title' only on a replacement job: a new lesson's callouts are corrections and key steps. */
export type CalloutKind = 'correction' | 'key-step' | 'title'

export interface JobCallout {
  t: number
  until: number
  kind: CalloutKind
  /** one or two paragraphs (a blank line between them) */
  text: string
}

export interface JobExtras {
  chapters: { t: number; title: string }[]
  callouts: JobCallout[]
  /** a replacement job only: [lesson-file seconds, new-video seconds or null (gone)], sorted, unique */
  moments?: [number, number | null][]
  /** a replacement job only: the new video's second to take the poster from, or null */
  posterT?: number | null
}

// The shapes of src/admin/replaceTypes.ts, mirrored here (the server has no src/ imports for them).

export type ReplaceMomentKind = 'chapter' | 'notes' | 'rewatch' | 'callout'

/** A place in the video that something on the site points at (replaceTypes.ts ReplaceMoment). */
export interface ReplaceMomentJson {
  kind: ReplaceMomentKind
  key: string
  label: string
  /** seconds in the lesson file's video */
  base: number
  /** seconds in the video that plays now */
  live: number
}

/** The lesson as it stood when the replacement started (replaceTypes.ts ReplaceBase). */
export interface ReplaceBaseJson {
  overrideJobId: string | null
  durationSec: number
  srcSd: string
  live: { src: string; poster: string; captions: string; durationSec: number; callouts: JobCallout[] }
  chapters: { t: number; title: string }[]
  chaptersLocked: boolean
  moments: ReplaceMomentJson[]
}

/** A job's `replaces` (replaceTypes.ts JobReplace); null for a new lesson's job. */
export interface JobReplaceJson {
  lessonId: string
  mode: 'final' | 'raw'
  captions: 'new' | 'keep'
  poster: 'new' | 'keep'
  base: ReplaceBaseJson
  mediaId: string
}

/**
 * A job's `replaces` in the jobs list (GET /api/admin/jobs): the same without `base`, which may be
 * 128 KB a job. Only GET /api/admin/jobs/:id and the worker's claim carry `base`.
 */
export type JobReplaceSummaryJson = Omit<JobReplaceJson, 'base'>

export interface JobJson {
  id: string
  unitId: string
  slug: string
  title: string
  summary: string
  status: string
  step: string
  createdAt: number
  updatedAt: number
  heartbeatAt: number | null
  upload: {
    id: string
    filename: string
    ext: string
    size: number
    chunkSize: number
    chunks: number
    receivedCount: number
    sha256: string | null
  } | null
  answers: AnswerPair[]
  extras: JobExtras
  outputs: string[]
  report: Record<string, unknown> | null
  result: Record<string, unknown> | null
  lessonId: string
  note: string | null
  /**
   * What a replacement job replaces (the lesson, the choices, the lesson as it stood); null for a new
   * lesson. Without `base` in the jobs list (toJobJson `base: false`).
   */
  replaces: JobReplaceJson | JobReplaceSummaryJson | null
  log?: string[]
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function parseJson(text: string | null): unknown {
  if (text === null) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/** Output names present for a job (in OUTPUT_NAMES order). */
export async function listOutputs(uploadDir: string, jobId: string): Promise<OutputName[]> {
  let names: string[]
  try {
    names = await readdir(jobOutputsDir(uploadDir, jobId))
  } catch {
    return []
  }
  return OUTPUT_NAMES.filter((name) => names.includes(name))
}

async function readReport(uploadDir: string, jobId: string): Promise<Record<string, unknown> | null> {
  const path = join(jobOutputsDir(uploadDir, jobId), 'report.json')
  try {
    const info = await stat(path)
    if (!info.isFile() || info.size > REPORT_PARSE_MAX_BYTES) return null
    const value = parseJson(await readFile(path, 'utf8'))
    return isRecord(value) ? value : null
  } catch {
    return null
  }
}

/** A stored job's extras: chapters and callouts, plus moments and posterT for a replacement job. */
export function parseExtras(extrasJson: string, replacement: boolean): JobExtras {
  const extras = parseJson(extrasJson)
  const out: JobExtras = {
    chapters: isRecord(extras) && Array.isArray(extras.chapters) ? (extras.chapters as JobExtras['chapters']) : [],
    callouts: isRecord(extras) && Array.isArray(extras.callouts) ? (extras.callouts as JobExtras['callouts']) : [],
  }
  if (replacement) {
    out.moments = isRecord(extras) && Array.isArray(extras.moments) ? (extras.moments as [number, number | null][]) : []
    out.posterT = isRecord(extras) && typeof extras.posterT === 'number' ? extras.posterT : null
  }
  return out
}

/** The stored ReplaceBase of a replacement (validated when the job was made). */
export function parseReplaceBase(baseJson: string): ReplaceBaseJson {
  const base = parseJson(baseJson)
  return (isRecord(base) ? base : {}) as unknown as ReplaceBaseJson
}

/**
 * A job as the dashboard and the worker see it. `log`: with the last JOB_LOG_TAIL log lines.
 * `base: false` (the jobs list): a replacement's `replaces` leaves out its stored ReplaceBase.
 */
export async function toJobJson(
  db: Db,
  uploadDir: string,
  job: LessonJobRecord,
  opts: { log?: boolean; base?: boolean } = {},
): Promise<JobJson> {
  const upload = db.findUploadForJob(job.id)
  const replacement = db.findReplacement(job.id)
  const answers = parseJson(job.answersJson)
  const result = parseJson(job.resultJson)
  const [outputs, report] = await Promise.all([listOutputs(uploadDir, job.id), readReport(uploadDir, job.id)])
  const out: JobJson = {
    id: job.id,
    unitId: job.unitId,
    slug: job.slug,
    title: job.title,
    summary: job.summary,
    status: job.status,
    step: job.step,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    heartbeatAt: job.heartbeatAt,
    upload: upload
      ? {
          id: upload.id,
          filename: upload.filename,
          ext: upload.ext,
          size: upload.size,
          chunkSize: upload.chunkSize,
          chunks: upload.chunks,
          receivedCount: upload.received.length,
          sha256: upload.sha256,
        }
      : null,
    answers: Array.isArray(answers) ? (answers as AnswerPair[]) : [],
    extras: parseExtras(job.extrasJson, replacement !== undefined),
    outputs,
    report,
    result: isRecord(result) ? result : null,
    lessonId: job.lessonId,
    note: job.note,
    replaces: replacement
      ? {
          lessonId: job.lessonId,
          mode: replacement.mode,
          captions: replacement.captions,
          poster: replacement.poster,
          ...(opts.base === false ? {} : { base: parseReplaceBase(replacement.baseJson) }),
          mediaId: replacement.mediaId,
        }
      : null,
  }
  if (opts.log) out.log = job.log === '' ? [] : job.log.split('\n').slice(-JOB_LOG_TAIL)
  return out
}

// ---------------------------------------------------------------------------
// Housekeeping
// ---------------------------------------------------------------------------

/** Jobs whose worker went quiet go back to queued (processing) or approved (publishing). */
export function sweepStaleJobs(db: Db, now: number, logInfo: (msg: string) => void = () => {}): LessonJobRecord[] {
  const moved = db.requeueStaleJobs(now - HEARTBEAT_TIMEOUT_MS, now)
  for (const job of moved) logInfo(`[tangent] job ${job.id}: no heartbeat for 30 minutes, back to ${job.status}`)
  return moved
}

export interface CleanupOptions {
  db: Db
  uploadDir: string
  now: number
  /** uploads a request is writing or hashing right now; left alone */
  busy?: { has(id: string): boolean }
  logInfo?: (msg: string) => void
}

export interface CleanupResult {
  /** incomplete uploads deleted after 48 hours */
  expired: string[]
  /** raw files deleted after the worker confirmed its copy, or after the job finished */
  rawDeleted: string[]
  /** jobs whose outputs were deleted 30 days after published / rejected */
  outputsDeleted: string[]
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

/**
 * The hourly cleanup:
 * - incomplete uploads with no new chunk for 48 hours: raw file deleted, upload expired, job failed;
 * - raw files the worker confirmed (normally deleted at once; this catches a failed delete);
 * - outputs (and any raw file left) of jobs published or rejected more than 30 days ago.
 * Published videos in MEDIA_DIR are never touched.
 */
export async function cleanupUploadFiles(opts: CleanupOptions): Promise<CleanupResult> {
  const { db, uploadDir, now } = opts
  const busy = opts.busy ?? new Set<string>()
  const logInfo = opts.logInfo ?? (() => {})
  const result: CleanupResult = { expired: [], rawDeleted: [], outputsDeleted: [] }

  for (const upload of db.listUploadsByStatus('uploading')) {
    if (busy.has(upload.id) || upload.updatedAt > now - INCOMPLETE_UPLOAD_TTL_MS) continue
    await rm(rawFilePath(uploadDir, upload), { force: true })
    if (!db.setUploadStatus(upload.id, 'expired', now, { from: ['uploading'] })) continue
    db.updateJob(upload.jobId, { status: 'failed', step: 'upload_expired' }, now, {
      expectStatus: ['uploading'],
      log: ['the upload was left unfinished for 48 hours and was deleted'],
    })
    result.expired.push(upload.jobId)
    logInfo(`[tangent] job ${upload.jobId}: unfinished upload deleted after 48 hours`)
  }

  for (const upload of db.listUploadsByStatus('downloaded')) {
    const path = rawFilePath(uploadDir, upload)
    if (!(await exists(path))) continue
    await rm(path, { force: true })
    result.rawDeleted.push(upload.jobId)
    logInfo(`[tangent] job ${upload.jobId}: raw file deleted (the worker has its copy)`)
  }

  for (const job of db.listFinishedJobsBefore(now - FINISHED_JOB_RETENTION_MS)) {
    const dir = jobOutputsDir(uploadDir, job.id)
    if (await exists(dir)) {
      await rm(dir, { recursive: true, force: true })
      result.outputsDeleted.push(job.id)
      logInfo(`[tangent] job ${job.id}: outputs deleted 30 days after it was ${job.status}`)
    }
    const upload = db.findUploadForJob(job.id)
    if (upload && upload.status !== 'deleted' && upload.status !== 'expired' && !busy.has(upload.id)) {
      const path = rawFilePath(uploadDir, upload)
      if (await exists(path)) {
        await rm(path, { force: true })
        result.rawDeleted.push(job.id)
      }
      if (upload.status !== 'downloaded') db.setUploadStatus(upload.id, 'deleted', now, { from: [upload.status] })
    }
  }
  return result
}

/**
 * Which uploads a request is touching right now: chunk writes (counted) and the final hash.
 * The cleanup leaves these alone, and a chunk can't land while the file is being hashed.
 */
export class UploadActivity {
  private readonly writes = new Map<string, number>()
  readonly completing = new Map<string, Promise<string>>()

  beginWrite(id: string): void {
    this.writes.set(id, (this.writes.get(id) ?? 0) + 1)
  }

  endWrite(id: string): void {
    const n = (this.writes.get(id) ?? 1) - 1
    if (n <= 0) this.writes.delete(id)
    else this.writes.set(id, n)
  }

  isWriting(id: string): boolean {
    return this.writes.has(id)
  }

  has(id: string): boolean {
    return this.writes.has(id) || this.completing.has(id)
  }
}

/** Creates UPLOAD_DIR/raw and UPLOAD_DIR/outputs if needed. */
export async function ensureUploadDirs(uploadDir: string): Promise<void> {
  await mkdir(join(uploadDir, 'raw'), { recursive: true })
  await mkdir(join(uploadDir, 'outputs'), { recursive: true })
}
