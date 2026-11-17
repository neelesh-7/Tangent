import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { AddressInfo } from 'node:net'
import { createServer, request, type Server } from 'node:http'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { openDb } from './db.ts'
import { REQUEST_TIMEOUT_MS, applyServerTimeouts, createApp, type CreateAppOptions, type TangentApp } from './index.ts'
import { ANSWERS_MAX, cleanAnswerPair, cleanExtras, cleanFilename, relistAdminName, uploadExtension } from './admin.ts'
import {
  BodyTooLargeError,
  DISK_HEADROOM_BYTES,
  FINISHED_JOB_RETENTION_MS,
  INCOMPLETE_UPLOAD_TTL_MS,
  cleanupUploadFiles,
  hasFtyp,
  isBinaryUploadRoute,
  isClientAbort,
  parseAdminUsernames,
  parseMediaOrigin,
} from './uploads.ts'

const tmpRoot = mkdtempSync(join(tmpdir(), 'tangent-admin-test-'))
const SITE = 'https://stayonthetangent.ca'
const WORKER_TOKEN = 'w'.repeat(40)
const CHUNK = 64
const MAX_BYTES = 10_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

interface Harness {
  base: string
  app: TangentApp
  server: Server
  dir: string
  dbPath: string
  uploadDir: string
  mediaDir: string
  /** what the injected statfs reports as free */
  free: { bytes: number }
  /** session cookies of the accounts signed up before the app started (`StartWith.accounts`) */
  cookies: Map<string, string>
}

interface StartWith {
  /**
   * Accounts signed up before the app starts, on a short-lived app with no admin list, so they are
   * older than the list. An account made after its name was listed never gets admin rights.
   */
  accounts?: string[]
  /** start again on this folder and its database (a restart); never together with `accounts` */
  dir?: string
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

async function start(opts: Partial<CreateAppOptions> = {}, w: StartWith = {}): Promise<Harness> {
  if (w.dir && w.accounts) throw new Error('a restart signs nobody up first')
  const dir = w.dir ?? join(tmpRoot, `app-${++counter}`)
  mkdirSync(dir, { recursive: true })
  const free = { bytes: 1e15 }
  const uploadDir = join(dir, 'uploads')
  const mediaDir = join(dir, 'media')
  const dbPath = join(dir, 'tangent.db')
  // explicit, so ADMIN_USERNAMES, WORKER_TOKEN, UPLOAD_* or CORS_ORIGINS in the shell can't change the tests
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
    adminUsernames: parseAdminUsernames('Teacher, owner '),
    workerToken: WORKER_TOKEN,
    uploadDir,
    uploadChunkBytes: CHUNK,
    uploadMaxBytes: MAX_BYTES,
    adminDistDir: join(dir, 'dist-admin'),
    mediaPublicOrigin: 'https://media.example.com',
    statfs: async () => ({ bavail: BigInt(free.bytes), bsize: 1n }),
  }
  const cookies = new Map<string, string>()
  if (w.accounts && w.accounts.length > 0) {
    const pre = createApp({ ...base, adminUsernames: [] })
    const running = await listen(pre)
    try {
      for (const name of w.accounts) cookies.set(name, await signup(running, name))
    } finally {
      await stop({ server: running.server, app: pre })
    }
    // the admin list below is stored as listed strictly after these accounts were made
    await sleep(5)
  }
  const app = createApp({ ...base, ...opts })
  const { server, base: url } = await listen(app)
  return { base: url, app, server, dir, dbPath, uploadDir, mediaDir, free, cookies }
}

async function stop(h: Pick<Harness, 'server' | 'app'>): Promise<void> {
  h.server.closeAllConnections()
  await new Promise<void>((resolve) => h.server.close(() => resolve()))
  h.app.shutdown()
}

function cookieOf(h: Harness, name: string): string {
  const cookie = h.cookies.get(name)
  if (!cookie) throw new Error(`no account ${name} was signed up before the app started`)
  return cookie
}

interface Call {
  method?: string
  cookie?: string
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
  Object.assign(headers, init.headers)
  return fetch(h.base + path, { method: init.method ?? (body === undefined ? 'GET' : 'POST'), headers, body })
}

async function signup(h: Pick<Harness, 'base'>, username: string): Promise<string> {
  const res = await call(h, '/api/auth/signup', { body: { username, password: 'secret-123' } })
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('tg_session='))?.split(';')[0]
  if (!cookie) throw new Error(`signup for ${username} failed (${res.status})`)
  return cookie
}

/** A small "recording": an MP4 box header (`ftyp` at bytes 4-8) and random bytes. */
function fakeVideo(size: number): Buffer {
  const head = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom', 'latin1')])
  return Buffer.concat([head, randomBytes(size - head.length)])
}

const sha256 = (buf: Uint8Array) => createHash('sha256').update(buf).digest('hex')

interface NewUpload {
  uploadId: string
  jobId: string
  chunkSize: number
  chunks: number
}

function uploadBody(slug: string, size: number, extra: Record<string, unknown> = {}) {
  return { filename: 'IMG_7701 board.MOV', size, unitId: 'mcv4u.u3', slug, title: 'The chain rule', summary: 'Composite functions.', ...extra }
}

async function createUpload(h: Harness, cookie: string, slug: string, size: number): Promise<NewUpload> {
  const res = await call(h, '/api/admin/uploads', { cookie, body: uploadBody(slug, size) })
  if (res.status !== 201) throw new Error(`create upload ${slug}: ${res.status} ${await res.text()}`)
  return (await res.json()) as NewUpload
}

function chunkOf(video: Buffer, n: number): Buffer {
  return video.subarray(n * CHUNK, Math.min(video.length, (n + 1) * CHUNK))
}

function putChunk(h: Harness, cookie: string, uploadId: string, n: number | string, bytes: Uint8Array, headers?: Record<string, string>) {
  return call(h, `/api/admin/uploads/${uploadId}/chunks/${n}`, { method: 'PUT', cookie, raw: bytes, headers })
}

async function uploadAll(h: Harness, cookie: string, slug: string, video: Buffer): Promise<NewUpload & { sha256: string }> {
  const up = await createUpload(h, cookie, slug, video.length)
  for (let n = 0; n < up.chunks; n++) {
    const res = await putChunk(h, cookie, up.uploadId, n, chunkOf(video, n))
    if (res.status !== 200) throw new Error(`chunk ${n}: ${res.status}`)
  }
  const done = await call(h, `/api/admin/uploads/${up.uploadId}/complete`, { cookie, body: {} })
  if (done.status !== 200) throw new Error(`complete: ${done.status} ${await done.text()}`)
  const { sha256: hash } = (await done.json()) as { sha256: string }
  return { ...up, sha256: hash }
}

interface JobJson {
  id: string
  status: string
  step: string
  slug: string
  unitId: string
  lessonId: string
  upload: { id: string; filename: string; ext: string; size: number; chunkSize: number; chunks: number; receivedCount: number; sha256: string | null } | null
  answers: unknown[]
  extras: { chapters: unknown[]; callouts: unknown[] }
  outputs: string[]
  report: unknown
  result: unknown
  note: string | null
  log?: string[]
}

async function getJob(h: Harness, cookie: string, id: string): Promise<JobJson> {
  const res = await call(h, `/api/admin/jobs/${id}`, { cookie })
  expect(res.status).toBe(200)
  return (await res.json()) as JobJson
}

function uploadStatus(h: Harness, uploadId: string): string | undefined {
  const db = new DatabaseSync(h.dbPath)
  try {
    const row = db.prepare('SELECT status FROM uploads WHERE id = ?').get(uploadId)
    return row ? String(row.status) : undefined
  } finally {
    db.close()
  }
}

function setUploadStatus(h: Harness, uploadId: string, status: string): void {
  const db = new DatabaseSync(h.dbPath)
  try {
    db.prepare('UPDATE uploads SET status = ? WHERE id = ?').run(status, uploadId)
  } finally {
    db.close()
  }
}

function setJobColumns(h: Harness, id: string, values: Record<string, string | number>): void {
  const db = new DatabaseSync(h.dbPath)
  try {
    const cols = Object.keys(values)
    db.prepare(`UPDATE lesson_jobs SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...cols.map((c) => values[c] ?? null), id)
  } finally {
    db.close()
  }
}

const CORS_HEADERS = ['access-control-allow-origin', 'access-control-allow-credentials', 'access-control-allow-methods', 'access-control-allow-headers']

function corsHeadersOf(res: Response): Record<string, string> {
  const out: Record<string, string> = {}
  for (const name of CORS_HEADERS) {
    const v = res.headers.get(name)
    if (v !== null) out[name] = v
  }
  return out
}

let h: Harness
let teacher: string
let owner: string
let student: string

beforeAll(async () => {
  h = await start({}, { accounts: ['Teacher', 'OWNER'] })
  teacher = cookieOf(h, 'Teacher')
  owner = cookieOf(h, 'OWNER')
  student = await signup(h, 'student1')
}, 60_000)

afterAll(async () => {
  await stop(h)
  rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

describe('settings', () => {
  it('parses ADMIN_USERNAMES as a trimmed, lower-cased, comma-separated list', () => {
    expect(parseAdminUsernames(undefined)).toEqual([])
    expect(parseAdminUsernames(' , ')).toEqual([])
    expect(parseAdminUsernames(' Teacher ,owner,, Third.One ')).toEqual(['teacher', 'owner', 'third.one'])
  })

  it('parses MEDIA_PUBLIC_ORIGIN to an origin', () => {
    expect(parseMediaOrigin(undefined)).toBe('https://media.stayonthetangent.ca')
    expect(parseMediaOrigin('https://cdn.example.com/')).toBe('https://cdn.example.com')
    expect(parseMediaOrigin('javascript:alert(1)')).toBe('https://media.stayonthetangent.ca')
    expect(parseMediaOrigin('not a url')).toBe('https://media.stayonthetangent.ca')
  })

  it('lets application/octet-stream through the CSRF guard on the two binary PUT routes only', () => {
    const req = (method: string, path: string) => ({ method, path }) as Parameters<typeof isBinaryUploadRoute>[0]
    expect(isBinaryUploadRoute(req('PUT', '/admin/uploads/abc/chunks/0'))).toBe(true)
    expect(isBinaryUploadRoute(req('PUT', '/worker/jobs/abc/outputs/preview.mp4'))).toBe(true)
    expect(isBinaryUploadRoute(req('POST', '/admin/uploads/abc/chunks/0'))).toBe(false)
    expect(isBinaryUploadRoute(req('PUT', '/admin/uploads'))).toBe(false)
    expect(isBinaryUploadRoute(req('PUT', '/admin/uploads/abc/chunks/0/x'))).toBe(false)
    expect(isBinaryUploadRoute(req('PUT', '/progress'))).toBe(false)
    expect(isBinaryUploadRoute(req('PUT', '/worker/jobs/abc/status'))).toBe(false)
  })

  it('cleans the display file name and reads the extension from it', () => {
    expect(cleanFilename('C:\\fakepath\\IMG_1.MOV')).toBe('IMG_1.MOV')
    expect(cleanFilename('../../etc/x.mp4')).toBe('x.mp4')
    expect(cleanFilename('a\u202Eb\u0000.mov')).toBe('ab.mov')
    expect(cleanFilename('')).toBeUndefined()
    expect(cleanFilename(7)).toBeUndefined()
    expect(uploadExtension('IMG_1.MOV')).toBe('.mov')
    expect(uploadExtension('clip.m4v')).toBe('.m4v')
    expect(uploadExtension('clip.mp4.exe')).toBeUndefined()
    expect(uploadExtension('clip')).toBeUndefined()
    expect(uploadExtension('clip.avi')).toBeUndefined()
  })

  it('recognises an MP4 / QuickTime header', () => {
    expect(hasFtyp(fakeVideo(16))).toBe(true)
    expect(hasFtyp(Buffer.from('RIFF0000AVI LIST'))).toBe(false)
    expect(hasFtyp(Buffer.from('1234ftp'))).toBe(false)
  })

  it('gives the server 15 minutes to receive a request, as long as worker.py and the dashboard wait', () => {
    const server = createServer()
    const defaults = { request: server.requestTimeout, headers: server.headersTimeout }
    applyServerTimeouts(server)
    expect(REQUEST_TIMEOUT_MS).toBe(900_000)
    expect(server.requestTimeout).toBe(REQUEST_TIMEOUT_MS)
    expect(server.requestTimeout).toBeGreaterThan(defaults.request)
    expect(server.headersTimeout).toBe(defaults.headers)
  })

  it('tells a client hanging up from a real failure', () => {
    const aborted = Object.assign(new Error('aborted'), { code: 'ECONNRESET' })
    const disk = Object.assign(new Error('no space left on device'), { code: 'ENOSPC', syscall: 'write' })
    expect(isClientAbort({ destroyed: true }, aborted)).toBe(true)
    expect(isClientAbort({ destroyed: false }, aborted)).toBe(true)
    expect(isClientAbort({ destroyed: true }, new Error('premature close'))).toBe(true)
    expect(isClientAbort({ destroyed: false }, new Error('premature close'))).toBe(false)
    expect(isClientAbort({ destroyed: true }, disk)).toBe(false)
    expect(isClientAbort({ destroyed: true }, new BodyTooLargeError())).toBe(false)
  })
})

describe('admin access', () => {
  it('is a 404 for every admin route when ADMIN_USERNAMES is unset', async () => {
    const off = await start({ adminUsernames: [] })
    try {
      const cookie = await signup(off, 'Teacher')
      const upload = '00000000-0000-4000-8000-000000000000'
      const cases: [string, Call][] = [
        ['/api/admin/me', { cookie }],
        ['/api/admin/jobs', { cookie }],
        ['/api/admin/uploads', { cookie, body: uploadBody('off', 100) }],
        [`/api/admin/uploads/${upload}/chunks/0`, { cookie, method: 'PUT', raw: fakeVideo(64) }],
        ['/api/admin/me', {}],
      ]
      for (const [path, init] of cases) {
        const res = await call(off, path, init)
        expect(res.status, path).toBe(404)
        expect(await res.json()).toEqual({ error: 'not_found' })
      }
    } finally {
      await stop(off)
    }
  })

  it('answers 401 when signed out and 403 for a signed-in non-admin', async () => {
    for (const path of ['/api/admin/me', '/api/admin/jobs', '/api/admin/uploads/00000000-0000-4000-8000-000000000000']) {
      const out = await call(h, path)
      expect(out.status, path).toBe(401)
      expect(await out.json()).toEqual({ error: 'unauthenticated' })
      const not = await call(h, path, { cookie: student })
      expect(not.status, path).toBe(403)
      expect(await not.json()).toEqual({ error: 'forbidden' })
    }
    const write = await call(h, '/api/admin/uploads', { cookie: student, body: uploadBody('nope', 100) })
    expect(write.status).toBe(403)
  })

  it('lets every listed admin in, whatever the case of the username', async () => {
    const t = await call(h, '/api/admin/me', { cookie: teacher })
    expect(t.status).toBe(200)
    expect(await t.json()).toEqual({ username: 'Teacher', admin: true })
    const o = await call(h, '/api/admin/me', { cookie: owner })
    expect(await o.json()).toEqual({ username: 'OWNER', admin: true })
  })

  it('gives nothing to an account signed up under a listed name after it was listed, even after a restart', async () => {
    // 'teacher' and 'owner' are listed; only 'owner' had an account when the list was loaded
    const first = await start({}, { accounts: ['owner'] })
    let late = ''
    try {
      late = await signup(first, 'TEACHER')
      const me = await call(first, '/api/admin/me', { cookie: late })
      expect(me.status).toBe(403)
      expect(await me.json()).toEqual({ error: 'forbidden' })
      const upload = await call(first, '/api/admin/uploads', { cookie: late, body: uploadBody('squat', 100) })
      expect(upload.status).toBe(403)
      expect(await call(first, '/api/admin/jobs', { cookie: late }).then((r) => r.status)).toBe(403)
      // the name is taken for good (no account deletion), but it still brings no rights
      expect((await call(first, '/api/auth/signup', { body: { username: 'teacher', password: 'secret-123' } })).status).toBe(409)
      expect((await call(first, '/api/admin/me', { cookie: cookieOf(first, 'owner') })).status).toBe(200)
    } finally {
      await stop(first)
    }

    // the time each name was first listed is kept in the database, so a restart changes nothing
    const again = await start({}, { dir: first.dir })
    try {
      expect((await call(again, '/api/admin/me', { cookie: late })).status).toBe(403)
      expect((await call(again, '/api/admin/me', { cookie: cookieOf(first, 'owner') })).status).toBe(200)
    } finally {
      await stop(again)
    }

    // taking the name off the list forgets it; listing it again (after checking whose account it is) lets that account in
    await stop(await start({ adminUsernames: ['owner'] }, { dir: first.dir }))
    const relisted = await start({}, { dir: first.dir })
    try {
      const me = await call(relisted, '/api/admin/me', { cookie: late })
      expect(me.status).toBe(200)
      expect(await me.json()).toEqual({ username: 'TEACHER', admin: true })
    } finally {
      await stop(relisted)
    }
  })

  it('relists a name whose account came after the listing (scripts/admin-relist.ts), and only for an existing account', async () => {
    const first = await start({}, { accounts: ['owner'] })
    let late = ''
    try {
      late = await signup(first, 'Teacher')
      expect((await call(first, '/api/admin/me', { cookie: late })).status).toBe(403)
    } finally {
      await stop(first)
    }
    const db = openDb(first.dbPath)
    try {
      expect(relistAdminName(db, 'nobody-here')).toBe('no_account')
      expect(relistAdminName(db, 'TEACHER')).toBe('relisted')
      expect(relistAdminName(db, 'teacher')).toBe('not_listed')
    } finally {
      db.close()
    }
    const again = await start({}, { dir: first.dir })
    try {
      const me = await call(again, '/api/admin/me', { cookie: late })
      expect(me.status).toBe(200)
      expect(await me.json()).toEqual({ username: 'Teacher', admin: true })
      expect((await call(again, '/api/admin/me', { cookie: cookieOf(first, 'owner') })).status).toBe(200)
    } finally {
      await stop(again)
    }
  })

  it('warns at startup about listed names with no account or with one made too late, by count only', async () => {
    const warnings: string[] = []
    const opts = { adminUsernames: parseAdminUsernames('Teacher, owner, third'), logWarn: (msg: string) => void warnings.push(msg) }
    const first = await start(opts, { accounts: ['owner'] })
    try {
      expect(warnings).toEqual([expect.stringMatching(/^\[tangent\] ADMIN_USERNAMES lists 2 names with no account\. /)])
      await signup(first, 'teacher')
    } finally {
      await stop(first)
    }
    warnings.length = 0
    await stop(await start(opts, { dir: first.dir }))
    expect(warnings).toEqual([
      expect.stringMatching(/^\[tangent\] ADMIN_USERNAMES lists 1 name with no account\. /),
      expect.stringMatching(/^\[tangent\] ADMIN_USERNAMES lists 1 name whose account was made after the name was listed, /),
    ])
    for (const line of warnings) expect(line).not.toMatch(/teacher|owner|third/i)
    // nothing to say when every listed name has an older account, or when the list is empty
    warnings.length = 0
    await stop(await start({ ...opts, adminUsernames: ['owner'] }, { dir: first.dir }))
    await stop(await start({ ...opts, adminUsernames: [] }, { dir: first.dir }))
    expect(warnings).toEqual([])
  })

  it('refuses requests whose Sec-Fetch-Site is present and not same-origin', async () => {
    for (const site of ['same-site', 'cross-site', 'none']) {
      const res = await call(h, '/api/admin/me', { cookie: teacher, headers: { 'Sec-Fetch-Site': site } })
      expect(res.status, site).toBe(403)
      expect(await res.json()).toEqual({ error: 'cross_site_request' })
    }
    const same = await call(h, '/api/admin/me', { cookie: teacher, headers: { 'Sec-Fetch-Site': 'same-origin' } })
    expect(same.status).toBe(200)
  })

  it('never sends CORS headers on admin or worker routes, and refuses admin writes from the site', async () => {
    const api = await start({ corsOrigins: [SITE] }, { accounts: ['teacher'] })
    try {
      const cookie = cookieOf(api, 'teacher')
      const paths = ['/api/admin/me', '/api/admin/jobs', '/api/admin/uploads', '/api/worker/claim', '/api/worker/jobs/x/status']
      for (const path of paths) {
        const pre = await fetch(api.base + path, { method: 'OPTIONS', headers: { Origin: SITE, 'Access-Control-Request-Method': 'POST' } })
        expect(corsHeadersOf(pre), path).toEqual({})
        await pre.arrayBuffer()
        const get = await call(api, path, { cookie, headers: { Origin: SITE } })
        expect(corsHeadersOf(get), path).toEqual({})
        await get.arrayBuffer()
      }
      const me = await call(api, '/api/admin/me', { cookie, headers: { Origin: SITE } })
      expect(me.status).toBe(200)
      expect(corsHeadersOf(me)).toEqual({})
      const claim = await call(api, '/api/worker/claim', { body: {}, headers: { Origin: SITE, Authorization: `Bearer ${WORKER_TOKEN}` } })
      expect(corsHeadersOf(claim)).toEqual({})
      await claim.arrayBuffer()
      // from the learner site (same-site, so the cookie would go along): refused
      const write = await call(api, '/api/admin/uploads', { cookie, body: uploadBody('cors', 100), headers: { Origin: SITE, 'Sec-Fetch-Site': 'same-site' } })
      expect(write.status).toBe(403)
      expect(corsHeadersOf(write)).toEqual({})
      // the learner API still gets CORS
      const health = await fetch(`${api.base}/api/health`, { headers: { Origin: SITE } })
      expect(health.headers.get('access-control-allow-origin')).toBe(SITE)
      await health.arrayBuffer()
    } finally {
      await stop(api)
    }
  })
})

describe('upload validation', () => {
  it('accepts .mov, .mp4 and .m4v only', async () => {
    for (const filename of ['clip.avi', 'clip', 'clip.mov.exe', 'clip.MKV', '', 42]) {
      const res = await call(h, '/api/admin/uploads', { cookie: teacher, body: uploadBody('ext-test', 100, { filename }) })
      expect(res.status, String(filename)).toBe(400)
      const { error } = (await res.json()) as { error: string }
      expect(error, String(filename)).toMatch(/^invalid_(extension|filename)$/)
    }
  })

  it('takes a declared size of 1 to UPLOAD_MAX_BYTES', async () => {
    for (const size of [0, -1, 1.5, MAX_BYTES + 1, '100', null, Number.MAX_SAFE_INTEGER + 2]) {
      const res = await call(h, '/api/admin/uploads', { cookie: teacher, body: uploadBody('size-test', size as number) })
      expect(res.status, String(size)).toBe(400)
      expect(await res.json()).toEqual({ error: 'invalid_size' })
    }
  })

  it('validates the unit, slug, title and summary', async () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ unitId: 'mcv4u' }, 'invalid_unit'],
      [{ unitId: 'mcv4u.u0' }, 'invalid_unit'],
      [{ unitId: '../u3' }, 'invalid_unit'],
      [{ slug: 'Chain-Rule' }, 'invalid_slug'],
      [{ slug: 'chain--rule' }, 'invalid_slug'],
      [{ slug: '../x' }, 'invalid_slug'],
      [{ slug: 'a'.repeat(61) }, 'invalid_slug'],
      [{ title: '' }, 'invalid_title'],
      [{ title: 'x'.repeat(121) }, 'invalid_title'],
      [{ summary: 7 }, 'invalid_summary'],
      [{ summary: 'x'.repeat(501) }, 'invalid_summary'],
      [{ summary: '' }, 'invalid_summary'],
      [{ summary: '   ' }, 'invalid_summary'],
      [{ unitId: 'mcv4u.u5-' }, 'invalid_unit'],
      [{ unitId: 'mcv4u.u5-5-5' }, 'invalid_unit'],
    ]
    for (const [extra, error] of cases) {
      const res = await call(h, '/api/admin/uploads', { cookie: teacher, body: uploadBody('field-test', 100, extra) })
      expect(res.status, JSON.stringify(extra)).toBe(400)
      expect(await res.json()).toEqual({ error })
    }
    const notObject = await call(h, '/api/admin/uploads', { cookie: teacher, body: [1] })
    expect(await notObject.json()).toEqual({ error: 'invalid_body' })
  })

  it('accepts the class Unit 5.5 (mcv4u.u5-5)', async () => {
    const res = await call(h, '/api/admin/uploads', { cookie: teacher, body: uploadBody('unit-five-five', 100, { unitId: 'mcv4u.u5-5' }) })
    expect(res.status).toBe(201)
    const { uploadId } = (await res.json()) as NewUpload
    expect((await call(h, `/api/admin/uploads/${uploadId}/cancel`, { cookie: teacher, body: {} })).status).toBe(200)
  })

  it('cancels an unfinished upload: frees its slot and slug, deletes the file, rejects the job', async () => {
    const video = fakeVideo(CHUNK + 10)
    const up = await createUpload(h, teacher, 'cancel-me', video.length)
    expect((await putChunk(h, teacher, up.uploadId, 0, chunkOf(video, 0))).status).toBe(200)
    const raw = join(h.uploadDir, 'raw', `${up.uploadId}.mov`)
    expect(existsSync(raw)).toBe(true)

    const res = await call(h, `/api/admin/uploads/${up.uploadId}/cancel`, { cookie: teacher, body: {} })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(existsSync(raw)).toBe(false)
    const job = await getJob(h, teacher, up.jobId)
    expect(job.status).toBe('rejected')
    expect(job.step).toBe('upload_cancelled')

    // later chunks and a second cancel are refused; the slug is free again
    expect((await putChunk(h, teacher, up.uploadId, 1, chunkOf(video, 1))).status).toBe(409)
    expect((await call(h, `/api/admin/uploads/${up.uploadId}/cancel`, { cookie: teacher, body: {} })).status).toBe(409)
    const again = await createUpload(h, teacher, 'cancel-me', video.length)
    expect((await call(h, `/api/admin/uploads/${again.uploadId}/cancel`, { cookie: teacher, body: {} })).status).toBe(200)

    // unknown ids and non-admins
    expect((await call(h, `/api/admin/uploads/${randomUUID()}/cancel`, { cookie: teacher, body: {} })).status).toBe(404)
    expect((await call(h, `/api/admin/uploads/${up.uploadId}/cancel`, { cookie: student, body: {} })).status).toBe(403)
  })

  it('answers 507 when the disk would keep less than 1 GiB free', async () => {
    const tight = await start({}, { accounts: ['teacher'] })
    try {
      const cookie = cookieOf(tight, 'teacher')
      tight.free.bytes = DISK_HEADROOM_BYTES + 999
      const res = await call(tight, '/api/admin/uploads', { cookie, body: uploadBody('disk', 1000) })
      expect(res.status).toBe(507)
      expect(await res.json()).toEqual({ error: 'insufficient_storage' })
      expect(existsSync(join(tight.uploadDir, 'raw')) ? readdirSync(join(tight.uploadDir, 'raw')) : []).toEqual([])
      tight.free.bytes = DISK_HEADROOM_BYTES + 1000
      const ok = await call(tight, '/api/admin/uploads', { cookie, body: uploadBody('disk', 1000) })
      expect(ok.status).toBe(201)
      // the unfinished upload's 1000 bytes are reserved: a second one needs room for both
      tight.free.bytes = DISK_HEADROOM_BYTES + 1500
      const second = await call(tight, '/api/admin/uploads', { cookie, body: uploadBody('disk-two', 1000) })
      expect(second.status).toBe(507)
    } finally {
      await stop(tight)
    }
  })

  it('allows at most 2 uploads at once, and one active job per slug', async () => {
    const busy = await start({}, { accounts: ['owner'] })
    try {
      const cookie = cookieOf(busy, 'owner')
      const video = fakeVideo(100)
      const a = await createUpload(busy, cookie, 'first', video.length)
      await createUpload(busy, cookie, 'second', video.length)
      const third = await call(busy, '/api/admin/uploads', { cookie, body: uploadBody('third', 100) })
      expect(third.status).toBe(409)
      expect(await third.json()).toEqual({ error: 'too_many_uploads' })

      for (let n = 0; n < a.chunks; n++) expect((await putChunk(busy, cookie, a.uploadId, n, chunkOf(video, n))).status).toBe(200)
      expect((await call(busy, `/api/admin/uploads/${a.uploadId}/complete`, { cookie, body: {} })).status).toBe(200)
      const again = await call(busy, '/api/admin/uploads', { cookie, body: uploadBody('third', 100) })
      expect(again.status).toBe(201)

      const same = await call(busy, '/api/admin/uploads', { cookie, body: uploadBody('first', 100, { unitId: 'mcv4u.u4' }) })
      expect(same.status).toBe(409)
      expect(await same.json()).toEqual({ error: 'job_exists' })
    } finally {
      await stop(busy)
    }
  })

  it('names files on disk by UUID only; the browser file name is display text', async () => {
    const named = await start({}, { accounts: ['teacher'] })
    try {
      const cookie = cookieOf(named, 'teacher')
      const res = await call(named, '/api/admin/uploads', {
        cookie,
        body: uploadBody('names', 200, { filename: 'C:\\Users\\someone\\..\\IMG 7701 (final).MOV' }),
      })
      expect(res.status).toBe(201)
      const up = (await res.json()) as NewUpload
      expect(up.uploadId).toMatch(UUID)
      expect(up.jobId).toMatch(UUID)
      expect(up).toEqual({ uploadId: up.uploadId, jobId: up.jobId, chunkSize: CHUNK, chunks: 4 })
      expect(readdirSync(join(named.uploadDir, 'raw'))).toEqual([`${up.uploadId}.mov`])
      const job = await getJob(named, cookie, up.jobId)
      expect(job.upload?.filename).toBe('IMG 7701 (final).MOV')
      expect(job.upload?.ext).toBe('.mov')
      expect(job.lessonId).toBe('mcv4u.u3.names')
      expect(job.status).toBe('uploading')
    } finally {
      await stop(named)
    }
  })
})

describe('chunks', () => {
  let up: NewUpload
  const video = fakeVideo(200) // 4 chunks: 64, 64, 64, 8

  beforeAll(async () => {
    up = await createUpload(h, teacher, 'chunk-rules', video.length)
  })

  it('needs exactly chunkSize bytes, except the last chunk', async () => {
    const short = await putChunk(h, teacher, up.uploadId, 1, video.subarray(64, 100))
    expect(short.status).toBe(400)
    expect(await short.json()).toEqual({ error: 'invalid_chunk_size' })
    const long = await putChunk(h, teacher, up.uploadId, 1, video.subarray(64, 129))
    expect(long.status).toBe(400)
    const lastLong = await putChunk(h, teacher, up.uploadId, 3, video.subarray(190, 200))
    expect(lastLong.status).toBe(400)
    const lastShort = await putChunk(h, teacher, up.uploadId, 3, video.subarray(192, 199))
    expect(lastShort.status).toBe(400)
    const last = await putChunk(h, teacher, up.uploadId, 3, chunkOf(video, 3))
    expect(last.status).toBe(200)
    expect(await last.json()).toEqual({ ok: true, receivedCount: 1, chunks: 4 })
  })

  it('takes n as an integer in [0, chunks)', async () => {
    for (const n of ['-1', '4', '99', 'abc', '1.5', '1e1']) {
      const res = await putChunk(h, teacher, up.uploadId, n, video.subarray(0, 64))
      expect(res.status, n).toBe(400)
      expect(await res.json()).toEqual({ error: 'invalid_chunk' })
    }
    const unknown = await putChunk(h, teacher, '00000000-0000-4000-8000-000000000000', 0, chunkOf(video, 0))
    expect(unknown.status).toBe(404)
    const notUuid = await putChunk(h, teacher, 'NOT-A-UUID', 0, chunkOf(video, 0))
    expect(notUuid.status).toBe(404)
  })

  it('needs `ftyp` at bytes 4-8 of chunk 0, and writes nothing otherwise', async () => {
    const avi = Buffer.concat([Buffer.from('RIFF0000AVI LIST'), video.subarray(16, 64)])
    const res = await putChunk(h, teacher, up.uploadId, 0, avi)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid_file' })
    const status = (await (await call(h, `/api/admin/uploads/${up.uploadId}`, { cookie: teacher })).json()) as { received: number[] }
    expect(status.received).toEqual([3])
    const raw = readFileSync(join(h.uploadDir, 'raw', `${up.uploadId}.mov`))
    expect(raw.subarray(0, 64).equals(Buffer.alloc(64))).toBe(true)
  })

  it('is application/octet-stream only', async () => {
    const json = await call(h, `/api/admin/uploads/${up.uploadId}/chunks/1`, { method: 'PUT', cookie: teacher, body: { a: 1 } })
    expect(json.status).toBe(415)
    const text = await fetch(`${h.base}/api/admin/uploads/${up.uploadId}/chunks/1`, {
      method: 'PUT',
      headers: { Cookie: teacher, 'Content-Type': 'text/plain' },
      body: chunkOf(video, 1),
    })
    expect(text.status).toBe(415)
    expect(await text.json()).toEqual({ error: 'unsupported_media_type' })
    // and octet-stream is refused on every other write
    const other = await fetch(`${h.base}/api/admin/uploads`, {
      method: 'POST',
      headers: { Cookie: teacher, 'Content-Type': 'application/octet-stream' },
      body: JSON.stringify(uploadBody('octet', 100)),
    })
    expect(other.status).toBe(415)
  })

  it('overwrites a repeated chunk in place (idempotent)', async () => {
    const wrong = Buffer.alloc(64, 0x41)
    expect((await putChunk(h, teacher, up.uploadId, 1, wrong)).status).toBe(200)
    expect((await putChunk(h, teacher, up.uploadId, 1, chunkOf(video, 1))).status).toBe(200)
    const status = (await (await call(h, `/api/admin/uploads/${up.uploadId}`, { cookie: teacher })).json()) as { received: number[] }
    expect(status.received).toEqual([1, 3])
    const raw = readFileSync(join(h.uploadDir, 'raw', `${up.uploadId}.mov`))
    expect(raw.subarray(64, 128).equals(chunkOf(video, 1))).toBe(true)
  })

  it('stops counting a received chunk whose rewrite arrives cut short', async () => {
    // sent without a Content-Length (chunked), so the server only finds out at the end
    const pieces = [Buffer.alloc(40, 0x42)]
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = pieces.shift()
        if (next) controller.enqueue(next)
        else controller.close()
      },
    })
    const res = await fetch(`${h.base}/api/admin/uploads/${up.uploadId}/chunks/1`, {
      method: 'PUT',
      headers: { Cookie: teacher, 'Content-Type': 'application/octet-stream' },
      body,
      duplex: 'half',
    } as RequestInit)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid_chunk_size' })
    const cut = (await (await call(h, `/api/admin/uploads/${up.uploadId}`, { cookie: teacher })).json()) as { received: number[] }
    expect(cut.received).toEqual([3])
    // sending it again whole puts it back
    expect((await putChunk(h, teacher, up.uploadId, 1, chunkOf(video, 1))).status).toBe(200)
  })

  it('logs nothing when the browser hangs up part way through a chunk, and forgets the chunk', async () => {
    const errors: unknown[] = []
    const a = await start({ logError: (err) => void errors.push(err) }, { accounts: ['teacher'] })
    try {
      const cookie = cookieOf(a, 'teacher')
      const v = fakeVideo(200)
      const u = await createUpload(a, cookie, 'hang-up', v.length)
      expect((await putChunk(a, cookie, u.uploadId, 1, chunkOf(v, 1))).status).toBe(200)
      const received = async () => ((await (await call(a, `/api/admin/uploads/${u.uploadId}`, { cookie })).json()) as { received: number[] }).received
      const completeError = async () => ((await (await call(a, `/api/admin/uploads/${u.uploadId}/complete`, { cookie, body: {} })).json()) as { error?: string }).error

      // a rewrite of chunk 1 that declares all its bytes, sends a third of them and hangs up
      const req = request(`${a.base}/api/admin/uploads/${u.uploadId}/chunks/1`, {
        method: 'PUT',
        headers: { Cookie: cookie, 'Content-Type': 'application/octet-stream', 'Content-Length': String(CHUNK) },
      })
      req.on('error', () => {})
      req.write(v.subarray(CHUNK, CHUNK + 20))
      // the server is on it once chunk 1 stops counting and /complete says it is busy
      await until(async () => (await received()).length === 0, 'the rewrite to start')
      expect(await completeError()).toBe('upload_busy')
      req.destroy()
      await until(async () => (await completeError()) === 'incomplete', 'the server to let go of the chunk')
      await sleep(50)

      expect(errors).toEqual([])
      expect(await received()).toEqual([])
      // the dashboard's retry puts it back
      expect((await putChunk(a, cookie, u.uploadId, 1, chunkOf(v, 1))).status).toBe(200)
      expect(await received()).toEqual([1])
    } finally {
      await stop(a)
    }
  })

  it('reports what arrived, so a reload can resume', async () => {
    const res = await call(h, `/api/admin/uploads/${up.uploadId}`, { cookie: teacher })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: [1, 3], chunks: 4, chunkSize: CHUNK, size: 200, status: 'uploading' })
    const unknown = await call(h, '/api/admin/uploads/00000000-0000-4000-8000-000000000000', { cookie: teacher })
    expect(unknown.status).toBe(404)
  })

  it('completes only with every chunk in, then hashes the file and queues the job', async () => {
    const early = await call(h, `/api/admin/uploads/${up.uploadId}/complete`, { cookie: teacher, body: {} })
    expect(early.status).toBe(409)
    expect(await early.json()).toEqual({ error: 'incomplete' })

    // resume: send what's missing, in any order
    expect((await putChunk(h, teacher, up.uploadId, 2, chunkOf(video, 2))).status).toBe(200)
    expect((await putChunk(h, teacher, up.uploadId, 0, chunkOf(video, 0))).status).toBe(200)
    // a bad chunk 0 writes nothing, so it doesn't undo the good one
    expect((await putChunk(h, teacher, up.uploadId, 0, Buffer.alloc(64, 0x43))).status).toBe(400)
    const done = await call(h, `/api/admin/uploads/${up.uploadId}/complete`, { cookie: teacher, body: {} })
    expect(done.status).toBe(200)
    expect(await done.json()).toEqual({ ok: true, sha256: sha256(video) })
    expect(readFileSync(join(h.uploadDir, 'raw', `${up.uploadId}.mov`)).equals(video)).toBe(true)

    const job = await getJob(h, teacher, up.jobId)
    expect(job.status).toBe('queued')
    expect(job.upload).toEqual({ id: up.uploadId, filename: 'IMG_7701 board.MOV', ext: '.mov', size: 200, chunkSize: CHUNK, chunks: 4, receivedCount: 4, sha256: sha256(video) })

    // repeating complete is harmless; chunks are closed now
    const again = await call(h, `/api/admin/uploads/${up.uploadId}/complete`, { cookie: teacher, body: {} })
    expect(await again.json()).toEqual({ ok: true, sha256: sha256(video) })
    const late = await putChunk(h, teacher, up.uploadId, 1, chunkOf(video, 1))
    expect(late.status).toBe(409)
    expect(await late.json()).toEqual({ error: 'upload_closed' })
    const status = (await (await call(h, `/api/admin/uploads/${up.uploadId}`, { cookie: teacher })).json()) as { status: string }
    expect(status.status).toBe('complete')
  })

  it('refuses to complete when the file on disk is not the declared size', async () => {
    const odd = fakeVideo(100)
    const u = await createUpload(h, teacher, 'size-mismatch', odd.length)
    for (let n = 0; n < u.chunks; n++) await putChunk(h, teacher, u.uploadId, n, chunkOf(odd, n))
    appendFileSync(join(h.uploadDir, 'raw', `${u.uploadId}.mov`), Buffer.from('extra'))
    const res = await call(h, `/api/admin/uploads/${u.uploadId}/complete`, { cookie: teacher, body: {} })
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'size_mismatch' })
  })

  it('hashes a multi-chunk file the same as hashing it in one go', async () => {
    const big = await start({ uploadChunkBytes: 1024 * 1024, uploadMaxBytes: 8 * 1024 * 1024 }, { accounts: ['teacher'] })
    try {
      const cookie = cookieOf(big, 'teacher')
      const video3 = fakeVideo(3 * 1024 * 1024 + 123)
      const res = await call(big, '/api/admin/uploads', { cookie, body: uploadBody('big', video3.length, { filename: 'big.mp4' }) })
      const u = (await res.json()) as NewUpload
      expect(u.chunks).toBe(4)
      // in parallel, out of order
      const results = await Promise.all(
        [3, 1, 0, 2].map((n) => putChunk(big, cookie, u.uploadId, n, video3.subarray(n * u.chunkSize, (n + 1) * u.chunkSize))),
      )
      expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200])
      const done = await call(big, `/api/admin/uploads/${u.uploadId}/complete`, { cookie, body: {} })
      expect(await done.json()).toEqual({ ok: true, sha256: sha256(video3) })
      expect(readdirSync(join(big.uploadDir, 'raw'))).toEqual([`${u.uploadId}.mp4`])
    } finally {
      await stop(big)
    }
  })
})

describe('jobs', () => {
  let jobId: string
  let uploadId: string

  beforeAll(async () => {
    ;({ jobId, uploadId } = await uploadAll(h, teacher, 'job-edits', fakeVideo(130)))
  })

  it('lists jobs newest first without logs, and shows one with its log', async () => {
    const res = await call(h, '/api/admin/jobs', { cookie: owner })
    expect(res.status).toBe(200)
    const { jobs } = (await res.json()) as { jobs: (JobJson & { createdAt: number })[] }
    expect(jobs[0]?.id).toBe(jobId)
    expect(jobs.map((j) => j.createdAt)).toEqual([...jobs.map((j) => j.createdAt)].sort((a, b) => b - a))
    for (const job of jobs) expect(job.log).toBeUndefined()

    const job = await getJob(h, owner, jobId)
    expect(Object.keys(job).sort()).toEqual(
      [
        'answers', 'createdAt', 'extras', 'heartbeatAt', 'id', 'lessonId', 'log', 'note', 'outputs', 'report', 'result',
        'slug', 'status', 'step', 'summary', 'title', 'unitId', 'updatedAt', 'upload',
      ].sort(),
    )
    expect(job.log?.some((line) => line.endsWith('upload complete; queued for the worker'))).toBe(true)
    expect(job.log?.every((line) => /^\d{4}-\d{2}-\d{2}T/.test(line))).toBe(true)
    expect(job.outputs).toEqual([])
    expect(job.report).toBeNull()
    // never usernames or user ids
    expect(JSON.stringify(job)).not.toMatch(/Teacher|createdBy|created_by/)

    expect((await call(h, '/api/admin/jobs/00000000-0000-4000-8000-000000000000', { cookie: owner })).status).toBe(404)
    expect((await call(h, '/api/admin/jobs/nope', { cookie: owner })).status).toBe(404)
  })

  it('saves board examples in the check_answers.py --job format', async () => {
    const pairs = [
      { label: "h'(x)", kind: 'derivative', f: 'sin(x^2)', answer: '2x cos(x^2)', var: 'x', extra: 'dropped' },
      { label: 'value', kind: 'value', f: 'x^3', answer: '8', var: 't', at: 2, order: 1, positive: true },
      { kind: 'equal', f: '(x+1)^2', answer: 'x^2+2x+1', at: '1/2' },
    ]
    const res = await call(h, `/api/admin/jobs/${jobId}/answers`, { method: 'PUT', cookie: teacher, body: { pairs } })
    expect(res.status).toBe(200)
    const { job } = (await res.json()) as { job: JobJson }
    expect(job.answers).toEqual([
      { label: "h'(x)", kind: 'derivative', f: 'sin(x^2)', answer: '2x cos(x^2)', var: 'x' },
      { label: 'value', kind: 'value', f: 'x^3', answer: '8', var: 't', at: 2, order: 1, positive: true },
      { label: '', kind: 'equal', f: '(x+1)^2', answer: 'x^2+2x+1', var: 'x', at: '1/2' },
    ])
    expect((await getJob(h, owner, jobId)).answers).toHaveLength(3)
  })

  it('refuses malformed board examples', async () => {
    const good = { label: 'a', kind: 'derivative', f: 'x^2', answer: '2x', var: 'x' }
    const bad: unknown[] = [
      { pairs: Array.from({ length: ANSWERS_MAX + 1 }, () => good) },
      { pairs: [{ ...good, f: 'x'.repeat(301) }] },
      { pairs: [{ ...good, label: 'x'.repeat(301) }] },
      { pairs: [{ ...good, kind: 'integral' }] },
      { pairs: [{ ...good, var: 'xy' }] },
      { pairs: [{ ...good, order: 6 }] },
      { pairs: [{ ...good, answer: '' }] },
      { pairs: [{ ...good, positive: 'yes' }] },
      { pairs: ['x^2'] },
      { pairs: 'x' },
      [good],
    ]
    for (const body of bad) {
      const res = await call(h, `/api/admin/jobs/${jobId}/answers`, { method: 'PUT', cookie: teacher, body })
      expect(res.status, JSON.stringify(body).slice(0, 80)).toBe(400)
      expect(await res.json()).toEqual({ error: 'invalid_answers' })
    }
    const fifty = await call(h, `/api/admin/jobs/${jobId}/answers`, { method: 'PUT', cookie: teacher, body: { pairs: Array.from({ length: 50 }, () => good) } })
    expect(fifty.status).toBe(200)
    expect(cleanAnswerPair({ ...good, f: 'x'.repeat(300) })).not.toBeNull()
  })

  it('saves chapters and callouts in final-video seconds, sorted', async () => {
    const body = {
      chapters: [
        { t: 95.5, title: 'Second example' },
        { t: 0, title: 'The rule' },
      ],
      callouts: [{ t: 40, until: 46, kind: 'correction', text: 'The board says 2x here, not x^2.' }],
    }
    const res = await call(h, `/api/admin/jobs/${jobId}/extras`, { method: 'PUT', cookie: teacher, body })
    expect(res.status).toBe(200)
    const { job } = (await res.json()) as { job: JobJson }
    expect(job.extras).toEqual({
      chapters: [
        { t: 0, title: 'The rule' },
        { t: 95.5, title: 'Second example' },
      ],
      callouts: [{ t: 40, until: 46, kind: 'correction', text: 'The board says 2x here, not x^2.' }],
    })
    expect(cleanExtras({ callouts: [{ t: 1, until: 2, kind: 'key-step', text: 'k' }] })?.callouts).toHaveLength(1)
    const bad: unknown[] = [
      { chapters: [{ t: -1, title: 'x' }] },
      { chapters: [{ t: 1, title: '' }] },
      { chapters: [{ t: '1', title: 'x' }] },
      { callouts: [{ t: 5, until: 5, kind: 'correction', text: 'x' }] },
      { callouts: [{ t: 5, until: 9, kind: 'title', text: 'x' }] },
      { callouts: [{ t: 5, until: 9, kind: 'correction', text: 'x'.repeat(301) }] },
      { chapters: 'none' },
      { chapters: Array.from({ length: 51 }, (_, i) => ({ t: i, title: 'x' })) },
    ]
    for (const b of bad) {
      const r = await call(h, `/api/admin/jobs/${jobId}/extras`, { method: 'PUT', cookie: teacher, body: b })
      expect(r.status, JSON.stringify(b).slice(0, 80)).toBe(400)
      expect(await r.json()).toEqual({ error: 'invalid_extras' })
    }
  })

  it('rejects a queued job before the worker takes it, deleting the recording and freeing the slug', async () => {
    const video = fakeVideo(CHUNK + 10)
    const up = await uploadAll(h, teacher, 'wrong-file', video)
    const raw = join(h.uploadDir, 'raw', `${up.uploadId}.mov`)
    expect(existsSync(raw)).toBe(true)
    expect((await getJob(h, teacher, up.jobId)).status).toBe('queued')
    expect((await call(h, `/api/admin/jobs/${up.jobId}/approve`, { cookie: teacher, body: {} })).status).toBe(409)

    const res = await call(h, `/api/admin/jobs/${up.jobId}/reject`, { cookie: teacher, body: { note: 'Wrong recording.' } })
    expect(res.status).toBe(200)
    expect(((await res.json()) as { job: JobJson }).job).toMatchObject({ status: 'rejected', note: 'Wrong recording.' })
    expect(existsSync(raw)).toBe(false)
    expect((await call(h, `/api/admin/jobs/${up.jobId}/reject`, { cookie: teacher, body: {} })).status).toBe(409)
    // the slug is free again
    const again = await createUpload(h, teacher, 'wrong-file', video.length)
    expect((await call(h, `/api/admin/uploads/${again.uploadId}/cancel`, { cookie: teacher, body: {} })).status).toBe(200)
  })

  it('approves only from ready_for_review and rejects from queued, ready_for_review or failed', async () => {
    const early = await call(h, `/api/admin/jobs/${jobId}/approve`, { cookie: teacher, body: {} })
    expect(early.status).toBe(409)
    expect(await early.json()).toEqual({ error: 'invalid_state' })
    setJobColumns(h, jobId, { status: 'processing' })
    const earlyReject = await call(h, `/api/admin/jobs/${jobId}/reject`, { cookie: teacher, body: {} })
    expect(earlyReject.status).toBe(409)

    setJobColumns(h, jobId, { status: 'ready_for_review' })
    const badNote = await call(h, `/api/admin/jobs/${jobId}/approve`, { cookie: teacher, body: { note: 'x'.repeat(1001) } })
    expect(badNote.status).toBe(400)
    expect(await badNote.json()).toEqual({ error: 'invalid_note' })
    const ok = await call(h, `/api/admin/jobs/${jobId}/approve`, { cookie: owner, body: { note: 'Looks right.' } })
    expect(ok.status).toBe(200)
    const { job } = (await ok.json()) as { job: JobJson }
    expect(job.status).toBe('approved')
    expect(job.note).toBe('Looks right.')

    // no edits once approved
    const edit = await call(h, `/api/admin/jobs/${jobId}/answers`, { method: 'PUT', cookie: teacher, body: { pairs: [] } })
    expect(edit.status).toBe(409)
    expect(await edit.json()).toEqual({ error: 'invalid_state' })
    expect((await call(h, `/api/admin/jobs/${jobId}/reject`, { cookie: teacher, body: {} })).status).toBe(409)

    setJobColumns(h, jobId, { status: 'failed' })
    const fix = await call(h, `/api/admin/jobs/${jobId}/extras`, { method: 'PUT', cookie: teacher, body: { chapters: [], callouts: [] } })
    expect(fix.status).toBe(200)
    const raw = join(h.uploadDir, 'raw', `${uploadId}.mov`)
    expect(existsSync(raw)).toBe(true)
    expect(uploadStatus(h, uploadId)).toBe('complete')
    const rejected = await call(h, `/api/admin/jobs/${jobId}/reject`, { cookie: teacher, body: { note: 'Re-record the second half.' } })
    expect(rejected.status).toBe(200)
    expect(((await rejected.json()) as { job: JobJson }).job).toMatchObject({ status: 'rejected', note: 'Re-record the second half.' })
    // it failed before the worker took the recording, so the reject deletes it
    expect(existsSync(raw)).toBe(false)
    expect(uploadStatus(h, uploadId)).toBe('deleted')
  })

  it('leaves a recording the worker already took alone when its job is rejected', async () => {
    const up = await uploadAll(h, owner, 'reviewed-one', fakeVideo(90))
    const raw = join(h.uploadDir, 'raw', `${up.uploadId}.mov`)
    setUploadStatus(h, up.uploadId, 'downloaded')
    setJobColumns(h, up.jobId, { status: 'ready_for_review' })
    const res = await call(h, `/api/admin/jobs/${up.jobId}/reject`, { cookie: owner, body: {} })
    expect(res.status).toBe(200)
    expect(uploadStatus(h, up.uploadId)).toBe('downloaded')
    // the hourly cleanup deletes a confirmed raw file, not the reject
    expect(existsSync(raw)).toBe(true)
  })

  it('serves the preview, captions and poster with fixed types and Range support', async () => {
    const id = (await uploadAll(h, owner, 'job-files', fakeVideo(70))).jobId
    const missing = await call(h, `/api/admin/jobs/${id}/preview`, { cookie: owner })
    expect(missing.status).toBe(404)
    expect(missing.headers.get('content-type')).toMatch(/^application\/json/)
    await missing.arrayBuffer()

    const dir = join(h.uploadDir, 'outputs', id)
    mkdirSync(dir, { recursive: true })
    const preview = randomBytes(5000)
    writeFileSync(join(dir, 'preview.mp4'), preview)
    writeFileSync(join(dir, 'captions.vtt'), 'WEBVTT\n\n00:00.000 --> 00:01.000\nHello\n')
    writeFileSync(join(dir, 'poster.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]))
    writeFileSync(join(dir, 'report.json'), JSON.stringify({ autocut: { decisions: [{ kind: 'trim', reason: 'dead air' }] } }))

    const range = await call(h, `/api/admin/jobs/${id}/preview`, { cookie: owner, headers: { Range: 'bytes=100-199' } })
    expect(range.status).toBe(206)
    expect(range.headers.get('content-type')).toBe('video/mp4')
    expect(range.headers.get('content-range')).toBe('bytes 100-199/5000')
    expect(range.headers.get('cache-control')).toBe('no-store')
    expect(Buffer.from(await range.arrayBuffer()).equals(preview.subarray(100, 200))).toBe(true)

    const captions = await call(h, `/api/admin/jobs/${id}/captions`, { cookie: owner })
    expect(captions.headers.get('content-type')).toBe('text/vtt; charset=utf-8')
    expect(await captions.text()).toContain('Hello')
    const poster = await call(h, `/api/admin/jobs/${id}/poster`, { cookie: owner })
    expect(poster.headers.get('content-type')).toBe('image/jpeg')
    await poster.arrayBuffer()
    // still admin only
    expect((await call(h, `/api/admin/jobs/${id}/preview`)).status).toBe(401)

    const job = await getJob(h, owner, id)
    expect(job.outputs).toEqual(['preview.mp4', 'poster.jpg', 'captions.vtt', 'report.json'])
    expect(job.report).toEqual({ autocut: { decisions: [{ kind: 'trim', reason: 'dead air' }] } })
  })
})

describe('hourly cleanup', () => {
  it('deletes unfinished uploads after 48 hours, confirmed raw files, and outputs 30 days after the job finished', async () => {
    const c = await start({}, { accounts: ['teacher'] })
    const db = openDb(c.dbPath)
    try {
      const cookie = cookieOf(c, 'teacher')
      const stale = await createUpload(c, cookie, 'stale', 100)
      const fresh = await createUpload(c, cookie, 'fresh', 100)
      const rawDir = join(c.uploadDir, 'raw')

      const t0 = Date.now()
      const first = await cleanupUploadFiles({ db, uploadDir: c.uploadDir, now: t0 + INCOMPLETE_UPLOAD_TTL_MS - 60_000 })
      expect(first.expired).toEqual([])

      // the fresh one gets a chunk later on, so only the stale one is 48 hours idle
      db.markChunkReceived(fresh.uploadId, 0, t0 + INCOMPLETE_UPLOAD_TTL_MS)
      const later = t0 + INCOMPLETE_UPLOAD_TTL_MS + 60_000
      const busy = new Set<string>()
      const second = await cleanupUploadFiles({ db, uploadDir: c.uploadDir, now: later, busy })
      expect(second.expired).toEqual([stale.jobId])
      expect(readdirSync(rawDir)).toEqual([`${fresh.uploadId}.mov`])
      expect(db.findUpload(stale.uploadId)?.status).toBe('expired')
      const job = await getJob(c, cookie, stale.jobId)
      expect(job.status).toBe('failed')
      expect(job.log?.at(-1)).toMatch(/left unfinished for 48 hours/)

      // a raw file the worker confirmed (normally deleted at once) is removed
      const video = fakeVideo(70)
      const done = await uploadAll(c, cookie, 'confirmed', video)
      expect(db.setUploadStatus(done.uploadId, 'downloaded', Date.now(), { from: ['complete'] })).toBe(true)
      const third = await cleanupUploadFiles({ db, uploadDir: c.uploadDir, now: Date.now() })
      expect(third.rawDeleted).toEqual([done.jobId])
      expect(readdirSync(rawDir)).not.toContain(`${done.uploadId}.mov`)

      // outputs of a published job stay 30 days
      const outDir = join(c.uploadDir, 'outputs', done.jobId)
      mkdirSync(outDir, { recursive: true })
      writeFileSync(join(outDir, 'preview.mp4'), 'x')
      const publishedAt = Date.now()
      setJobColumns(c, done.jobId, { status: 'published', updated_at: publishedAt })
      const early = await cleanupUploadFiles({ db, uploadDir: c.uploadDir, now: publishedAt + FINISHED_JOB_RETENTION_MS - 1000 })
      expect(early.outputsDeleted).toEqual([])
      expect(existsSync(outDir)).toBe(true)
      const late = await cleanupUploadFiles({ db, uploadDir: c.uploadDir, now: publishedAt + FINISHED_JOB_RETENTION_MS + 1000 })
      expect(late.outputsDeleted).toEqual([done.jobId])
      expect(existsSync(outDir)).toBe(false)
    } finally {
      db.close()
      await stop(c)
    }
  })

  it('leaves alone an upload a request is busy with', async () => {
    const c = await start({}, { accounts: ['teacher'] })
    const db = openDb(c.dbPath)
    try {
      const cookie = cookieOf(c, 'teacher')
      const up = await createUpload(c, cookie, 'busy', 100)
      const result = await cleanupUploadFiles({ db, uploadDir: c.uploadDir, now: Date.now() + 3 * INCOMPLETE_UPLOAD_TTL_MS, busy: new Set([up.uploadId]) })
      expect(result.expired).toEqual([])
      expect(db.findUpload(up.uploadId)?.status).toBe('uploading')
    } finally {
      db.close()
      await stop(c)
    }
  })
})

describe('the dashboard at /admin', () => {
  it('serves dist-admin with admin.html as the index, noindex everywhere', async () => {
    const dist = join(tmpRoot, 'dist-admin-fixture')
    mkdirSync(join(dist, 'assets'), { recursive: true })
    writeFileSync(join(dist, 'admin.html'), '<!doctype html><meta name="robots" content="noindex"><div id="admin"></div>')
    writeFileSync(join(dist, 'assets', 'admin-abc123.js'), 'console.info(1)')
    const d = await start({ adminDistDir: dist })
    try {
      const index = await fetch(`${d.base}/admin/`)
      expect(index.status).toBe(200)
      expect(index.headers.get('content-type')).toMatch(/^text\/html/)
      expect(index.headers.get('x-robots-tag')).toBe('noindex')
      expect(index.headers.get('cache-control')).toBe('no-cache')
      expect(index.headers.get('content-security-policy')).toContain("script-src 'self'")
      expect(await index.text()).toContain('<div id="admin">')

      const bare = await fetch(`${d.base}/admin`, { redirect: 'manual' })
      expect([200, 301]).toContain(bare.status)
      if (bare.status === 301) expect(bare.headers.get('location')).toBe('/admin/')
      await bare.arrayBuffer()

      const asset = await fetch(`${d.base}/admin/assets/admin-abc123.js`)
      expect(asset.status).toBe(200)
      expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
      expect(asset.headers.get('x-robots-tag')).toBe('noindex')
      await asset.arrayBuffer()

      const route = await fetch(`${d.base}/admin/jobs/123`)
      expect(route.status).toBe(200)
      expect(await route.text()).toContain('<div id="admin">')

      const missing = await fetch(`${d.base}/admin/assets/gone.js`)
      expect(missing.status).toBe(404)
      await missing.arrayBuffer()
      const dot = await fetch(`${d.base}/admin/.env`)
      expect(dot.status).toBe(404)
      await dot.arrayBuffer()
    } finally {
      await stop(d)
    }
  })

  it('is a 404 when the dashboard has not been built', async () => {
    const res = await fetch(`${h.base}/admin/`)
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'not_found' })
  })
})
