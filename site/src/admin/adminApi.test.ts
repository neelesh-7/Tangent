import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { adminApi, errorText } from './adminApi'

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

describe('error text', () => {
  it('points the way out of a held slug or a full set of upload slots', () => {
    expect(errorText(new ApiError(409, 'job_exists'))).toMatch(/cancel its upload/)
    expect(errorText(new ApiError(409, 'too_many_uploads'))).toMatch(/cancel one from its job page/)
  })
})
