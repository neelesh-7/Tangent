import { describe, expect, it } from 'vitest'
import {
  REPORT_MESSAGE_MAX,
  REPORT_QUEUE_KEY,
  buildReport,
  defaultCategory,
  describeContext,
  flushReportQueue,
  queueReport,
  readReportQueue,
  sendReport,
  type ReportPayload,
  type StorageLike,
} from './reports'

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

type Call = { url: string; init: RequestInit }

function fakeFetch(responses: (Response | Error)[]): { fetchImpl: typeof fetch; calls: Call[] } {
  const calls: Call[] = []
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const next = responses.shift() ?? new Response(null, { status: 201 })
    if (next instanceof Error) throw next
    return next
  }) as unknown as typeof fetch
  return { fetchImpl, calls }
}

const jsonResponse = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

const payload: ReportPayload = { kind: 'site', category: 'other', context: { path: '/' } }

describe('buildReport', () => {
  it('sends only the category, a trimmed message and the whitelisted context', () => {
    const body = buildReport(
      { kind: 'problem', lessonId: 'mcv4u.u1.l2', skillId: 'power-rule', seed: 48213, difficulty: 2 },
      'wrong-answer',
      '  Step 3 is off.  ',
      '/practice/mcv4u.u1.l2?q=4',
    )
    expect(body).toEqual({
      kind: 'problem',
      category: 'wrong-answer',
      message: 'Step 3 is off.',
      context: { lessonId: 'mcv4u.u1.l2', skillId: 'power-rule', seed: 48213, difficulty: 2, path: '/practice/mcv4u.u1.l2?q=4' },
    })
    expect(JSON.stringify(body)).not.toMatch(/email|name|contact/i)
  })

  it('leaves out a blank message and an unusable path, and caps the message length', () => {
    expect(buildReport({ kind: 'site' }, 'typo', '   ', 'https://x.example/')).toEqual({ kind: 'site', category: 'typo', context: {} })
    const long = buildReport({ kind: 'site' }, 'other', '\u{1F600}'.repeat(REPORT_MESSAGE_MAX + 5), '/')
    expect([...(long.message ?? '')]).toHaveLength(REPORT_MESSAGE_MAX)
  })

  it('prefers the path the page passed in', () => {
    expect(buildReport({ kind: 'lesson', lessonId: 'a.b', path: '/lesson/a' }, 'video', '', '/elsewhere').context).toEqual({
      lessonId: 'a.b',
      path: '/lesson/a',
    })
  })
})

describe('dialog helpers', () => {
  it('pre-selects a sensible category for each entry point', () => {
    expect(defaultCategory('problem')).toBe('wrong-answer')
    expect(defaultCategory('lesson')).toBe('video')
    expect(defaultCategory('site')).toBe('other')
  })

  it('describes what is sent in plain words', () => {
    expect(describeContext({ kind: 'site' })).toBe('the address of this page')
    expect(describeContext({ kind: 'lesson', lessonId: 'x' })).toBe('the lesson and the address of this page')
    expect(describeContext({ kind: 'problem', lessonId: 'x', skillId: 's', seed: 1 })).toBe(
      'this question (so we can recreate it), the lesson and the address of this page',
    )
  })
})

describe('sendReport', () => {
  it('POSTs JSON to /api/reports without cookies unless the report is linked to the account', async () => {
    const { fetchImpl, calls } = fakeFetch([jsonResponse(201, { ok: true }), jsonResponse(201, { ok: true })])
    expect(await sendReport(payload, { fetchImpl })).toEqual({ status: 'sent' })
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('/api/reports')
    expect(calls[0].init.method).toBe('POST')
    expect(calls[0].init.credentials).toBe('omit')
    await sendReport(payload, { fetchImpl, linkAccount: true })
    expect(calls[1].init.credentials).toBe('same-origin')
    expect((calls[0].init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
    expect(JSON.parse(String(calls[0].init.body))).toEqual(payload)
  })

  it('maps 429, server errors and network failures', async () => {
    const { fetchImpl } = fakeFetch([
      jsonResponse(429, { error: 'rate_limited' }, { 'Retry-After': '1200' }),
      jsonResponse(400, { error: 'invalid_category' }),
      new Response('<html>bad gateway</html>', { status: 502 }),
      new TypeError('Failed to fetch'),
    ])
    expect(await sendReport(payload, { fetchImpl })).toEqual({ status: 'rate-limited', retryAfterSec: 1200 })
    expect(await sendReport(payload, { fetchImpl })).toEqual({ status: 'error', httpStatus: 400, code: 'invalid_category' })
    expect(await sendReport(payload, { fetchImpl })).toEqual({ status: 'error', httpStatus: 502, code: 'http_502' })
    expect(await sendReport(payload, { fetchImpl })).toEqual({ status: 'offline' })
  })

  it('treats a timeout as offline', async () => {
    const fetchImpl = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))) as unknown as typeof fetch
    expect(await sendReport(payload, { fetchImpl, timeoutMs: 10 })).toEqual({ status: 'offline' })
  })
})

describe('offline queue', () => {
  it('keeps at most 10 recent reports and forgets ones older than two weeks', () => {
    const storage = memoryStorage()
    const t0 = 1_000_000_000_000
    for (let i = 0; i < 12; i++) expect(queueReport({ ...payload, message: `#${i}` }, storage, t0 + i)).toBe(true)
    const queue = readReportQueue(storage, t0 + 20)
    expect(queue.map((q) => q.payload.message)).toEqual(['#2', '#3', '#4', '#5', '#6', '#7', '#8', '#9', '#10', '#11'])
    expect(readReportQueue(storage, t0 + 15 * 24 * 60 * 60 * 1000)).toEqual([])
  })

  it('survives garbage in storage and missing storage', () => {
    const storage = memoryStorage()
    storage.setItem(REPORT_QUEUE_KEY, '{not json')
    expect(readReportQueue(storage)).toEqual([])
    storage.setItem(REPORT_QUEUE_KEY, JSON.stringify([{ nope: 1 }, 5]))
    expect(readReportQueue(storage)).toEqual([])
    expect(queueReport(payload, null)).toBe(false)
    expect(readReportQueue(null)).toEqual([])
  })

  it('sends queued reports in order, drops ones the server rejects, and stops when still offline', async () => {
    const storage = memoryStorage()
    for (const m of ['a', 'b', 'c', 'd']) queueReport({ ...payload, message: m }, storage)
    const { fetchImpl, calls } = fakeFetch([
      jsonResponse(201, { ok: true }),
      jsonResponse(400, { error: 'invalid_kind' }),
      new TypeError('Failed to fetch'),
    ])
    expect(await flushReportQueue({ fetchImpl, storage })).toBe(1)
    expect(calls.map((c) => (JSON.parse(String(c.init.body)) as ReportPayload).message)).toEqual(['a', 'b', 'c'])
    expect(readReportQueue(storage).map((q) => q.payload.message)).toEqual(['c', 'd'])

    const later = fakeFetch([])
    expect(await flushReportQueue({ fetchImpl: later.fetchImpl, storage })).toBe(2)
    expect(storage.data.has(REPORT_QUEUE_KEY)).toBe(false)
  })

  it('sends a queued report with the cookie only while the account it was linked to is still signed in', async () => {
    const storage = memoryStorage()
    queueReport({ ...payload, message: 'linked' }, storage, Date.now(), 'priya_k')
    queueReport({ ...payload, message: 'anonymous' }, storage)
    queueReport({ ...payload, message: 'linked-2' }, storage, Date.now(), 'priya_k')
    const { fetchImpl, calls } = fakeFetch([jsonResponse(201, {}), jsonResponse(201, {}), jsonResponse(201, {})])
    let who: string | null = 'priya_k'
    await flushReportQueue({ fetchImpl, storage, currentAccount: () => who })
    expect(calls.map((c) => c.init.credentials)).toEqual(['same-origin', 'omit', 'same-origin'])

    // signed out (or someone else signed in) since: the report goes without the cookie
    queueReport({ ...payload, message: 'later' }, storage, Date.now(), 'priya_k')
    who = 'someone_else'
    const second = fakeFetch([jsonResponse(201, {})])
    await flushReportQueue({ fetchImpl: second.fetchImpl, storage, currentAccount: () => who })
    expect(second.calls[0].init.credentials).toBe('omit')
  })

  it('keeps reports when the server is rate limiting or failing', async () => {
    const storage = memoryStorage()
    queueReport(payload, storage)
    const { fetchImpl } = fakeFetch([jsonResponse(429, { error: 'rate_limited' }), jsonResponse(500, { error: 'server_error' })])
    expect(await flushReportQueue({ fetchImpl, storage })).toBe(0)
    expect(await flushReportQueue({ fetchImpl, storage })).toBe(0)
    expect(readReportQueue(storage)).toHaveLength(1)
  })
})
