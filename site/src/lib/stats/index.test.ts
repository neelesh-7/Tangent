/**
 * The runtime wiring (index.ts) in a stubbed browser: the first page is sent at once with a beat,
 * route changes and this tab's progress changes are queued and sent when the tab is hidden, and
 * nothing at all goes out under GPC or with the Settings switch off.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorage } from '../progress/testStorage'
import { courses, unitKey } from '../../content'
import { parseBatch, type StatsTuple } from './contract'

type Stats = typeof import('./index')
type Store = typeof import('../progress/store')
type Consent = typeof import('./consent')

const course = courses[0]
const unit = course.units[0]
const lesson = unit.lessons[0]
const lessonPath = `/course/${course.slug}/${unit.slug}/${lesson.slug}`

interface Sent {
  url: string
  init: RequestInit
  events: StatsTuple[]
}

let sent: Sent[]
/** what the stubbed server answers */
let status: number
let doc: EventTarget & { visibilityState: string; referrer: string }
let win: EventTarget
let nav: Record<string, unknown>
let local: MemoryStorage

function router(pathname: string, search = '') {
  const listeners: ((s: { location: { pathname: string; search: string } }) => void)[] = []
  const r = {
    state: { location: { pathname, search } },
    subscribe(fn: (s: { location: { pathname: string; search: string } }) => void) {
      listeners.push(fn)
      return () => {}
    },
    go(path: string, query = '') {
      r.state = { location: { pathname: path, search: query } }
      for (const l of listeners) l(r.state)
    },
  }
  return r
}

async function boot(): Promise<{ stats: Stats; store: Store; consent: Consent }> {
  vi.resetModules()
  const stats = await import('./index')
  const store = await import('../progress/store')
  const consent = await import('./consent')
  return { stats, store, consent }
}

const hide = () => {
  doc.visibilityState = 'hidden'
  doc.dispatchEvent(new Event('visibilitychange'))
}

const allEvents = () => sent.flatMap((s) => s.events)
const names = (events: StatsTuple[]) => events.map(([m, k, b]) => `${m}|${k}|${b}`)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-17T15:00:00Z'))
  sent = []
  status = 204
  local = new MemoryStorage()
  win = new EventTarget()
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible', referrer: '' })
  nav = {}
  vi.stubGlobal('localStorage', local)
  vi.stubGlobal('sessionStorage', new MemoryStorage())
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
  vi.stubGlobal('navigator', nav)
  vi.stubGlobal('location', { pathname: '/', hostname: 'site.example' })
  vi.stubGlobal('screen', { width: 1440, height: 900 })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as unknown
      const parsed = parseBatch(body)
      expect(parsed?.dropped).toBe(0)
      sent.push({ url, init, events: parsed?.ok ?? [] })
      return new Response(null, { status })
    }),
  )
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startStats', () => {
  it('sends the first page at once, as text/plain with no cookie, with a beat', async () => {
    const { stats } = await boot()
    stats.startStats(router('/'))
    expect(sent).toHaveLength(1)
    expect(sent[0].url).toBe('/api/stats')
    expect(sent[0].init).toMatchObject({
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    })
    expect(names(sent[0].events)).toEqual([
      'visit.day||0',
      'visit.week||0',
      'visit.month||0',
      'visit.device|desktop|0',
      'journey||1',
      'visit.from|direct|0',
      'page|home|0',
      'page.hour||10',
      'beat|home|0',
    ])
  })

  it('queues route changes, counts a lesson once, and sends when the tab is hidden', async () => {
    const { stats } = await boot()
    const r = router('/')
    stats.startStats(r)
    sent = []
    r.go(lessonPath)
    r.go('/units')
    r.go(lessonPath)
    expect(sent).toEqual([])
    hide()
    expect(sent).toHaveLength(1)
    expect(names(allEvents())).toEqual([
      'page|lesson|0',
      'page.hour||10',
      `lesson.view|${lesson.id}|0`,
      `lesson.open|${lesson.id}|0`,
      `lesson.day|${lesson.id}|0`,
      'journey||2',
      `unit.reach|${unit.id}|0`,
      'page|units|0',
    ])
    // merged: two lesson views and two lesson page counts, sent as n = 2
    expect(allEvents().find(([m]) => m === 'lesson.view')?.[3]).toBe(2)
    expect(allEvents().find(([m, k]) => m === 'page' && k === 'lesson')?.[3]).toBe(2)
  })

  it('sends the queue 60 s after the first count, and a beat every 2 minutes while visible', async () => {
    const { stats } = await boot()
    const r = router('/')
    stats.startStats(r)
    sent = []
    r.go('/units')
    vi.advanceTimersByTime(60_000)
    expect(names(allEvents())).toEqual(['page|units|0', 'page.hour||10'])
    sent = []
    vi.advanceTimersByTime(60_000)
    expect(names(allEvents())).toEqual(['beat|units|0'])
    // no beats while hidden
    hide()
    sent = []
    vi.advanceTimersByTime(10 * 60_000)
    expect(sent).toEqual([])
    // back to visible after more than 2 minutes: a beat at once
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(names(allEvents())).toEqual(['beat|units|0'])
  })

  it('counts this tab’s progress changes and never sends the device id', async () => {
    const { stats, store } = await boot()
    stats.startStats(router('/'))
    sent = []
    const session = store.startSession('practice', lesson.id)
    store.recordAttempt({
      sessionId: session.id,
      mode: 'practice',
      lessonId: lesson.id,
      skillId: lesson.skills[0],
      seed: 1,
      difficulty: 2,
      correct: true,
      timeSec: 21,
      parts: [{ partId: 'a', promptSnapshot: 'p', correct: true, response: null, responseLatex: '', correctLatex: '1' }],
      stemSnapshot: 'stem',
    })
    store.recordVideoProgress(lesson.id, { positionSec: 30, durationSec: 100, playedDeltaSec: 5 })
    hide()
    const out = names(allEvents())
    expect(out).toEqual(
      expect.arrayContaining([
        `practice.start|${lesson.id}|0`,
        `practice.reach|${lesson.id}|0`,
        `practice.reach|${lesson.id}|1`,
        `answer|${lesson.skills[0]}|121`,
        `video.reach|${lesson.id}|0`,
        `video.reach|${lesson.id}|30`,
        `video.sec|${lesson.id}|0`,
        'journey||5',
        'journey||3',
      ]),
    )
    const body = sent.map((s) => String(s.init.body)).join('\n')
    expect(body).not.toContain(store.getProgress().deviceId)
    expect(body).not.toContain(session.id)
  })

  it('reports a running timed test, a jump, a video error and the account form', async () => {
    const { stats } = await boot()
    stats.startStats(router('/'))
    sent = []
    stats.statsTimedProgress(`unit-test:${unit.id}`, 0, 10)
    stats.statsTimedProgress(`unit-test:${unit.id}`, 6, 10)
    stats.statsTimedProgress(`exam:${course.id}`, 10, 10)
    stats.statsTimedProgress(`unit-test:${unitKey(unit.id)}-not-an-id`, 5, 10)
    stats.statsVideoJump(lesson.id)
    stats.statsVideoError(lesson.id)
    stats.statsVideoError('mcv4u.u9.not-published')
    stats.statsAccountForm(0)
    hide()
    expect(names(allEvents())).toEqual([
      `test.reach|${unit.id}|0`,
      `test.reach|${unit.id}|25`,
      `test.reach|${unit.id}|50`,
      `exam.reach|${course.id}|0`,
      `exam.reach|${course.id}|25`,
      `exam.reach|${course.id}|50`,
      `exam.reach|${course.id}|75`,
      `exam.reach|${course.id}|100`,
      `video.jump|${lesson.id}|0`,
      `video.error|${lesson.id}|0`,
      'account.form||0',
    ])
  })

  it('sends nothing at all under Global Privacy Control', async () => {
    nav.globalPrivacyControl = true
    const { stats, store } = await boot()
    const r = router('/')
    stats.startStats(r)
    r.go(lessonPath)
    store.startSession('practice', lesson.id)
    stats.statsVideoJump(lesson.id)
    hide()
    vi.advanceTimersByTime(10 * 60_000)
    expect(sent).toEqual([])
    expect(local.getItem('tangent.stats.v1')).toBeNull()
  })

  it('sends nothing once the Settings switch is off, and drops what was queued', async () => {
    const { stats, consent } = await boot()
    const r = router('/')
    stats.startStats(r)
    sent = []
    r.go('/units')
    consent.setStatsSwitch(false)
    r.go(lessonPath)
    hide()
    vi.advanceTimersByTime(10 * 60_000)
    expect(sent).toEqual([])
    consent.setStatsSwitch(true)
    expect(consent.statsSwitchOn()).toBe(true)
  })

  it('marks nothing while paused after a 429, so a lesson opened then is counted once the pause ends', async () => {
    const { stats, store } = await boot()
    const r = router('/')
    status = 429
    stats.startStats(r) // the first page goes out at once and is refused
    await vi.advanceTimersByTimeAsync(0)
    status = 204
    sent = []
    const marksNow = () => JSON.parse(local.getItem('tangent.stats.v1') ?? '{}') as { reach?: Record<string, number> }

    // during the pause: nothing is sent, and nothing is marked as counted
    r.go(lessonPath)
    store.startSession('practice', lesson.id)
    hide()
    expect(sent).toEqual([])
    expect(marksNow().reach?.[`lesson.open|${lesson.id}`]).toBeUndefined()
    expect(marksNow().reach?.[`practice.reach|${lesson.id}`]).toBeUndefined()

    // after the 10 minutes: opening the lesson again and starting practice are counted
    vi.advanceTimersByTime(10 * 60_000)
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
    r.go('/units')
    r.go(lessonPath)
    store.startSession('practice', lesson.id)
    hide()
    const out = names(allEvents())
    expect(out).toEqual(expect.arrayContaining([`lesson.open|${lesson.id}|0`, `practice.start|${lesson.id}|0`, `practice.reach|${lesson.id}|0`]))
    expect(marksNow().reach?.[`lesson.open|${lesson.id}`]).toBe(0)
  })

  it('clears the progress marks when progress is reset, so the next learner counts as new', async () => {
    const { stats, store } = await boot()
    stats.startStats(router('/'))
    store.startSession('practice', lesson.id)
    const before = JSON.parse(local.getItem('tangent.stats.v1') ?? '{}') as { reach: Record<string, number> }
    expect(Object.keys(before.reach)).toContain(`practice.reach|${lesson.id}`)
    store.resetProgress()
    const after = JSON.parse(local.getItem('tangent.stats.v1') ?? '{}') as { reach: Record<string, number>; first: string }
    expect(after.reach).toEqual({})
    expect(after.first).toBe('2026-11-17')
  })
})
