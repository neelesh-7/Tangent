import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import express from 'express'
import { readFileSync, readdirSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { isCorsExcludedPath } from './cors.ts'
import { clientErrorCode, createCsrfGuard, csrfGuard, errorHandler, jsonBody } from './http.ts'

const SITE = 'https://stayonthetangent.ca'

/** A bare app: the guard under test, then a handler that answers 200 to anything that got past it. */
async function serve(guard: express.RequestHandler): Promise<{ base: string; server: Server }> {
  const app = express()
  app.use(guard)
  app.use((_req, res) => {
    res.json({ ok: true })
  })
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server }
}

function send(base: string, path: string, method: string, headers: Record<string, string>, body?: string | Uint8Array) {
  return fetch(base + path, { method, headers, body })
}

describe('createCsrfGuard', () => {
  let binary: { base: string; server: Server }
  let plain: { base: string; server: Server }

  beforeAll(async () => {
    binary = await serve(
      createCsrfGuard({
        allowedOrigins: [SITE],
        allowBinary: (req) => req.method === 'PUT' && /^\/uploads\/[^/]+\/chunks\/\d+$/.test(req.path),
      }),
    )
    plain = await serve(csrfGuard)
  })

  afterAll(async () => {
    for (const s of [binary, plain]) {
      s.server.closeAllConnections()
      await new Promise<void>((resolve) => s.server.close(() => resolve()))
    }
  })

  it('accepts application/octet-stream only on the routes allowBinary names', async () => {
    const bytes = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70])
    const octet = { 'Content-Type': 'application/octet-stream' }
    expect((await send(binary.base, '/uploads/abc/chunks/0', 'PUT', octet, bytes)).status).toBe(200)
    for (const [path, method] of [
      ['/uploads/abc/chunks/0', 'POST'],
      ['/uploads/abc/complete', 'PUT'],
      ['/progress', 'PUT'],
    ]) {
      const res = await send(binary.base, path, method, octet, bytes)
      expect(res.status, `${method} ${path}`).toBe(415)
      expect(await res.json()).toEqual({ error: 'unsupported_media_type' })
    }
    // JSON is fine everywhere, and the binary route still applies the cross-site checks
    expect((await send(binary.base, '/progress', 'PUT', { 'Content-Type': 'application/json' }, '{}')).status).toBe(200)
    expect((await send(binary.base, '/uploads/abc/chunks/0', 'PUT', { ...octet, 'Sec-Fetch-Site': 'cross-site' }, bytes)).status).toBe(403)
    expect((await send(binary.base, '/uploads/abc/chunks/0', 'PUT', { ...octet, Origin: 'https://evil.example' }, bytes)).status).toBe(403)
  })

  it('defaults to JSON-only writes with no extra origins', async () => {
    const octet = await send(plain.base, '/uploads/abc/chunks/0', 'PUT', { 'Content-Type': 'application/octet-stream' }, new Uint8Array([1]))
    expect(octet.status).toBe(415)
    expect((await send(plain.base, '/x', 'POST', { 'Content-Type': 'text/plain' }, '{}')).status).toBe(415)
    expect((await send(plain.base, '/x', 'POST', { 'Content-Type': 'application/json' }, '{}')).status).toBe(200)
    const foreign = await send(plain.base, '/x', 'POST', { 'Content-Type': 'application/json', Origin: SITE }, '{}')
    expect(foreign.status).toBe(403)
    expect(await foreign.json()).toEqual({ error: 'cross_site_request' })
  })

  it('checks the Origin against this server and the allowed list', async () => {
    const jsonType = { 'Content-Type': 'application/json' }
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: SITE }, '{}')).status).toBe(200)
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: binary.base }, '{}')).status).toBe(200)
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: `${SITE}/` }, '{}')).status).toBe(403)
    expect((await send(binary.base, '/x', 'POST', { ...jsonType, Origin: 'null' }, '{}')).status).toBe(403)
    // safe methods are never blocked (the CORS preflight is an OPTIONS)
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      const res = await send(binary.base, '/x', method, { Origin: 'https://evil.example' })
      expect(res.status, method).toBe(200)
      await res.arrayBuffer()
    }
  })
})

/** An error shaped like the ones http-errors makes (body-parser, send). */
function httpError(status: number, extra: Record<string, unknown> = {}): Error {
  return Object.assign(new Error(`internal detail ${status}`), { status, statusCode: status, expose: status < 500 }, extra)
}

describe('clientErrorCode', () => {
  it('names the status, and keeps bad_request only for a 4xx no code fits', () => {
    const cases: [number, string | undefined, boolean, string][] = [
      [400, 'entity.parse.failed', true, 'invalid_json'],
      [400, undefined, true, 'invalid_body'],
      [400, 'request.aborted', false, 'invalid_body'],
      [400, 'request.size.invalid', false, 'invalid_body'],
      [400, undefined, false, 'bad_request'],
      [403, undefined, false, 'forbidden'],
      [404, undefined, false, 'not_found'],
      [412, undefined, false, 'precondition_failed'],
      [413, 'entity.too.large', true, 'payload_too_large'],
      [415, 'charset.unsupported', true, 'unsupported_media_type'],
      [415, 'encoding.unsupported', true, 'unsupported_media_type'],
      [416, undefined, false, 'range_not_satisfiable'],
      [405, undefined, false, 'bad_request'],
      [422, undefined, false, 'bad_request'],
    ]
    for (const [status, type, fromBody, code] of cases) expect(clientErrorCode(status, type, fromBody), `${status} ${type} ${fromBody}`).toBe(code)
  })
})

describe('errorHandler', () => {
  let srv: { base: string; server: Server }
  const logged: unknown[] = []
  const thrown: Record<string, () => Error> = {
    // send (express.static): a path that climbs out of the folder, or If-Match / If-Unmodified-Since that fails
    'static-403': () => httpError(403),
    'static-412': () => httpError(412),
    'static-416': () => httpError(416, { headers: { 'Content-Range': 'bytes */1000' } }),
    'static-404': () => httpError(404),
    // Express itself: a route parameter that doesn't decode
    'param-400': () => Object.assign(new URIError('Failed to decode param'), { status: 400 }),
    aborted: () => httpError(400, { type: 'request.aborted' }),
    crash: () => new Error('database is locked'),
  }

  beforeAll(async () => {
    const app = express()
    app.post('/json', jsonBody('1kb'), (req, res) => {
      res.json({ got: req.body as unknown })
    })
    app.get('/throw/:name', (req, _res, next) => {
      next(thrown[req.params.name]?.())
    })
    app.use(errorHandler((err) => logged.push(err)))
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
    srv = { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server }
  })

  afterAll(async () => {
    srv.server.closeAllConnections()
    await new Promise<void>((resolve) => srv.server.close(() => resolve()))
  })

  async function expectError(res: Response, status: number, code: string) {
    expect(res.status).toBe(status)
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(res.headers.get('cache-control')).toBe('no-store')
    const text = await res.text()
    expect(JSON.parse(text)).toEqual({ error: code })
    expect(text).not.toContain('internal detail')
  }

  it('gives static and router errors the code of their status', async () => {
    await expectError(await fetch(`${srv.base}/throw/static-403`), 403, 'forbidden')
    await expectError(await fetch(`${srv.base}/throw/static-412`), 412, 'precondition_failed')
    await expectError(await fetch(`${srv.base}/throw/static-404`), 404, 'not_found')
    const range = await fetch(`${srv.base}/throw/static-416`)
    expect(range.headers.get('content-range')).toBe('bytes */1000')
    await expectError(range, 416, 'range_not_satisfiable')
    await expectError(await fetch(`${srv.base}/throw/param-400`), 400, 'bad_request')
    await expectError(await fetch(`${srv.base}/throw/aborted`), 400, 'invalid_body')
    expect(logged).toEqual([])
    await expectError(await fetch(`${srv.base}/throw/crash`), 500, 'server_error')
    expect(logged).toHaveLength(1)
  })

  const post = (headers: Record<string, string>, body: string | Uint8Array) =>
    fetch(`${srv.base}/json`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body })

  it('answers a JSON body in another charset or an unknown encoding with 415 unsupported_media_type', async () => {
    await expectError(await post({ 'Content-Type': 'application/json; charset=latin1' }, '{"a":1}'), 415, 'unsupported_media_type')
    await expectError(await post({ 'Content-Encoding': 'x-made-up' }, '{"a":1}'), 415, 'unsupported_media_type')
  })

  it('answers a body that does not decompress with 400 invalid_body', async () => {
    await expectError(await post({ 'Content-Encoding': 'br' }, '{"a":1}'), 400, 'invalid_body')
    await expectError(await post({ 'Content-Encoding': 'gzip' }, '{"a":1}'), 400, 'invalid_body')
    expect(logged).toHaveLength(1) // only the crash above: a client's bad body is not a server error
  })

  it('still reads compressed JSON, and keeps invalid_json and payload_too_large', async () => {
    for (const [encoding, bytes] of [
      ['gzip', gzipSync('{"a":1}')],
      ['br', brotliCompressSync('{"a":1}')],
    ] as const) {
      const res = await post({ 'Content-Encoding': encoding }, new Uint8Array(bytes))
      expect(res.status, encoding).toBe(200)
      expect(await res.json()).toEqual({ got: { a: 1 } })
    }
    await expectError(await post({}, '{nope'), 400, 'invalid_json')
    await expectError(await post({}, JSON.stringify({ a: 'x'.repeat(2000) })), 413, 'payload_too_large')
  })
})

describe('JSON bodies on the server', () => {
  it('every route reads its JSON with jsonBody, so body errors get their own codes', () => {
    const dir = new URL('.', import.meta.url)
    const files = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'http.ts')
    expect(files).toContain('auth.ts')
    for (const f of files) expect(readFileSync(new URL(f, dir), 'utf8'), f).not.toMatch(/express\.json\(/)
  })
})

describe('isCorsExcludedPath', () => {
  it('covers /worker (any case, any depth) and nothing else; the dashboard on the site needs /admin', () => {
    for (const p of ['/worker', '/worker/', '/worker/claim', '/WORKER/jobs/1/status', '//worker/claim']) expect(isCorsExcludedPath(p), p).toBe(true)
    for (const p of ['/', '/auth/login', '/progress', '/reports', '/admin', '/admin/me', '/ADMIN/jobs/1', '/workers', '/me/worker']) {
      expect(isCorsExcludedPath(p), p).toBe(false)
    }
  })
})
