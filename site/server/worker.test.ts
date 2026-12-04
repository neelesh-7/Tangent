import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import express from 'express'
import type { AddressInfo } from 'node:net'
import { request, type Server } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { openDb } from './db.ts'
import { createApp, type CreateAppOptions, type TangentApp } from './index.ts'
import { HEARTBEAT_TIMEOUT_MS, sweepStaleJobs } from './uploads.ts'
import { RESULT_MAX_BYTES, WORKER_TOKEN_MIN_LENGTH, createWorker } from './worker.ts'

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-worker-test-'))
const TOKEN = 'test-worker-token-0123456789-abcdefghij'
const CHUNK = 64
const OUTPUT_MAX = 1000

interface Harness {
  base: string
  app: TangentApp
  server: Server
  dbPath: string
  uploadDir: string
  mediaDir: string
  /** the admin's session cookie, when `withAdmin` signed one up before the app started */
  teacher: string
}

let counter = 0

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

async function until(check: () => boolean | Promise<boolean>, what: string, ms = 10_000): Promise<void> {
  const end = Date.now() + ms
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await sleep(20)
  }
}

async function listen(app: TangentApp): Promise<{ server: Server; base: string }> {
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address() as AddressInfo
  return { server, base: `http://127.0.0.1:${port}` }
}

/**
 * `withAdmin` signs up 'teacher' first, on a short-lived app with no admin list: an account made
 * after its name was listed never gets admin rights (admin.ts).
 */
async function start(opts: Partial<CreateAppOptions> = {}, withAdmin = false): Promise<Harness> {
  const dir = join(tmpRoot, `app-${++counter}`)
  mkdirSync(dir, { recursive: true })
  const uploadDir = join(dir, 'uploads')
  const mediaDir = join(dir, 'media')
  const dbPath = join(dir, 'tangent.db')
  const base: CreateAppOptions = {
    dbPath,
    mediaDir,
    distDir: join(dir, 'dist'),
    prod: false,
    corsOrigins: [],
    serveSpa: true,
    trustProxy: false,
    logError: () => {},
    logInfo: () => {},
    logWarn: () => {},
    adminUsernames: ['teacher'],
    workerToken: TOKEN,
    uploadDir,
    uploadChunkBytes: CHUNK,
    uploadMaxBytes: 100_000,
    outputMaxBytes: OUTPUT_MAX,
    adminDistDir: join(dir, 'dist-admin'),
    mediaPublicOrigin: 'https://media.example.com',
    statfs: async () => ({ bavail: 10n ** 15n, bsize: 1n }),
  }
  let teacher = ''
  if (withAdmin) {
    const pre = createApp({ ...base, adminUsernames: [] })
    const running = await listen(pre)
    try {
      teacher = await signup(running, 'teacher')
    } finally {
      await stop({ server: running.server, app: pre })
    }
    // the admin list below is stored as listed strictly after the account was made
    await sleep(5)
  }
  const app = createApp({ ...base, ...opts })
  const { server, base: url } = await listen(app)
  return { base: url, app, server, dbPath, uploadDir, mediaDir, teacher }
}

async function stop(h: Pick<Harness, 'server' | 'app'>): Promise<void> {
  h.server.closeAllConnections()
  await new Promise<void>((resolve) => h.server.close(() => resolve()))
  h.app.shutdown()
}

interface Call {
  method?: string
  cookie?: string
  token?: string | null
  body?: unknown
  raw?: Uint8Array
  headers?: Record<string, string>
}

function call(h: Pick<Harness, 'base'>, path: string, init: Call = {}): Promise<Response> {
  const headers: Record<string, string> = {}
  let body: RequestInit['body']
  if (init.raw !== undefined) {
    headers['Content-Type'] = 'application/octet-stream'
    body = init.raw
  } else if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(init.body)
  }
  if (init.cookie) headers.Cookie = init.cookie
  const token = init.token === undefined ? TOKEN : init.token
  if (token !== null) headers.Authorization = `Bearer ${token}`
  Object.assign(headers, init.headers)
  return fetch(h.base + path, { method: init.method ?? (body === undefined ? 'GET' : 'POST'), headers, body })
}

/** An admin request (session cookie, no worker token). */
function admin(h: Harness, cookie: string, path: string, init: Call = {}): Promise<Response> {
  return call(h, path, { ...init, cookie, token: null })
}

async function signup(h: Pick<Harness, 'base'>, username: string): Promise<string> {
  const res = await call(h, '/api/auth/signup', { token: null, body: { username, password: 'secret-123' } })
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('tg_session='))?.split(';')[0]
  if (!cookie) throw new Error(`signup for ${username} failed (${res.status})`)
  return cookie
}

function fakeVideo(size: number): Buffer {
  const head = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypqt  ', 'latin1')])
  return Buffer.concat([head, randomBytes(size - head.length)])
}

const sha256 = (buf: Uint8Array) => createHash('sha256').update(buf).digest('hex')

interface Queued {
  jobId: string
  uploadId: string
  sha256: string
  video: Buffer
}

/** Uploads a recording through the admin API, so its job is queued. */
async function queuedJob(h: Harness, cookie: string, slug: string, size = 150): Promise<Queued> {
  const video = fakeVideo(size)
  const res = await admin(h, cookie, '/api/admin/uploads', {
    body: { filename: `${slug}.mov`, size, unitId: 'mcv4u.u3', slug, title: `Lesson ${slug}`, summary: 'A test lesson.' },
  })
  if (res.status !== 201) throw new Error(`upload ${slug}: ${res.status} ${await res.text()}`)
  const up = (await res.json()) as { uploadId: string; jobId: string; chunks: number }
  for (let n = 0; n < up.chunks; n++) {
    const r = await admin(h, cookie, `/api/admin/uploads/${up.uploadId}/chunks/${n}`, { method: 'PUT', raw: video.subarray(n * CHUNK, (n + 1) * CHUNK) })
    if (r.status !== 200) throw new Error(`chunk ${n}: ${r.status}`)
  }
  const done = await admin(h, cookie, `/api/admin/uploads/${up.uploadId}/complete`, { body: {} })
  const { sha256: hash } = (await done.json()) as { sha256: string }
  return { jobId: up.jobId, uploadId: up.uploadId, sha256: hash, video }
}

interface JobJson {
  id: string
  slug: string
  status: string
  step: string
  heartbeatAt: number | null
  upload: { id: string; sha256: string | null; size: number; ext: string } | null
  answers: unknown[]
  extras: { chapters: unknown[]; callouts: unknown[] }
  outputs: string[]
  report: unknown
  result: unknown
  lessonId: string
  log?: string[]
}

async function adminJob(h: Harness, cookie: string, id: string): Promise<JobJson> {
  const res = await admin(h, cookie, `/api/admin/jobs/${id}`)
  expect(res.status).toBe(200)
  return (await res.json()) as JobJson
}

async function claim(h: Harness): Promise<JobJson | null> {
  const res = await call(h, '/api/worker/claim', { body: {} })
  if (res.status === 204) return null
  expect(res.status).toBe(200)
  return (await res.json()) as JobJson
}

function status(h: Harness, id: string, body: unknown) {
  return call(h, `/api/worker/jobs/${id}/status`, { body })
}

function putOutput(h: Harness, id: string, name: string, bytes: Uint8Array) {
  return call(h, `/api/worker/jobs/${id}/outputs/${name}`, { method: 'PUT', raw: bytes })
}

function sql(h: Harness, statement: string, ...params: (string | number)[]): void {
  const db = new DatabaseSync(h.dbPath)
  try {
    db.prepare(statement).run(...params)
  } finally {
    db.close()
  }
}

/** Takes a fresh job all the way to publishing: claimed, preview uploaded, reviewed, approved, claimed again. */
async function publishingJob(h: Harness, cookie: string, slug: string, preview: Buffer): Promise<string> {
  const { jobId } = await queuedJob(h, cookie, slug)
  const claimed = await claim(h)
  expect(claimed?.id).toBe(jobId)
  expect((await putOutput(h, jobId, 'preview.mp4', preview)).status).toBe(200)
  expect((await status(h, jobId, { status: 'ready_for_review', step: 'done' })).status).toBe(200)
  expect((await admin(h, cookie, `/api/admin/jobs/${jobId}/approve`, { body: {} })).status).toBe(200)
  const again = await claim(h)
  expect(again).toMatchObject({ id: jobId, status: 'publishing' })
  return jobId
}

/**
 * A replacement of lesson mcv4u.u2.<slug>'s video (a finished video, nothing to re-time), taken all
 * the way to publishing like publishingJob. `overrideJobId`: the replacement that is live now.
 */
async function publishingReplacement(h: Harness, cookie: string, slug: string, preview: Buffer, overrideJobId: string | null): Promise<string> {
  const video = fakeVideo(150)
  const replaces = {
    lessonId: `mcv4u.u2.${slug}`,
    mode: 'final',
    captions: 'new',
    poster: 'new',
    base: {
      overrideJobId,
      durationSec: 553.7,
      srcSd: `/media/videos/${slug}-720p.mp4`,
      live: { src: `/media/videos/${slug}.mp4`, poster: `/media/posters/${slug}.jpg`, captions: `/media/captions/${slug}.vtt`, durationSec: 553.7, callouts: [] },
      chapters: [{ t: 0, title: 'Intro' }],
      chaptersLocked: false,
      moments: [],
    },
  }
  const res = await admin(h, cookie, '/api/admin/uploads', {
    body: { filename: `${slug}.mov`, size: video.length, unitId: 'mcv4u.u1', slug, title: `Lesson ${slug}`, summary: 'A test lesson.', replaces },
  })
  if (res.status !== 201) throw new Error(`replace ${slug}: ${res.status} ${await res.text()}`)
  const up = (await res.json()) as { uploadId: string; jobId: string; chunks: number }
  for (let n = 0; n < up.chunks; n++) {
    expect((await admin(h, cookie, `/api/admin/uploads/${up.uploadId}/chunks/${n}`, { method: 'PUT', raw: video.subarray(n * CHUNK, (n + 1) * CHUNK) })).status).toBe(200)
  }
  expect((await admin(h, cookie, `/api/admin/uploads/${up.uploadId}/complete`, { body: {} })).status).toBe(200)
  expect((await claim(h))?.id).toBe(up.jobId)
  expect((await putOutput(h, up.jobId, 'preview.mp4', preview)).status).toBe(200)
  expect((await putOutput(h, up.jobId, 'retime.json', Buffer.from('{"version":1,"moments":[]}'))).status).toBe(200)
  expect((await status(h, up.jobId, { status: 'ready_for_review', step: 'done' })).status).toBe(200)
  expect((await admin(h, cookie, `/api/admin/jobs/${up.jobId}/approve`, { body: {} })).status).toBe(200)
  expect(await claim(h)).toMatchObject({ id: up.jobId, status: 'publishing', replaces: { mediaId: `${slug}-${up.jobId.slice(0, 8)}` } })
  return up.jobId
}

let h: Harness
let teacher: string

beforeAll(async () => {
  h = await start({}, true)
  teacher = h.teacher
}, 60_000)

afterAll(async () => {
  await stop(h)
  rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

describe('worker token', () => {
  it('turns the worker API off (404) when WORKER_TOKEN is unset or shorter than 32 characters', async () => {
    expect(WORKER_TOKEN_MIN_LENGTH).toBe(32)
    for (const workerToken of ['', 'x'.repeat(31)]) {
      const off = await start({ workerToken })
      try {
        const id = '00000000-0000-4000-8000-000000000000'
        for (const [path, init] of [
          ['/api/worker/claim', { body: {}, token: workerToken }],
          [`/api/worker/jobs/${id}/raw`, { token: workerToken }],
          [`/api/worker/jobs/${id}/status`, { body: {}, token: workerToken }],
          [`/api/worker/jobs/${id}/outputs/poster.jpg`, { method: 'PUT', raw: Buffer.from('x'), token: workerToken }],
        ] as [string, Call][]) {
          const res = await call(off, path, init)
          expect(res.status, `${workerToken.length} ${path}`).toBe(404)
          expect(await res.json()).toEqual({ error: 'not_found' })
        }
      } finally {
        await stop(off)
      }
    }
  })

  it('answers 403 forbidden to a missing or wrong token', async () => {
    const t = await start()
    try {
      const cases: Call[] = [
        { body: {}, token: null },
        { body: {}, token: `${TOKEN}x` },
        { body: {}, token: TOKEN.slice(0, -1) },
        { body: {}, token: null, headers: { Authorization: `Basic ${TOKEN}` } },
        { body: {}, token: null, headers: { Authorization: TOKEN } },
      ]
      for (const init of cases) {
        const res = await call(t, '/api/worker/claim', init)
        expect(res.status, JSON.stringify(init.headers ?? init.token)).toBe(403)
        expect(await res.json()).toEqual({ error: 'forbidden' })
      }
      // never from the query string
      const query = await call(t, `/api/worker/claim?token=${TOKEN}`, { body: {}, token: null })
      expect(query.status).toBe(403)
      const ok = await call(t, '/api/worker/claim', { body: {} })
      expect(ok.status).toBe(204)
    } finally {
      await stop(t)
    }
  })

  it('locks an IP out after 10 bad tokens in 10 minutes (429), even with the right token', async () => {
    const t = await start()
    try {
      for (let i = 1; i <= 10; i++) {
        const res = await call(t, '/api/worker/claim', { body: {}, token: `guess-${i}-${'y'.repeat(40)}` })
        expect(res.status, `guess ${i}`).toBe(403)
      }
      const right = await call(t, '/api/worker/claim', { body: {} })
      expect(right.status).toBe(429)
      expect(await right.json()).toEqual({ error: 'rate_limited' })
      expect(Number(right.headers.get('retry-after'))).toBeGreaterThan(500)
    } finally {
      await stop(t)
    }
  })

  it('keeps counting bad tokens across 00:00 UTC, when the IP key changes', async () => {
    // the worker router on its own, with a clock the test moves (createApp uses the real one)
    let clock = Date.parse('2026-12-01T23:59:00Z')
    const db = openDb(join(tmpRoot, `midnight-${++counter}.db`))
    const worker = createWorker({
      db,
      token: TOKEN,
      uploadDir: join(tmpRoot, 'midnight-uploads'),
      mediaDir: join(tmpRoot, 'midnight-media'),
      mediaPublicOrigin: 'https://media.example.com',
      now: () => clock,
    })
    const app = express()
    app.set('trust proxy', true)
    app.use('/api/worker', worker.router)
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const claim = (ip: string, token = TOKEN) =>
      call({ base }, '/api/worker/claim', { body: {}, token, headers: { 'X-Forwarded-For': ip } })
    const guess = (ip: string, i: number) => claim(ip, `guess-${i}-${'z'.repeat(40)}`)
    try {
      // 10 bad tokens at 23:59:00 lock the IP out until 00:09:00, past the key change at 00:00
      for (let i = 1; i <= 10; i++) expect((await guess('192.0.2.44', i)).status, `guess ${i}`).toBe(403)
      // another IP: 9 at 23:59:00, the 10th after midnight
      for (let i = 1; i <= 9; i++) expect((await guess('198.51.100.9', i)).status, `other guess ${i}`).toBe(403)

      clock = Date.parse('2026-12-02T00:00:30Z')
      const locked = await claim('192.0.2.44')
      expect(locked.status).toBe(429)
      expect(await locked.json()).toEqual({ error: 'rate_limited' })
      expect(locked.headers.get('retry-after')).toBe('510')
      expect((await guess('192.0.2.44', 11)).status).toBe(429)

      expect((await claim('198.51.100.9')).status).toBe(204)
      expect((await guess('198.51.100.9', 10)).status).toBe(403)
      const mixed = await claim('198.51.100.9')
      expect(mixed.status).toBe(429)
      // under the limit again once the 9 from before midnight expire at 00:09:00
      expect(mixed.headers.get('retry-after')).toBe('510')
      // an IP with no failures is not affected
      expect((await claim('203.0.113.7')).status).toBe(204)

      clock = Date.parse('2026-12-02T00:08:59Z')
      const last = await claim('192.0.2.44')
      expect(last.status).toBe(429)
      expect(last.headers.get('retry-after')).toBe('1')
      expect((await claim('198.51.100.9')).status).toBe(429)

      clock = Date.parse('2026-12-02T00:09:00Z')
      expect((await claim('192.0.2.44')).status).toBe(204)
      expect((await claim('198.51.100.9')).status).toBe(204)
      // the failure made after midnight still counts until 00:10:30: 9 more lock that IP again
      for (let i = 11; i <= 19; i++) expect((await guess('198.51.100.9', i)).status, `other guess ${i}`).toBe(403)
      const again = await claim('198.51.100.9')
      expect(again.status).toBe(429)
      expect(again.headers.get('retry-after')).toBe('90')
    } finally {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
      worker.dispose()
      db.close()
    }
  })

  it('needs no cookie and ignores one', async () => {
    const t = await start({}, true)
    try {
      const cookie = t.teacher
      const withCookie = await call(t, '/api/worker/claim', { body: {}, cookie, token: null })
      expect(withCookie.status).toBe(403)
    } finally {
      await stop(t)
    }
  })
})

describe('claim', () => {
  it('answers 204 when nothing is waiting', async () => {
    const c = await start()
    try {
      const res = await call(c, '/api/worker/claim', { body: {} })
      expect(res.status).toBe(204)
      expect(await res.text()).toBe('')
    } finally {
      await stop(c)
    }
  })

  it('claims the oldest queued or approved job: queued becomes processing, approved becomes publishing', async () => {
    const c = await start({}, true)
    try {
      const cookie = c.teacher
      const a = await queuedJob(c, cookie, 'oldest-queued')
      const b = await queuedJob(c, cookie, 'newest-queued')
      const approved = await queuedJob(c, cookie, 'middle-approved')
      sql(c, 'UPDATE lesson_jobs SET created_at = ? WHERE id = ?', 1000, a.jobId)
      sql(c, 'UPDATE lesson_jobs SET created_at = ? WHERE id = ?', 3000, b.jobId)
      sql(c, "UPDATE lesson_jobs SET created_at = ?, status = 'approved' WHERE id = ?", 2000, approved.jobId)
      // an uploading job is never claimed
      const unfinished = await admin(c, cookie, '/api/admin/uploads', {
        body: { filename: 'x.mp4', size: 100, unitId: 'mcv4u.u3', slug: 'unfinished', title: 'Unfinished', summary: 'A test lesson.' },
      })
      expect(unfinished.status).toBe(201)
      sql(c, "UPDATE lesson_jobs SET created_at = 1 WHERE status = 'uploading'")

      const before = Date.now()
      const first = await claim(c)
      expect(first).toMatchObject({ id: a.jobId, status: 'processing', step: 'claimed', slug: 'oldest-queued', lessonId: 'mcv4u.u3.oldest-queued' })
      expect(first?.heartbeatAt).toBeGreaterThanOrEqual(before)
      expect(first?.upload).toMatchObject({ id: a.uploadId, sha256: a.sha256, size: 150, ext: '.mov' })
      expect(first?.answers).toEqual([])
      expect(first?.extras).toEqual({ chapters: [], callouts: [] })
      expect(first?.log).toBeUndefined()
      expect((await claim(c))?.id).toBe(approved.jobId)
      expect((await adminJob(c, cookie, approved.jobId)).status).toBe('publishing')
      expect((await claim(c))?.id).toBe(b.jobId)
      expect(await claim(c)).toBeNull()
    } finally {
      await stop(c)
    }
  })

  it('hands over the board examples and extras with the job', async () => {
    const c = await start({}, true)
    try {
      const cookie = c.teacher
      const { jobId } = await queuedJob(c, cookie, 'with-extras')
      const pairs = [{ label: 'a', kind: 'derivative', f: 'x^3', answer: '3x^2', var: 'x' }]
      expect((await admin(c, cookie, `/api/admin/jobs/${jobId}/answers`, { method: 'PUT', body: { pairs } })).status).toBe(200)
      const extras = { chapters: [{ t: 0, title: 'Start' }], callouts: [] }
      expect((await admin(c, cookie, `/api/admin/jobs/${jobId}/extras`, { method: 'PUT', body: extras })).status).toBe(200)
      const job = await claim(c)
      expect(job?.answers).toEqual(pairs)
      expect(job?.extras).toEqual(extras)
    } finally {
      await stop(c)
    }
  })
})

describe('a job while processing', () => {
  let job: Queued

  beforeAll(async () => {
    job = await queuedJob(h, teacher, 'processing-rules', 200)
    const claimed = await claim(h)
    expect(claimed?.id).toBe(job.jobId)
  })

  it('serves the raw file to the worker, with Range', async () => {
    const full = await call(h, `/api/worker/jobs/${job.jobId}/raw`)
    expect(full.status).toBe(200)
    expect(full.headers.get('content-type')).toBe('application/octet-stream')
    expect(full.headers.get('cache-control')).toBe('no-store')
    expect(Buffer.from(await full.arrayBuffer()).equals(job.video)).toBe(true)

    const part = await call(h, `/api/worker/jobs/${job.jobId}/raw`, { headers: { Range: 'bytes=10-19' } })
    expect(part.status).toBe(206)
    expect(part.headers.get('content-range')).toBe('bytes 10-19/200')
    expect(Buffer.from(await part.arrayBuffer()).equals(job.video.subarray(10, 20))).toBe(true)

    expect((await call(h, `/api/worker/jobs/${job.jobId}/raw`, { token: null })).status).toBe(403)
    expect((await call(h, '/api/worker/jobs/00000000-0000-4000-8000-000000000000/raw')).status).toBe(404)
    expect((await call(h, '/api/worker/jobs/nope/raw')).status).toBe(404)
  })

  it('records heartbeats, steps and messages', async () => {
    const before = (await adminJob(h, teacher, job.jobId)).heartbeatAt ?? 0
    const res = await status(h, job.jobId, { step: 'transcribe', message: 'transcribed 412 words\nsecond line' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    const same = await status(h, job.jobId, { status: 'processing' })
    expect(same.status).toBe(200)
    const empty = await status(h, job.jobId, {})
    expect(empty.status).toBe(200)
    const after = await adminJob(h, teacher, job.jobId)
    expect(after.status).toBe('processing')
    expect(after.step).toBe('transcribe')
    expect(after.heartbeatAt).toBeGreaterThanOrEqual(before)
    expect(after.log?.slice(-2).map((l) => l.replace(/^\S+ /, ''))).toEqual(['transcribed 412 words', 'second line'])
  })

  it('validates the status body', async () => {
    const cases: [unknown, number, string][] = [
      [{ status: 'published' }, 409, 'invalid_transition'],
      [{ status: 'approved' }, 409, 'invalid_transition'],
      [{ status: 'queued' }, 409, 'invalid_transition'],
      [{ status: 'publishing' }, 409, 'invalid_transition'],
      [{ status: 'done' }, 400, 'invalid_status'],
      [{ status: 7 }, 400, 'invalid_status'],
      [{ step: 'two words' }, 400, 'invalid_step'],
      [{ step: 'x'.repeat(65) }, 400, 'invalid_step'],
      [{ message: 42 }, 400, 'invalid_message'],
      [{ message: 'x'.repeat(4001) }, 400, 'invalid_message'],
      [{ sha256: 'abc' }, 400, 'invalid_sha256'],
      [{ result: [1, 2] }, 400, 'invalid_result'],
      [{ result: 'ok' }, 400, 'invalid_result'],
      [{ result: { blob: 'x'.repeat(RESULT_MAX_BYTES) } }, 400, 'invalid_result'],
      [[1], 400, 'invalid_body'],
    ]
    for (const [body, code, error] of cases) {
      const res = await status(h, job.jobId, body)
      expect(res.status, JSON.stringify(body).slice(0, 60)).toBe(code)
      expect(await res.json()).toEqual({ error })
    }
    const unknown = await status(h, '00000000-0000-4000-8000-000000000000', {})
    expect(unknown.status).toBe(404)
    const form = await fetch(`${h.base}/api/worker/jobs/${job.jobId}/status`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'text/plain' },
      body: '{}',
    })
    expect(form.status).toBe(415)
    expect((await adminJob(h, teacher, job.jobId)).status).toBe('processing')
  })

  it('stores a result object of up to 64 KB', async () => {
    const result = { checks: { passed: 3, failed: 0 }, ratio: 0.98 }
    expect((await status(h, job.jobId, { result })).status).toBe(200)
    expect((await adminJob(h, teacher, job.jobId)).result).toEqual(result)
  })

  it('keeps the raw file when the downloaded copy does not match, and deletes it when it does', async () => {
    const rawPath = join(h.uploadDir, 'raw', `${job.uploadId}.mov`)
    const wrong = await status(h, job.jobId, { step: 'downloaded', sha256: 'f'.repeat(64) })
    expect(wrong.status).toBe(200)
    expect(existsSync(rawPath)).toBe(true)
    expect((await adminJob(h, teacher, job.jobId)).log?.at(-1)).toMatch(/does not match/)

    const right = await status(h, job.jobId, { step: 'downloaded', sha256: sha256(job.video).toUpperCase(), message: 'downloaded and verified' })
    expect(right.status).toBe(200)
    expect(existsSync(rawPath)).toBe(false)
    const after = await adminJob(h, teacher, job.jobId)
    expect(after.step).toBe('downloaded')
    expect(after.log?.at(-1)).toMatch(/raw file deleted/)
    const upload = await admin(h, teacher, `/api/admin/uploads/${job.uploadId}`)
    expect(((await upload.json()) as { status: string }).status).toBe('downloaded')
    // nothing left to download
    expect((await call(h, `/api/worker/jobs/${job.jobId}/raw`)).status).toBe(404)
  })

  it('accepts the five outputs by name, octet-stream only, up to the size limit', async () => {
    for (const name of ['evil.sh', 'preview.MP4', '.preview.mp4', 'preview.mp4.part', '..%2Fpreview.mp4']) {
      const res = await putOutput(h, job.jobId, name, Buffer.from('x'))
      expect(res.status, name).toBe(400)
      expect(await res.json()).toEqual({ error: 'invalid_name' })
    }
    const json = await call(h, `/api/worker/jobs/${job.jobId}/outputs/report.json`, { method: 'PUT', body: { a: 1 } })
    expect(json.status).toBe(415)

    const tooBig = await putOutput(h, job.jobId, 'preview.mp4', randomBytes(OUTPUT_MAX + 1))
    expect(tooBig.status).toBe(413)
    expect(await tooBig.json()).toEqual({ error: 'payload_too_large' })

    const preview = randomBytes(OUTPUT_MAX)
    const ok = await putOutput(h, job.jobId, 'preview.mp4', preview)
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ ok: true, size: OUTPUT_MAX })
    const dir = join(h.uploadDir, 'outputs', job.jobId)
    expect(readFileSync(join(dir, 'preview.mp4')).equals(preview)).toBe(true)

    const report = { autocut: { kept: 3, dropped: [{ reason: 'repeated take' }] } }
    expect((await putOutput(h, job.jobId, 'report.json', Buffer.from(JSON.stringify(report)))).status).toBe(200)
    // replacing an output is fine while processing
    const smaller = randomBytes(10)
    expect((await putOutput(h, job.jobId, 'preview.mp4', smaller)).status).toBe(200)
    expect(readFileSync(join(dir, 'preview.mp4')).equals(smaller)).toBe(true)
    expect(readdirSync(dir).sort()).toEqual(['preview.mp4', 'report.json'])

    const seen = await adminJob(h, teacher, job.jobId)
    expect(seen.outputs).toEqual(['preview.mp4', 'report.json'])
    expect(seen.report).toEqual(report)
    expect(seen.log?.at(-1)).toMatch(/received preview\.mp4 \(10 bytes\)/)
  })

  it('stops an output sent without a length once it passes the limit, and keeps nothing', async () => {
    const pieces = [randomBytes(600), randomBytes(600)]
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = pieces.shift()
        if (next) controller.enqueue(next)
        else controller.close()
      },
    })
    try {
      const res = await fetch(`${h.base}/api/worker/jobs/${job.jobId}/outputs/poster.jpg`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/octet-stream' },
        body: stream,
        duplex: 'half',
      } as RequestInit)
      expect(res.status).toBe(413)
      await res.arrayBuffer()
    } catch {
      // the server may drop the connection instead: that's fine too
    }
    const dir = join(h.uploadDir, 'outputs', job.jobId)
    for (let i = 0; i < 50 && readdirSync(dir).some((n) => n.endsWith('.part')); i++) await new Promise((r) => setTimeout(r, 20))
    expect(readdirSync(dir).sort()).toEqual(['preview.mp4', 'report.json'])
  })

  it('logs nothing when the worker hangs up part way through an output, and keeps no part file', async () => {
    const errors: unknown[] = []
    const w = await start({ logError: (err) => void errors.push(err) }, true)
    try {
      const { jobId } = await queuedJob(w, w.teacher, 'hang-up')
      expect((await claim(w))?.id).toBe(jobId)
      const dir = join(w.uploadDir, 'outputs', jobId)
      const req = request(`${w.base}/api/worker/jobs/${jobId}/outputs/preview.mp4`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/octet-stream', 'Content-Length': String(OUTPUT_MAX) },
      })
      req.on('error', () => {})
      req.write(randomBytes(100))
      await until(() => existsSync(dir) && readdirSync(dir).some((n) => n.endsWith('.part')), 'the part file')
      req.destroy()
      await until(() => readdirSync(dir).length === 0, 'the part file to go')
      await sleep(50)

      expect(errors).toEqual([])
      expect((await adminJob(w, w.teacher, jobId)).outputs).toEqual([])
      // the worker's retry goes through
      expect((await putOutput(w, jobId, 'preview.mp4', randomBytes(500))).status).toBe(200)
    } finally {
      await stop(w)
    }
  })

  it('moves to ready_for_review, after which outputs and status are fixed', async () => {
    const res = await status(h, job.jobId, { status: 'ready_for_review', step: 'checked', message: 'all checks passed' })
    expect(res.status).toBe(200)
    const after = await adminJob(h, teacher, job.jobId)
    expect(after.status).toBe('ready_for_review')
    expect(after.log?.slice(-2).map((l) => l.replace(/^\S+ /, ''))).toEqual(['all checks passed', 'status: processing to ready_for_review'])

    const late = await status(h, job.jobId, { message: 'one more thing' })
    expect(late.status).toBe(409)
    expect(await late.json()).toEqual({ error: 'invalid_state' })
    const output = await putOutput(h, job.jobId, 'poster.jpg', Buffer.from('x'))
    expect(output.status).toBe(409)
    expect((await call(h, `/api/worker/jobs/${job.jobId}/raw`)).status).toBe(409)
    expect((await call(h, `/api/worker/jobs/${job.jobId}/publish-video`, { body: {} })).status).toBe(409)
  })

  it('can fail a job', async () => {
    const other = await queuedJob(h, teacher, 'will-fail')
    expect((await claim(h))?.id).toBe(other.jobId)
    const res = await status(h, other.jobId, { status: 'failed', step: 'ffprobe', message: 'no video stream' })
    expect(res.status).toBe(200)
    expect((await adminJob(h, teacher, other.jobId)).status).toBe('failed')
    expect((await status(h, other.jobId, { status: 'processing' })).status).toBe(409)
  })
})

describe('publishing', () => {
  it('copies the preview to MEDIA_DIR/videos/<slug>-720p.mp4 and answers its public URL', async () => {
    const p = await start({}, true)
    try {
      const cookie = p.teacher
      const preview = randomBytes(800)
      const jobId = await publishingJob(p, cookie, 'chain-rule', preview)

      // a publishing job may only go to published or failed
      expect((await status(p, jobId, { status: 'ready_for_review' })).status).toBe(409)
      expect((await putOutput(p, jobId, 'preview.mp4', randomBytes(10))).status).toBe(409)

      const res = await call(p, `/api/worker/jobs/${jobId}/publish-video`, { body: {} })
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ ok: true, url: 'https://media.example.com/videos/chain-rule-720p.mp4' })
      const target = join(p.mediaDir, 'videos', 'chain-rule-720p.mp4')
      expect(readFileSync(target).equals(preview)).toBe(true)
      expect(readdirSync(join(p.mediaDir, 'videos'))).toEqual(['chain-rule-720p.mp4'])
      // the job owns the file now, so a retry may write it again
      expect((await call(p, `/api/worker/jobs/${jobId}/publish-video`, { body: {} })).status).toBe(200)
      // served by /media too (the same folder Caddy serves on the media host)
      const media = await fetch(`${p.base}/media/videos/chain-rule-720p.mp4`, { headers: { Range: 'bytes=0-9' } })
      expect(media.status).toBe(206)
      await media.arrayBuffer()

      const done = await status(p, jobId, { status: 'published', result: { url: 'https://stayonthetangent.ca/course/calculus-and-vectors/u3/chain-rule' } })
      expect(done.status).toBe(200)
      const job = await adminJob(p, cookie, jobId)
      expect(job.status).toBe('published')
      expect(job.lessonId).toBe('mcv4u.u3.chain-rule')
      expect(job.log?.some((l) => l.endsWith('video published as videos/chain-rule-720p.mp4'))).toBe(true)
      expect((await call(p, `/api/worker/jobs/${jobId}/publish-video`, { body: {} })).status).toBe(409)

      // another job for the same slug may not replace a different video...
      const other = await publishingJob(p, cookie, 'chain-rule', randomBytes(800))
      const clash = await call(p, `/api/worker/jobs/${other}/publish-video`, { body: {} })
      expect(clash.status).toBe(409)
      expect(await clash.json()).toEqual({ error: 'video_exists' })
      expect(readFileSync(target).equals(preview)).toBe(true)
      expect((await status(p, other, { status: 'failed', message: 'video exists' })).status).toBe(200)

      // ...but the very same bytes are fine
      const same = await publishingJob(p, cookie, 'chain-rule', preview)
      expect((await call(p, `/api/worker/jobs/${same}/publish-video`, { body: {} })).status).toBe(200)
      // and while the published job still holds the file, a later job's failure doesn't free it
      expect((await status(p, same, { status: 'failed', message: 'push failed' })).status).toBe(200)
      const third = await publishingJob(p, cookie, 'chain-rule', randomBytes(800))
      expect((await call(p, `/api/worker/jobs/${third}/publish-video`, { body: {} })).status).toBe(409)
      expect(readFileSync(target).equals(preview)).toBe(true)
    } finally {
      await stop(p)
    }
  })

  it('lets a new job replace a video whose only publisher failed or was rejected', async () => {
    const p = await start({}, true)
    try {
      const cookie = p.teacher
      const first = await publishingJob(p, cookie, 'chain-rule', randomBytes(800))
      expect((await call(p, `/api/worker/jobs/${first}/publish-video`, { body: {} })).status).toBe(200)
      // its commit never went live: the worker reports the publish as failed
      expect((await status(p, first, { status: 'failed', message: 'push failed' })).status).toBe(200)
      const fresh = randomBytes(900)
      const second = await publishingJob(p, cookie, 'chain-rule', fresh)
      expect((await call(p, `/api/worker/jobs/${second}/publish-video`, { body: {} })).status).toBe(200)
      expect(readFileSync(join(p.mediaDir, 'videos', 'chain-rule-720p.mp4')).equals(fresh)).toBe(true)
    } finally {
      await stop(p)
    }
  })

  it('publishes a replacement as <slug>-<first 8 of the job id>-720p.mp4, never over <slug>-720p.mp4, and each replacement anew', async () => {
    const p = await start({}, true)
    try {
      const cookie = p.teacher
      // the lesson's own video, put on the media host by hand (no job owns it)
      const videos = join(p.mediaDir, 'videos')
      mkdirSync(videos, { recursive: true })
      const own = randomBytes(300)
      writeFileSync(join(videos, 'chain-rule-720p.mp4'), own)

      const first = await publishingReplacement(p, cookie, 'chain-rule', randomBytes(800), null)
      const firstName = `chain-rule-${first.slice(0, 8)}-720p.mp4`
      const res = await call(p, `/api/worker/jobs/${first}/publish-video`, { body: {} })
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ ok: true, url: `https://media.example.com/videos/${firstName}` })
      expect((await adminJob(p, cookie, first)).log?.some((l) => l.endsWith(`video published as videos/${firstName}`))).toBe(true)
      expect((await status(p, first, { status: 'published', result: { dryRun: false } })).status).toBe(200)

      // the second replacement starts from the first: another new file, the first one stays for a rollback
      const firstBytes = readFileSync(join(videos, firstName))
      const second = await publishingReplacement(p, cookie, 'chain-rule', randomBytes(900), first)
      const secondName = `chain-rule-${second.slice(0, 8)}-720p.mp4`
      expect((await call(p, `/api/worker/jobs/${second}/publish-video`, { body: {} })).status).toBe(200)
      expect(readdirSync(videos).sort()).toEqual(['chain-rule-720p.mp4', firstName, secondName].sort())
      expect(readFileSync(join(videos, 'chain-rule-720p.mp4')).equals(own)).toBe(true)
      expect(readFileSync(join(videos, firstName)).equals(firstBytes)).toBe(true)
    } finally {
      await stop(p)
    }
  })

  it('needs the preview output', async () => {
    const p = await start({}, true)
    try {
      const cookie = p.teacher
      const { jobId } = await queuedJob(p, cookie, 'no-preview')
      sql(p, "UPDATE lesson_jobs SET status = 'publishing' WHERE id = ?", jobId)
      const res = await call(p, `/api/worker/jobs/${jobId}/publish-video`, { body: {} })
      expect(res.status).toBe(409)
      expect(await res.json()).toEqual({ error: 'missing_output' })
      expect(existsSync(join(p.mediaDir, 'videos'))).toBe(false)
    } finally {
      await stop(p)
    }
  })
})

describe('the heartbeat sweep', () => {
  it('puts jobs whose worker went quiet for 30 minutes back in the queue', async () => {
    const s = await start({}, true)
    const db = openDb(s.dbPath)
    try {
      const cookie = s.teacher
      const publishing = await publishingJob(s, cookie, 'quiet-publish', randomBytes(100))
      const quiet = await queuedJob(s, cookie, 'quiet')
      const busy = await queuedJob(s, cookie, 'busy')
      expect((await claim(s))?.id).toBe(quiet.jobId)
      expect((await claim(s))?.id).toBe(busy.jobId)

      const now = Date.now()
      sql(s, 'UPDATE lesson_jobs SET heartbeat_at = ? WHERE id IN (?, ?)', now - HEARTBEAT_TIMEOUT_MS - 1000, quiet.jobId, publishing)
      sql(s, 'UPDATE lesson_jobs SET heartbeat_at = ? WHERE id = ?', now - HEARTBEAT_TIMEOUT_MS + 60_000, busy.jobId)

      const logged: string[] = []
      const moved = sweepStaleJobs(db, now, (msg) => logged.push(msg))
      expect(moved.map((j) => j.id).sort()).toEqual([quiet.jobId, publishing].sort())
      expect(logged).toHaveLength(2)
      for (const line of logged) expect(line).toMatch(/^\[tangent\] job [0-9a-f-]{36}: no heartbeat/)

      expect((await adminJob(s, cookie, quiet.jobId)).status).toBe('queued')
      expect((await adminJob(s, cookie, publishing)).status).toBe('approved')
      expect((await adminJob(s, cookie, busy.jobId)).status).toBe('processing')
      const requeued = await adminJob(s, cookie, quiet.jobId)
      expect(requeued.step).toBe('requeued')
      expect(requeued.log?.at(-1)).toMatch(/stopped reporting; back to queued/)

      // the old worker run is told to stop; new claims pick the jobs up again (oldest first)
      expect((await status(s, quiet.jobId, { message: 'still here' })).status).toBe(409)
      expect(await claim(s)).toMatchObject({ id: publishing, status: 'publishing' })
      expect(await claim(s)).toMatchObject({ id: quiet.jobId, status: 'processing' })
      expect(sweepStaleJobs(db, Date.now())).toEqual([])
    } finally {
      db.close()
      await stop(s)
    }
  })
})
