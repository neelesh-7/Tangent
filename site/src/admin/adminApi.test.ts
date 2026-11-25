import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, DEFAULT_TIMEOUT_MS } from '../lib/api'
import { ME_TIMEOUT_MS, adminApi, errorText } from './adminApi'

/** Stubs fetch with one answer per call, and records what was asked. */
function stubFetch(answers: { status: number; body: unknown }[]) {
  const asked: { url: string; method: string; body: unknown; credentials: unknown; type: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const headers = (init.headers ?? {}) as Record<string, string>
      asked.push({
        url,
        method: init.method ?? 'GET',
        body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
        credentials: init.credentials,
        type: headers['Content-Type'],
      })
      const a = answers.shift()
      if (!a) throw new Error(`unexpected fetch ${url}`)
      return new Response(JSON.stringify(a.body), { status: a.status, headers: { 'Content-Type': 'application/json' } })
    }),
  )
  return asked
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('me', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("gives up after ME_TIMEOUT_MS, before the site's own session check (GET /api/me) would", async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit = {}) =>
          new Promise<Response>((_, reject) => {
            init.signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')))
          }),
      ),
    )
    let settled: unknown = null
    void adminApi.me().catch((e: unknown) => {
      settled = e
    })
    await vi.advanceTimersByTimeAsync(ME_TIMEOUT_MS - 1)
    expect(settled).toBeNull()
    await vi.advanceTimersByTimeAsync(1)
    expect(settled).toBeInstanceOf(ApiError)
    expect(settled).toMatchObject({ status: 0, code: 'timeout' })
    expect(ME_TIMEOUT_MS).toBeLessThan(DEFAULT_TIMEOUT_MS)
  })
})

describe('cancelUpload', () => {
  it('posts JSON to the upload cancel route, same-origin', async () => {
    const asked = stubFetch([{ status: 200, body: { ok: true } }])
    await adminApi.cancelUpload('u-1')
    expect(asked).toEqual([{ url: '/api/admin/uploads/u-1/cancel', method: 'POST', body: {}, credentials: 'same-origin', type: 'application/json' }])
  })

  it('reports a server without the route as cancel_unsupported when the upload is still open', async () => {
    stubFetch([
      { status: 404, body: { error: 'not_found' } },
      { status: 200, body: { received: [0], chunks: 3, chunkSize: 4, size: 10, status: 'uploading' } },
    ])
    const err = await adminApi.cancelUpload('u-1').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ code: 'cancel_unsupported' })
    expect(errorText(err)).toMatch(/48 hours/)
  })

  it('passes not_found through when the upload itself is gone', async () => {
    stubFetch([
      { status: 404, body: { error: 'not_found' } },
      { status: 404, body: { error: 'not_found' } },
    ])
    await expect(adminApi.cancelUpload('u-1')).rejects.toMatchObject({ status: 404, code: 'not_found' })
  })

  it('passes any other refusal through', async () => {
    stubFetch([{ status: 409, body: { error: 'upload_busy' } }])
    await expect(adminApi.cancelUpload('u-1')).rejects.toMatchObject({ status: 409, code: 'upload_busy' })
  })
})

describe('the API host (the dashboard as a page of the site)', () => {
  const HOST = 'https://api.example.test'

  /** Fresh copies of the modules, so config.ts reads the stubbed VITE_API_ORIGIN. */
  async function load(origin: string) {
    vi.stubEnv('VITE_API_ORIGIN', origin)
    vi.resetModules()
    return import('./adminApi')
  }

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  /** A stand-in XMLHttpRequest that records the chunk PUT and answers 200. */
  function stubXhr() {
    const sent: { method: string; url: string; withCredentials: boolean; headers: Record<string, string> }[] = []
    class FakeXhr {
      upload = { onprogress: null as unknown }
      withCredentials = false
      timeout = 0
      status = 0
      responseText = ''
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      ontimeout: (() => void) | null = null
      onabort: (() => void) | null = null
      private method = ''
      private url = ''
      private headers: Record<string, string> = {}
      open(method: string, url: string) {
        this.method = method
        this.url = url
      }
      setRequestHeader(name: string, value: string) {
        this.headers[name] = value
      }
      abort() {}
      send() {
        sent.push({ method: this.method, url: this.url, withCredentials: this.withCredentials, headers: this.headers })
        this.status = 200
        queueMicrotask(() => this.onload?.())
      }
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    return sent
  }

  it('sends every JSON call to the API host with the cookie (credentials include)', async () => {
    const remote = await load(`${HOST}/`)
    const asked = stubFetch([
      { status: 200, body: { username: 'neel', admin: true } },
      { status: 200, body: { jobs: [] } },
      { status: 200, body: { ok: true } },
    ])
    await expect(remote.adminApi.me()).resolves.toEqual({ username: 'neel' })
    await remote.adminApi.jobs()
    await remote.adminApi.approve('j-1', '')
    expect(asked.map((a) => [a.method, a.url, a.credentials])).toEqual([
      ['GET', `${HOST}/api/admin/me`, 'include'],
      ['GET', `${HOST}/api/admin/jobs`, 'include'],
      ['POST', `${HOST}/api/admin/jobs/j-1/approve`, 'include'],
    ])
    expect(asked[2].type).toBe('application/json')
  })

  it('fetches the captions text from the API host with the cookie', async () => {
    const remote = await load(HOST)
    const calls: [string, RequestInit][] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push([url, init])
        return new Response('WEBVTT\n', { status: 200 })
      }),
    )
    await expect(remote.adminApi.captions('j-1')).resolves.toBe('WEBVTT\n')
    expect(calls.map(([url, init]) => [url, init.credentials])).toEqual([[`${HOST}/api/admin/jobs/j-1/captions`, 'include']])
  })

  it('builds absolute media URLs, and plays the preview with its captions as a CORS request with the cookie', async () => {
    const remote = await load(HOST)
    expect(remote.adminUrl('/api/admin/jobs')).toBe(`${HOST}/api/admin/jobs`)
    expect(remote.jobMediaUrl('j 1', 'preview')).toBe(`${HOST}/api/admin/jobs/j%201/preview`)
    expect(remote.jobMediaUrl('j-1', 'captions')).toBe(`${HOST}/api/admin/jobs/j-1/captions`)
    expect(remote.jobMediaUrl('j-1', 'poster')).toBe(`${HOST}/api/admin/jobs/j-1/poster`)
    expect(remote.MEDIA_CROSS_ORIGIN).toBe('use-credentials')
  })

  it('PUTs a chunk to the API host with withCredentials', async () => {
    const remote = await load(HOST)
    const sent = stubXhr()
    await remote.putChunk('u-1', 3, new Blob(['abc']), () => {}, new AbortController().signal)
    expect(sent).toEqual([
      {
        method: 'PUT',
        url: `${HOST}/api/admin/uploads/u-1/chunks/3`,
        withCredentials: true,
        headers: { 'Content-Type': 'application/octet-stream', Accept: 'application/json' },
      },
    ])
  })

  it('stays same-origin without an API host (the API host’s own build, local dev)', async () => {
    const local = await load('')
    const asked = stubFetch([{ status: 200, body: { jobs: [] } }])
    await local.adminApi.jobs()
    expect(asked.map((a) => [a.url, a.credentials])).toEqual([['/api/admin/jobs', 'same-origin']])
    expect(local.jobMediaUrl('j-1', 'preview')).toBe('/api/admin/jobs/j-1/preview')
    expect(local.MEDIA_CROSS_ORIGIN).toBeUndefined()
    const sent = stubXhr()
    await local.putChunk('u-1', 0, new Blob(['abc']), () => {}, new AbortController().signal)
    expect(sent.map((s) => [s.url, s.withCredentials])).toEqual([['/api/admin/uploads/u-1/chunks/0', false]])
  })
})

describe('error text', () => {
  it('points the way out of a held slug or a full set of upload slots', () => {
    expect(errorText(new ApiError(409, 'job_exists'))).toMatch(/cancel its upload/)
    expect(errorText(new ApiError(409, 'too_many_uploads'))).toMatch(/cancel one from its job page/)
  })

  describe('a dashboard older than the live course', () => {
    afterEach(() => {
      vi.unstubAllEnvs()
      vi.resetModules()
    })

    it('says to reload the site page (then publish), or to redeploy the API host for its own build', async () => {
      // the site's build (base /): a tab opened before the last publish
      expect(errorText(new ApiError(409, 'stale_base'))).toMatch(/Reload this page\. If it still shows, publish the site again\. Then start again\./)
      expect(errorText(new ApiError(409, 'stale_base'))).not.toMatch(/API host/)
      // the API host's own build (vite.admin.config.ts, base /admin/)
      vi.stubEnv('BASE_URL', '/admin/')
      vi.resetModules()
      const hostBuild = await import('./adminApi')
      // (fresh modules: errorText checks instanceof against its own copy of ApiError)
      const fresh = await import('../lib/api')
      expect(hostBuild.STALE_BUILD_HINT).toBe('Redeploy the API host first.')
      expect(hostBuild.errorText(new fresh.ApiError(409, 'stale_base'))).toMatch(/Redeploy the API host first\. Then start again\./)
    })
  })
})
