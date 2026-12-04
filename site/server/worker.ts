/**
 * The pipeline worker's API (/api/worker/*), used by media/pipeline/worker.py on the laptop.
 * No cookies: every request sends `Authorization: Bearer <WORKER_TOKEN>`.
 *
 * - WORKER_TOKEN unset or shorter than 32 characters: every route is a 404.
 * - Missing or wrong token: 403 `forbidden` (sha256 of both compared with timingSafeEqual).
 * - 10 bad tokens from one IP in 10 minutes: 429 `rate_limited`, even with the right token, until
 *   the window ends (Retry-After says when). The limiter keys on an HMAC of the IP (reports.ts
 *   createIpHasher) and counts today's and yesterday's key together (ipLockout), so a lockout
 *   holds across 00:00 UTC, when that key changes.
 * - Never under CORS (cors.ts excludes /api/worker).
 *
 * Routes: POST /claim, GET /jobs/:id/raw, POST /jobs/:id/status, PUT /jobs/:id/outputs/:name,
 * POST /jobs/:id/publish-video. See server/README.md, "Admin dashboard and worker". A replacement
 * job's video is published as videos/<mediaId>-720p.mp4 (docs/REUPLOAD.md).
 */
import express from 'express'
import type { Request, Response, Router } from 'express'
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { copyFile, mkdir, open, rename, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { Db, JobStatus, LessonJobRecord } from './db.ts'
import { clientIp, sendError } from './http.ts'
import { RateLimiter } from './rateLimit.ts'
import { createIpHasher, ipLockout } from './reports.ts'
import {
  OUTPUT_MAX_BYTES,
  SLUG_RE,
  UUID_RE,
  cleanText,
  isClientAbort,
  isOctetStream,
  isOutputName,
  jobOutputsDir,
  publishedVideoName,
  rawFilePath,
  sha256File,
  toJobJson,
  writeRequestBody,
} from './uploads.ts'

/** WORKER_TOKEN values shorter than this are ignored (the worker API stays off). */
export const WORKER_TOKEN_MIN_LENGTH = 32
const FAILURE_LIMIT = 10
const FAILURE_WINDOW_MS = 10 * 60 * 1000
/** Largest `result` object stored with a job (as JSON). */
export const RESULT_MAX_BYTES = 64 * 1024
const MESSAGE_MAX = 4000
const STEP_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/
const SHA256_RE = /^[0-9a-f]{64}$/i

/** What a worker may move a job to, from where it is. Moving to the same status is a heartbeat. */
const TRANSITIONS: Partial<Record<JobStatus, readonly JobStatus[]>> = {
  processing: ['processing', 'ready_for_review', 'failed'],
  publishing: ['publishing', 'published', 'failed'],
}
const ALL_STATUSES: readonly string[] = [
  'uploading',
  'queued',
  'processing',
  'ready_for_review',
  'approved',
  'publishing',
  'published',
  'failed',
  'rejected',
]

export interface WorkerOptions {
  db: Db
  /** shared secret; unset or shorter than WORKER_TOKEN_MIN_LENGTH turns the worker API off (404) */
  token?: string
  uploadDir: string
  /** MEDIA_DIR: published videos go to <mediaDir>/videos/<slug>-720p.mp4 (or <mediaId>-720p.mp4 for a replacement) */
  mediaDir: string
  /** e.g. https://media.stayonthetangent.ca (no trailing slash) */
  mediaPublicOrigin: string
  /** Default OUTPUT_MAX_BYTES (100 MiB). */
  outputMaxBytes?: number
  now?: () => number
  logInfo?: (msg: string) => void
}

export interface Worker {
  router: Router
  dispose(): void
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

function param(req: Request, name: string): string {
  const v: unknown = req.params[name]
  return typeof v === 'string' ? v : ''
}

async function fileSize(path: string): Promise<number | undefined> {
  try {
    const info = await stat(path)
    return info.isFile() ? info.size : undefined
  } catch {
    return undefined
  }
}

export function createWorker(opts: WorkerOptions): Worker {
  const { db, uploadDir, mediaDir } = opts
  const now = opts.now ?? Date.now
  const logInfo = opts.logInfo ?? (() => {})
  const outputMaxBytes = opts.outputMaxBytes ?? OUTPUT_MAX_BYTES
  const token = opts.token?.trim()
  const tokenDigest = token && token.length >= WORKER_TOKEN_MIN_LENGTH ? digest(token) : undefined
  const hasher = createIpHasher(now)
  const failures = new RateLimiter({ limit: FAILURE_LIMIT, windowMs: FAILURE_WINDOW_MS, now })

  const router = express.Router()

  router.use((req, res, next) => {
    if (!tokenDigest) return sendError(res, 404, 'not_found')
    const keys = hasher.keys(clientIp(req))
    const lockedFor = ipLockout(failures, keys)
    if (lockedFor !== undefined) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil(lockedFor / 1000))))
      return sendError(res, 429, 'rate_limited')
    }
    const m = /^Bearer[ ]+(\S+)[ ]*$/i.exec(req.get('authorization') ?? '')
    if (!m?.[1] || !timingSafeEqual(digest(m[1]), tokenDigest)) {
      failures.hit(keys.current)
      return sendError(res, 403, 'forbidden')
    }
    next()
  })

  const smallJson = express.json({ limit: '16kb' })
  const statusJson = express.json({ limit: '256kb' })

  function findJob(req: Request, res: Response): LessonJobRecord | undefined {
    const id = param(req, 'id')
    const job = UUID_RE.test(id) ? db.findJob(id) : undefined
    if (!job) sendError(res, 404, 'not_found')
    return job
  }

  function heartbeat(job: LessonJobRecord, log: string[] = []): LessonJobRecord | undefined {
    const t = now()
    return db.updateJob(job.id, { heartbeatAt: t }, t, { expectStatus: [job.status], log })
  }

  router.post('/claim', smallJson, async (_req, res) => {
    const job = db.claimNextJob(now())
    if (!job) return res.status(204).end()
    logInfo(`[tangent] job ${job.id}: claimed (${job.status})`)
    res.json(await toJobJson(db, uploadDir, job))
  })

  router.get('/jobs/:id/raw', (req, res, next) => {
    const job = findJob(req, res)
    if (!job) return
    if (job.status !== 'processing') return sendError(res, 409, 'invalid_state')
    const upload = db.findUploadForJob(job.id)
    if (!upload || upload.status !== 'complete') return sendError(res, 404, 'not_found')
    heartbeat(job)
    res.setHeader('Content-Type', 'application/octet-stream')
    res.sendFile(rawFilePath(uploadDir, upload), { cacheControl: false, dotfiles: 'deny' }, (err) => {
      if (err) {
        // once streaming has started, an error is the worker hanging up: it resumes with Range
        if (!res.headersSent) next(err)
        return
      }
      const current = db.findJob(job.id)
      if (current?.status === 'processing') heartbeat(current)
    })
  })

  router.post('/jobs/:id/status', statusJson, async (req, res) => {
    const body: unknown = req.body
    if (!isRecord(body)) return sendError(res, 400, 'invalid_body')
    const job = findJob(req, res)
    if (!job) return
    const allowed = TRANSITIONS[job.status]
    if (!allowed) return sendError(res, 409, 'invalid_state')

    const status = body.status
    if (status !== undefined && (typeof status !== 'string' || !ALL_STATUSES.includes(status))) {
      return sendError(res, 400, 'invalid_status')
    }
    const next = (status ?? job.status) as JobStatus
    if (!allowed.includes(next)) return sendError(res, 409, 'invalid_transition')
    const step = body.step
    if (step !== undefined && (typeof step !== 'string' || !STEP_RE.test(step))) return sendError(res, 400, 'invalid_step')
    const message = body.message === undefined ? '' : cleanText(body.message, MESSAGE_MAX, { multiline: true })
    if (message === undefined) return sendError(res, 400, 'invalid_message')
    const sha256 = body.sha256
    if (sha256 !== undefined && (typeof sha256 !== 'string' || !SHA256_RE.test(sha256))) return sendError(res, 400, 'invalid_sha256')
    let resultJson: string | undefined
    if (body.result !== undefined) {
      if (!isRecord(body.result)) return sendError(res, 400, 'invalid_result')
      resultJson = JSON.stringify(body.result)
      if (Buffer.byteLength(resultJson) > RESULT_MAX_BYTES) return sendError(res, 400, 'invalid_result')
    }

    const log = message
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '')
    if (next !== job.status) log.push(`status: ${job.status} to ${next}`)

    // `downloaded` with the upload's sha256: the worker has a verified copy, so the raw file goes.
    const confirmed = step === 'downloaded' && sha256 !== undefined ? sha256.toLowerCase() : undefined
    const upload = confirmed !== undefined ? db.findUploadForJob(job.id) : undefined
    let deleteRaw = false
    if (upload) {
      if (upload.sha256 !== null && upload.sha256 === confirmed) deleteRaw = upload.status === 'complete'
      else log.push('the downloaded copy does not match the upload; the raw file is kept')
    }

    const t = now()
    const updated = db.updateJob(job.id, { status: next, step, resultJson, heartbeatAt: t }, t, { expectStatus: [job.status], log })
    if (!updated) return sendError(res, 409, 'invalid_state')
    if (deleteRaw && upload && db.setUploadStatus(upload.id, 'downloaded', t, { from: ['complete'] })) {
      // if this fails, the hourly cleanup deletes it
      await rm(rawFilePath(uploadDir, upload), { force: true }).catch(() => {})
      db.updateJob(job.id, {}, t, { log: ['raw file deleted from the server (the worker has a verified copy)'] })
      logInfo(`[tangent] job ${job.id}: raw file deleted after download`)
    }
    if (next !== job.status) logInfo(`[tangent] job ${job.id}: ${next}`)
    res.json({ ok: true })
  })

  router.put('/jobs/:id/outputs/:name', async (req, res) => {
    if (!isOctetStream(req)) return sendError(res, 415, 'unsupported_media_type')
    const job = findJob(req, res)
    if (!job) return
    const name = param(req, 'name')
    if (!isOutputName(name)) return sendError(res, 400, 'invalid_name')
    // outputs are fixed once the job leaves processing, so the reviewed preview is the one published
    if (job.status !== 'processing') return sendError(res, 409, 'invalid_state')
    const declared = req.get('content-length')
    if (declared !== undefined && Number(declared) > outputMaxBytes) return sendError(res, 413, 'payload_too_large')

    const dir = jobOutputsDir(uploadDir, job.id)
    await mkdir(dir, { recursive: true })
    const part = join(dir, `.${name}.${randomUUID()}.part`)
    const fh = await open(part, 'w')
    let bytes: number
    try {
      try {
        bytes = (await writeRequestBody(req, fh, { position: 0, maxBytes: outputMaxBytes })).bytes
      } finally {
        await fh.close()
      }
      await rename(part, join(dir, name))
    } catch (err) {
      await rm(part, { force: true })
      // the worker hung up part way: it retries the upload, so there is nothing to answer or log
      if (isClientAbort(req, err)) return
      throw err
    }
    heartbeat(job, [`received ${name} (${bytes} bytes)`])
    res.json({ ok: true, size: bytes })
  })

  router.post('/jobs/:id/publish-video', smallJson, async (req, res) => {
    const job = findJob(req, res)
    if (!job) return
    if (job.status !== 'publishing') return sendError(res, 409, 'invalid_state')
    // a replacement's video gets a name of its own (<slug>-<first 8 of the job id>), so it never
    // overwrites the lesson's current file, and that file stays for a rollback
    const mediaId = db.findReplacement(job.id)?.mediaId ?? job.slug
    if (!SLUG_RE.test(job.slug) || !SLUG_RE.test(mediaId)) return sendError(res, 409, 'invalid_state')
    const source = join(jobOutputsDir(uploadDir, job.id), 'preview.mp4')
    const sourceSize = await fileSize(source)
    if (sourceSize === undefined) return sendError(res, 409, 'missing_output')

    const name = publishedVideoName(mediaId)
    const videosDir = join(mediaDir, 'videos')
    const target = join(videosDir, name)
    const targetSize = await fileSize(target)
    let copy = true
    // This job may (re)write the file when it is one of the jobs that published it, or when every
    // other job that did later failed or was rejected (its commit never went live). A file that a
    // live or still-running job published, or one put there by hand (no job), may not be replaced.
    const owners = targetSize === undefined ? [] : db.listJobsByPublishedVideo(name)
    const othersHoldIt = owners.some((o) => o.id !== job.id && o.status !== 'failed' && o.status !== 'rejected')
    const replaceable = owners.length > 0 && !othersHoldIt
    if (targetSize !== undefined && !replaceable) {
      // someone else's file (another job, or put there by hand): only the very same bytes are fine
      const same = targetSize === sourceSize && (await sha256File(target)) === (await sha256File(source))
      if (!same) return sendError(res, 409, 'video_exists')
      copy = false
    }
    if (copy) {
      await mkdir(videosDir, { recursive: true })
      const part = join(videosDir, `.${name}.${randomUUID()}.part`)
      try {
        await copyFile(source, part)
        await rename(part, target)
      } catch (err) {
        await rm(part, { force: true })
        throw err
      }
    }
    const t = now()
    const updated = db.updateJob(job.id, { publishedVideo: name, step: 'video_published', heartbeatAt: t }, t, {
      expectStatus: ['publishing'],
      log: [`video published as videos/${name}`],
    })
    if (!updated) return sendError(res, 409, 'invalid_state')
    logInfo(`[tangent] job ${job.id}: video published`)
    res.json({ ok: true, url: `${opts.mediaPublicOrigin}/videos/${name}` })
  })

  return {
    router,
    dispose() {
      failures.dispose()
    },
  }
}
