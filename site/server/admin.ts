/**
 * The admin dashboard's API (/api/admin/*): upload a recording in chunks, follow the
 * pipeline job, edit its board examples, chapters and callouts, watch the preview, and
 * approve or reject it. The dashboard itself (dist-admin/) is served at /admin by
 * `adminDashboardStatic`.
 *
 * Access (`gate`), in this order:
 * - 404 for every route unless ADMIN_USERNAMES lists someone;
 * - 403 `cross_site_request` when Sec-Fetch-Site is present and not same-origin (the dashboard
 *   is served by the API host itself, so its requests are always same-origin);
 * - 401 `unauthenticated` without a session (the usual tg_session sign-in);
 * - 403 `forbidden` unless the username, lower-cased, is in ADMIN_USERNAMES and the account was
 *   made before the name was first listed.
 * Never under CORS (cors.ts excludes /api/admin).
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
 */
import express from 'express'
import type { Request, RequestHandler, Response, Router } from 'express'
import { randomUUID } from 'node:crypto'
import { open, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Auth } from './auth.ts'
import type { Db, JobStatus, LessonJobRecord } from './db.ts'
import { sendError } from './http.ts'
import type { MountAdmin } from './statsTypes.ts'
import {
  DISK_HEADROOM_BYTES,
  MAX_CHUNKS,
  MAX_CONCURRENT_UPLOADS,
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
  rawFilePath,
  sha256File,
  toJobJson,
  writeRequestBody,
  type AnswerPair,
  type JobExtras,
  type StatfsFn,
} from './uploads.ts'

export const ANSWERS_MAX = 50
export const ANSWER_STRING_MAX = 300
export const CHAPTERS_MAX = 50
export const CALLOUTS_MAX = 50
export const CHAPTER_TITLE_MAX = 120
export const CALLOUT_TEXT_MAX = 300
export const TITLE_MAX = 120
export const SUMMARY_MAX = 500
export const NOTE_MAX = 1000
const FILENAME_MAX = 200
/** Jobs the list returns (newest first). */
const JOBS_LIST_MAX = 100
/** Chapter and callout times are final-video seconds; no lesson is anywhere near 4 hours. */
const VIDEO_SECONDS_MAX = 4 * 60 * 60

/** Answers and extras can change until the job is approved (and again after it fails). */
export const EDITABLE_STATUSES: readonly JobStatus[] = ['uploading', 'queued', 'processing', 'ready_for_review', 'failed']

export interface AdminOptions {
  db: Db
  auth: Auth
  /** lower-cased usernames; empty turns every admin route into a 404 */
  adminUsernames: readonly string[]
  uploadDir: string
  uploadMaxBytes: number
  uploadChunkBytes: number
  statfs: StatfsFn
  activity: UploadActivity
  now?: () => number
  logInfo?: (msg: string) => void
  /** Startup warnings about the admin list (counts only, never names). */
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

/**
 * scripts/admin-relist.ts: forget when `name` was first listed, so the next start lists it afresh and an
 * account made after the old listing becomes an admin. Only for a name that has an account; the caller
 * must have checked that the account belongs to that person.
 */
export function relistAdminName(db: Db, name: string): 'relisted' | 'not_listed' | 'no_account' {
  if (!db.findUserByUsername(name)) return 'no_account'
  return db.forgetAdminName(name) ? 'relisted' : 'not_listed'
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

/** Chapters and callouts in final-video seconds, sorted by time; undefined when anything is malformed. */
export function cleanExtras(body: unknown): JobExtras | undefined {
  if (!isRecord(body)) return undefined
  const chapters = body.chapters ?? []
  const callouts = body.callouts ?? []
  if (!Array.isArray(chapters) || !Array.isArray(callouts)) return undefined
  if (chapters.length > CHAPTERS_MAX || callouts.length > CALLOUTS_MAX) return undefined
  const out: JobExtras = { chapters: [], callouts: [] }
  for (const c of chapters) {
    if (!isRecord(c) || !isSeconds(c.t)) return undefined
    const title = cleanText(c.title, CHAPTER_TITLE_MAX)
    if (!title) return undefined
    out.chapters.push({ t: c.t, title })
  }
  for (const c of callouts) {
    if (!isRecord(c) || !isSeconds(c.t) || !isSeconds(c.until) || c.until <= c.t) return undefined
    if (c.kind !== 'correction' && c.kind !== 'key-step') return undefined
    const text = cleanText(c.text, CALLOUT_TEXT_MAX)
    if (!text) return undefined
    out.callouts.push({ t: c.t, until: c.until, kind: c.kind, text })
  }
  out.chapters.sort((a, b) => a.t - b.t)
  out.callouts.sort((a, b) => a.t - b.t)
  return out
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
  const logWarn = opts.logWarn ?? (() => {})
  // name (lower-cased) → when it was first listed; also forgets names taken off the list
  const listedAt = db.syncAdminNames(opts.adminUsernames, now())
  for (const warning of adminListWarnings(db, listedAt)) logWarn(warning)

  const router = express.Router()

  const gate: RequestHandler = (req, res, next) => {
    if (listedAt.size === 0) return sendError(res, 404, 'not_found')
    const site = req.get('sec-fetch-site')
    if (site !== undefined && site !== 'same-origin') return sendError(res, 403, 'cross_site_request')
    const user = auth.currentUser(req)
    if (!user) return sendError(res, 401, 'unauthenticated')
    const since = listedAt.get(user.username.toLowerCase())
    // an account made after its name was listed may be someone else who took the name first
    if (since === undefined || user.createdAt >= since) return sendError(res, 403, 'forbidden')
    next()
  }
  router.use(gate)
  opts.mount?.(router, { listedAt })

  const smallJson = express.json({ limit: '16kb' })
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

  router.post('/uploads', smallJson, async (req, res) => {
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

    await ensureUploadDirs(uploadDir)
    const free = await freeBytes(statfs, uploadDir)

    // From here to createUploadJob nothing awaits, so two requests can't both take the last slot.
    if (db.findActiveJobBySlug(slug)) return sendError(res, 409, 'job_exists')
    const uploading = db.listUploadsByStatus('uploading')
    if (uploading.length >= MAX_CONCURRENT_UPLOADS) return sendError(res, 409, 'too_many_uploads')
    // space the other unfinished uploads will still take
    const reserved = uploading.reduce((sum, u) => sum + Math.max(0, u.size - u.received.length * u.chunkSize), 0)
    if (free < size + reserved + DISK_HEADROOM_BYTES) return sendError(res, 507, 'insufficient_storage')

    const uploadId = randomUUID()
    const jobId = randomUUID()
    const user = auth.currentUser(req)
    const t = now()
    db.createUploadJob(
      { id: uploadId, filename, ext, size, chunkSize: uploadChunkBytes, chunks, createdBy: user?.id ?? null },
      { id: jobId, unitId, slug, title, summary, lessonId: `${unitId}.${slug}`, createdBy: user?.id ?? null },
      t,
    )
    try {
      // the on-disk name is the upload's UUID; chunks are written into it in place
      await writeFile(rawFilePath(uploadDir, { id: uploadId, ext }), new Uint8Array(0), { flag: 'wx' })
    } catch (err) {
      db.setUploadStatus(uploadId, 'expired', t, { from: ['uploading'] })
      db.updateJob(jobId, { status: 'failed', step: 'upload_failed' }, t, { log: ['the server could not create the upload file'] })
      throw err
    }
    logInfo(`[tangent] job ${jobId}: upload started`)
    res.status(201).json({ uploadId, jobId, chunkSize: uploadChunkBytes, chunks })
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
    // checked again after the await above; from here new chunk writes see `completing` and stop
    if (activity.isWriting(id)) return sendError(res, 409, 'upload_busy')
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
    if (activity.isWriting(id)) return sendError(res, 409, 'upload_busy')
    // no await between the checks above and this status change, so no chunk write can start in between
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

  router.get('/jobs', async (_req, res) => {
    const jobs = db.listJobs(JOBS_LIST_MAX)
    res.json({ jobs: await Promise.all(jobs.map((job) => toJobJson(db, uploadDir, job))) })
  })

  router.get('/jobs/:id', async (req, res) => {
    const job = findJob(req, res)
    if (!job) return
    res.json(await toJobJson(db, uploadDir, job, { log: true }))
  })

  /** Applies an edit if the job is in one of `allowed`; answers 404 / 409 otherwise. */
  async function editJob(
    req: Request,
    res: Response,
    allowed: readonly JobStatus[],
    patch: Parameters<Db['updateJob']>[1],
    log: string,
  ): Promise<void> {
    const job = findJob(req, res)
    if (!job) return
    const updated = db.updateJob(job.id, patch, now(), { expectStatus: allowed, log: [log] })
    if (!updated) return sendError(res, 409, 'invalid_state')
    res.json({ ok: true, job: await toJobJson(db, uploadDir, updated, { log: true }) })
  }

  router.put('/jobs/:id/answers', editJson, async (req, res) => {
    const pairs = cleanAnswers(req.body)
    if (!pairs) return sendError(res, 400, 'invalid_answers')
    await editJob(req, res, EDITABLE_STATUSES, { answersJson: JSON.stringify(pairs) }, `board examples saved (${pairs.length})`)
  })

  router.put('/jobs/:id/extras', editJson, async (req, res) => {
    const extras = cleanExtras(req.body)
    if (!extras) return sendError(res, 400, 'invalid_extras')
    await editJob(
      req,
      res,
      EDITABLE_STATUSES,
      { extrasJson: JSON.stringify(extras) },
      `chapters and callouts saved (${extras.chapters.length} chapters, ${extras.callouts.length} callouts)`,
    )
  })

  const files: [string, string, string][] = [
    ['preview', 'preview.mp4', 'video/mp4'],
    ['captions', 'captions.vtt', 'text/vtt; charset=utf-8'],
    ['poster', 'poster.jpg', 'image/jpeg'],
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
 * The built dashboard (vite.admin.config.ts → dist-admin/), mounted at /admin on the API host:
 * admin.html for /admin/ (and for any extension-less path under it, so a reload of a client
 * route works), hashed /admin/assets/* cached for a year, everything marked noindex.
 */
export function adminDashboardStatic(dir: string): Router {
  const router = express.Router()
  const indexFile = join(dir, 'admin.html')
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
