import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, parseAccount } from './api'

type FetchArgs = [input: string, init: RequestInit]

function stubFetch(respond: (path: string, init: RequestInit) => Response | Promise<Response>) {
  const fn = vi.fn((input: string, init: RequestInit) => Promise.resolve(respond(input, init)))
  vi.stubGlobal('fetch', fn)
  return fn
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const headersOf = (init: RequestInit) => (init.headers ?? {}) as Record<string, string>

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('requests', () => {
  it('POST sends JSON with the JSON content type and same-origin credentials', async () => {
    const fetch = stubFetch(() => json(201, { account: { username: 'sam', createdAt: 5 } }))
    await expect(api.signup('sam', 'secret1')).resolves.toEqual({ username: 'sam', createdAt: 5 })
    const [path, init] = fetch.mock.calls[0] as FetchArgs
    expect(path).toBe('/api/auth/signup')
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('same-origin')
    expect(headersOf(init)['Content-Type']).toBe('application/json')
    expect(JSON.parse(String(init.body))).toEqual({ username: 'sam', password: 'secret1' })
  })

  it('POST without a body still sends {} as JSON', async () => {
    const fetch = stubFetch(() => json(200, { ok: true }))
    await api.logout()
    const [, init] = fetch.mock.calls[0] as FetchArgs
    expect(headersOf(init)['Content-Type']).toBe('application/json')
    expect(init.body).toBe('{}')
  })

  it('PUT sends the state and base version as JSON', async () => {
    const fetch = stubFetch(() => json(200, { version: 4 }))
    await expect(api.putProgress({ a: 1 }, 3)).resolves.toEqual({ status: 'ok', version: 4 })
    const [, init] = fetch.mock.calls[0] as FetchArgs
    expect(init.method).toBe('PUT')
    expect(headersOf(init)['Content-Type']).toBe('application/json')
    expect(JSON.parse(String(init.body))).toEqual({ state: { a: 1 }, baseVersion: 3 })
  })

  it('GET sends no body and no content type', async () => {
    const fetch = stubFetch(() => json(200, { state: null, version: 0 }))
    await expect(api.getProgress()).resolves.toEqual({ state: null, version: 0 })
    const [, init] = fetch.mock.calls[0] as FetchArgs
    expect(init.body).toBeUndefined()
    expect(headersOf(init)['Content-Type']).toBeUndefined()
  })
})

describe('changePassword', () => {
  it('POSTs current + next and resolves on 200', async () => {
    const fetch = stubFetch(() => json(200, { ok: true }))
    await api.changePassword('old-secret', 'new-secret')
    const [path, init] = fetch.mock.calls[0] as FetchArgs
    expect(path).toBe('/api/auth/password')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ current: 'old-secret', next: 'new-secret' })
  })

  it('surfaces server codes, and http_404 when the route does not exist', async () => {
    stubFetch(() => json(403, { error: 'bad_credentials' }))
    await expect(api.changePassword('a', 'bbbbbb')).rejects.toMatchObject({ status: 403, code: 'bad_credentials' })
    stubFetch(() => new Response('Not found', { status: 404 }))
    await expect(api.changePassword('a', 'bbbbbb')).rejects.toMatchObject({ status: 404, code: 'http_404' })
  })
})

describe('responses', () => {
  it('maps server error codes onto ApiError', async () => {
    stubFetch(() => json(409, { error: 'username_taken' }))
    const err = await api.signup('sam', 'secret1').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 409, code: 'username_taken', isNetwork: false })
  })

  it('uses http_<status> when the error body is not JSON', async () => {
    stubFetch(() => new Response('<h1>oops</h1>', { status: 502 }))
    await expect(api.login('sam', 'x')).rejects.toMatchObject({ status: 502, code: 'http_502' })
  })

  it('reports network failures with status 0', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(api.me()).rejects.toMatchObject({ status: 0, code: 'network', isNetwork: true })
  })

  it('times out slow requests', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
          }),
      ),
    )
    const pending = api.getProgress().catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(20_000)
    await expect(pending).resolves.toMatchObject({ status: 0, code: 'timeout' })
  })

  it('me() is null when signed out', async () => {
    stubFetch(() => json(401, { error: 'unauthorized' }))
    await expect(api.me()).resolves.toBeNull()
  })

  it('putProgress returns the server copy on conflict', async () => {
    stubFetch(() => json(409, { error: 'conflict', state: { remote: true }, version: 9 }))
    await expect(api.putProgress({}, 3)).resolves.toEqual({ status: 'conflict', state: { remote: true }, version: 9 })
  })

  it('rejects malformed success bodies', async () => {
    stubFetch(() => json(200, { account: { nope: true } }))
    await expect(api.login('sam', 'secret1')).rejects.toMatchObject({ code: 'bad_response' })
  })

  it('health() never throws', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    await expect(api.health()).resolves.toBe(false)
  })
})

describe('parseAccount', () => {
  it('accepts ms or ISO createdAt', () => {
    expect(parseAccount({ username: 'a', createdAt: 10 })).toEqual({ username: 'a', createdAt: 10 })
    expect(parseAccount({ username: 'a', createdAt: '2026-01-01T00:00:00.000Z' })?.createdAt).toBe(Date.UTC(2026, 0, 1))
    expect(parseAccount({ username: '' })).toBeNull()
    expect(parseAccount(null)).toBeNull()
  })
})
