import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_BODY_BYTES, MAX_EVENTS, STATS_PATH, parseBatch, type StatsTuple } from './contract'
import { statsAllowed } from './consent'
import { createSafeStorage } from '../progress/storage'
import { BACKOFF_MS, FLUSH_DELAY_MS, batches, createQueue, fetchTransport } from './queue'

const LESSON = 'mcv4u.u1.power-rule'

function sink() {
  const bodies: string[] = []
  let status = 204
  const send = vi.fn(async (_url: string, body: string) => {
    bodies.push(body)
    return status
  })
  return {
    send,
    bodies,
    setStatus(s: number) {
      status = s
    },
    events: () => bodies.flatMap((b) => (JSON.parse(b) as { e: StatsTuple[] }).e),
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the transport', () => {
  it('posts text/plain with no cookie and no Referer, as keepalive, and reports the status', async () => {
    const fetchSpy = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchSpy)
    const status = await fetchTransport(`https://api.example${STATS_PATH}`, '{"v":1,"e":[]}')
    expect(status).toBe(204)
    expect(fetchSpy).toHaveBeenCalledWith('https://api.example/api/stats', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: '{"v":1,"e":[]}',
    })
  })

  it('turns a network failure into status 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))))
    expect(await fetchTransport('/api/stats', '{}')).toBe(0)
  })
})

describe('the queue', () => {
  it('merges equal counts and sends 60 s after the first one', async () => {
    const s = sink()
    const q = createQueue({ url: '/api/stats', allowed: () => true, send: s.send })
    q.add([['page', 'lesson', 0, 1], ['lesson.view', LESSON, 0, 1]])
    q.add([['page', 'lesson', 0, 1], ['video.sec', LESSON, 0, 30]])
    q.add([['video.sec', LESSON, 0, 15]])
    expect(q.size()).toBe(3)
    vi.advanceTimersByTime(FLUSH_DELAY_MS - 1)
    expect(s.send).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(s.send).toHaveBeenCalledTimes(1)
    expect(s.send.mock.calls[0][0]).toBe('/api/stats')
    expect(s.events()).toEqual([
      ['page', 'lesson', 0, 2],
      ['lesson.view', LESSON, 0, 1],
      ['video.sec', LESSON, 0, 45],
    ])
    // every body is a batch the server accepts in full
    for (const body of s.bodies) expect(parseBatch(JSON.parse(body))).toMatchObject({ dropped: 0 })
    expect(q.size()).toBe(0)
  })

  it('never merges past a metric’s nMax', () => {
    const s = sink()
    const q = createQueue({ url: '/api/stats', allowed: () => true, send: s.send })
    q.add([['page', 'home', 0, 30]])
    q.add([['page', 'home', 0, 30]])
    q.add([['video.sec', LESSON, 0, 1700], ['video.sec', LESSON, 0, 200]])
    q.flush()
    expect(s.events()).toEqual([
      ['page', 'home', 0, 50],
      ['page', 'home', 0, 10],
      ['video.sec', LESSON, 0, 1800],
      ['video.sec', LESSON, 0, 100],
    ])
    expect(parseBatch(JSON.parse(s.bodies[0]))).toMatchObject({ dropped: 0 })
  })

  it('sends at once when 30 counts are queued', () => {
    const s = sink()
    const q = createQueue({ url: '/api/stats', allowed: () => true, send: s.send })
    const many: StatsTuple[] = Array.from({ length: 30 }, (_, i) => ['answer', `mcv4u.power-rule.s${i}`, 111, 1])
    q.add(many.slice(0, 29))
    expect(s.send).not.toHaveBeenCalled()
    q.add(many.slice(29))
    expect(s.send).toHaveBeenCalledTimes(1)
    expect(s.events()).toHaveLength(30)
  })

  it('splits big sends into bodies of at most 60 counts and 8 KB', () => {
    const long = (i: number): StatsTuple => ['mistake', `mcv4u.some-lesson-name.some-skill-name-${i}:a-rather-long-misconception-name-${i}`, 0, 1]
    const bodies = batches(Array.from({ length: 150 }, (_, i) => long(i)))
    expect(bodies.length).toBeGreaterThan(2)
    for (const b of bodies) {
      expect(new TextEncoder().encode(b).length).toBeLessThanOrEqual(MAX_BODY_BYTES)
      expect((JSON.parse(b) as { e: unknown[] }).e.length).toBeLessThanOrEqual(MAX_EVENTS)
    }
    expect(bodies.flatMap((b) => (JSON.parse(b) as { e: unknown[] }).e)).toHaveLength(150)
    expect(batches(Array.from({ length: 61 }, (): StatsTuple => ['page', 'home', 0, 1]))).toHaveLength(2)
    expect(batches([])).toEqual([])
  })

  it('sends nothing while counting is not allowed, and drops what was queued', () => {
    const s = sink()
    let allowed = false
    const q = createQueue({ url: '/api/stats', allowed: () => allowed, send: s.send })
    q.add([['page', 'home', 0, 1]])
    expect(q.size()).toBe(0)
    allowed = true
    q.add([['page', 'home', 0, 1]])
    allowed = false // turned off before the send
    vi.advanceTimersByTime(FLUSH_DELAY_MS)
    q.flush()
    expect(s.send).not.toHaveBeenCalled()
  })

  it('sends nothing under GPC or DNT, or with the Settings switch off', () => {
    const storage = createSafeStorage(null)
    const base = { enabled: true, pathname: '/units', storage, windowDnt: undefined }
    expect(statsAllowed({ ...base, navigator: {} })).toBe(true)
    expect(statsAllowed({ ...base, navigator: { globalPrivacyControl: true } })).toBe(false)
    expect(statsAllowed({ ...base, navigator: { doNotTrack: '1' } })).toBe(false)
    expect(statsAllowed({ ...base, navigator: {}, windowDnt: '1' })).toBe(false)
    expect(statsAllowed({ ...base, navigator: { webdriver: true } })).toBe(false)
    storage.set('tangent.stats.debug', '1')
    expect(statsAllowed({ ...base, navigator: { webdriver: true } })).toBe(true)
    expect(statsAllowed({ ...base, navigator: {}, pathname: '/admin/' })).toBe(false)
    // the router shows the dashboard at any letter case and at an encoded address too
    for (const pathname of ['/admin', '/ADMIN', '/Admin/', '/%61dmin', '/%41DMIN/x']) expect(statsAllowed({ ...base, navigator: {}, pathname }), pathname).toBe(false)
    expect(statsAllowed({ ...base, navigator: {}, pathname: '/administrator' })).toBe(true)
    expect(statsAllowed({ ...base, navigator: {}, pathname: '/%E0%A4%A' })).toBe(true)
    expect(statsAllowed({ ...base, navigator: {}, enabled: false })).toBe(false)
    storage.set('tangent.stats.off', '1')
    expect(statsAllowed({ ...base, navigator: {} })).toBe(false)

    const s = sink()
    const q = createQueue({ url: '/api/stats', allowed: () => statsAllowed({ ...base, navigator: { globalPrivacyControl: true } }), send: s.send })
    q.add([['page', 'home', 0, 1]])
    q.flush()
    expect(s.send).not.toHaveBeenCalled()
  })

  it('does not retry, and pauses for 10 minutes after a 429', async () => {
    const s = sink()
    const q = createQueue({ url: '/api/stats', allowed: () => true, send: s.send })
    s.setStatus(429)
    expect(q.paused()).toBe(false)
    q.add([['page', 'home', 0, 1]])
    q.flush()
    await vi.advanceTimersByTimeAsync(0)
    expect(s.send).toHaveBeenCalledTimes(1)
    expect(q.paused()).toBe(true)
    s.setStatus(204)
    q.add([['page', 'units', 0, 1]])
    expect(q.size()).toBe(0)
    q.flush()
    expect(s.send).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(BACKOFF_MS)
    expect(q.paused()).toBe(false)
    q.add([['page', 'unit', 0, 1]])
    q.flush()
    expect(s.send).toHaveBeenCalledTimes(2)
    expect(s.events().map(([, k]) => k)).toEqual(['home', 'unit'])
  })

  it('keeps counts queued before a 429 arrived and sends them when the pause ends', async () => {
    const s = sink()
    const q = createQueue({ url: '/api/stats', allowed: () => true, send: s.send })
    s.setStatus(429)
    q.add([['page', 'home', 0, 1]])
    q.flush()
    // queued while the request was out, before its 429 came back
    q.add([['page', 'units', 0, 1]])
    await vi.advanceTimersByTimeAsync(0)
    expect(q.paused()).toBe(true)
    s.setStatus(204)
    q.flush() // e.g. the tab was hidden: held, not dropped
    expect(s.send).toHaveBeenCalledTimes(1)
    expect(q.size()).toBe(1)
    await vi.advanceTimersByTimeAsync(BACKOFF_MS)
    expect(s.send).toHaveBeenCalledTimes(2)
    expect(s.events().map(([, k]) => k)).toEqual(['home', 'units'])
    expect(q.size()).toBe(0)
  })

  it('drops a failed send instead of retrying it', async () => {
    const s = sink()
    s.setStatus(0)
    const q = createQueue({ url: '/api/stats', allowed: () => true, send: s.send })
    q.add([['page', 'home', 0, 1]])
    q.flush()
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS * 3)
    expect(s.send).toHaveBeenCalledTimes(1)
    expect(q.size()).toBe(0)
  })
})
