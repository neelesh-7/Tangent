/**
 * The runtime wiring (index.ts, runtime.ts) in a stubbed browser: the counting code loads only
 * once the page has loaded and the browser is idle, and what happened before is counted then; the
 * first page is sent at once, with a beat unless this tab beat less than 2 minutes ago (a reload or
 * another full load in it), route changes and this tab's progress changes are queued and sent when
 * the tab is hidden, and nothing at all goes out under GPC or with the Settings switch off.
 */
// (Vite's ?raw import keeps this test free of node:fs)
import indexSource from './index.ts?raw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorage } from '../progress/testStorage'
import { courses, lessonKey, skillKey, unitKey } from '../../content'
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
let doc: EventTarget & { visibilityState: string; referrer: string; readyState: string }
let win: EventTarget & { requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number }
let nav: Record<string, unknown>
let local: MemoryStorage
/** this tab's sessionStorage */
let session: MemoryStorage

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

/** The page finishes loading and, with no requestIdleCallback, the fallback delay passes: counting starts. */
async function ready(stats: Stats) {
  win.dispatchEvent(new Event('load'))
  await vi.advanceTimersByTimeAsync(stats.NO_IDLE_DELAY_MS)
  expect(await stats.statsLoaded()).toBe(true)
}

/** startStats, then the page loads. */
async function start(stats: Stats, r: ReturnType<typeof router>) {
  stats.startStats(r)
  await ready(stats)
}

const hide = () => {
  doc.visibilityState = 'hidden'
  doc.dispatchEvent(new Event('visibilitychange'))
}

/** The page leaves (a reload, a typed address, a link out): hidden, then pagehide. */
const leave = (persisted = false) => {
  hide()
  win.dispatchEvent(Object.assign(new Event('pagehide'), { persisted }))
}

/** A new page in the same tab: a fresh window and document, the same storage. */
function nextPage() {
  win = new EventTarget()
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible', referrer: '', readyState: 'loading' })
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
}

/** Another tab made from this one (Duplicate, a link opened in a new tab): a copy of its sessionStorage. */
function copyOfTab() {
  const copy = new MemoryStorage()
  for (let i = 0; i < session.length; i++) {
    const key = session.key(i)!
    copy.setItem(key, session.getItem(key)!)
  }
  session = copy
  vi.stubGlobal('sessionStorage', session)
  nextPage()
}

/** A page of this tab, kept to be shown again: its window and document. */
interface TabPage {
  win: typeof win
  doc: typeof doc
}
const thisPage = (): TabPage => ({ win, doc })

/** Makes `page` the one the code sees (each page's handlers read the window and document globals). */
function showPage(page: TabPage) {
  win = page.win
  doc = page.doc
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
}

/** Back or Forward shows a page kept in memory: visible, then `events` in that order. */
function comeBack(page: TabPage, events: readonly string[]) {
  showPage(page)
  doc.visibilityState = 'visible'
  for (const e of events) {
    if (e === 'pageshow') win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    else doc.dispatchEvent(new Event('visibilitychange'))
  }
}

/** What the browser fires in the page shown when another page of the tab writes `key` to sessionStorage. */
const storageEvent = (key: string) =>
  win.dispatchEvent(Object.assign(new Event('storage'), { key, newValue: session.getItem(key), storageArea: session }))

const beats = () => allEvents().filter(([m]) => m === 'beat').reduce((sum, t) => sum + (t[3] ?? 1), 0)

const allEvents = () => sent.flatMap((s) => s.events)
const names = (events: StatsTuple[]) => events.map(([m, k, b]) => `${m}|${k}|${b}`)
/** How many times `metric|key|bucket` was counted in all (a batch merges repeats into n). */
const total = (name: string) =>
  allEvents()
    .filter((t) => names([t])[0] === name)
    .reduce((sum, t) => sum + (t[3] ?? 1), 0)

/** One answered question, for recordAttempt. */
const answer = (sessionId: string, skillId: string) => ({
  sessionId,
  mode: 'practice' as const,
  lessonId: lesson.id,
  skillId,
  seed: 1,
  difficulty: 1 as const,
  correct: true,
  timeSec: 12,
  parts: [{ partId: 'a', promptSnapshot: 'p', correct: true, response: null, responseLatex: '', correctLatex: '1' }],
  stemSnapshot: 'stem',
})

/**
 * The modules a file loads when it runs: its imports and `export ... from`, side-effect imports
 * included. `import type` and `export type` are erased; `import { type X }` is not (with
 * verbatimModuleSyntax it stays as `import 'x'`). Dynamic `import()` is a separate chunk.
 */
function runtimeImports(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const out: string[] = []
  for (const statement of code.split(/^(?=[ \t]*(?:import|export)\b)/m)) {
    const m = /^[ \t]*(?:import|export)\b(?!\s+type\b)(?:[^'"]*?\bfrom)?\s*(['"])([^'"]+)\1/.exec(statement)
    if (m) out.push(m[2])
  }
  return out
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-17T15:00:00Z'))
  sent = []
  status = 204
  local = new MemoryStorage()
  win = new EventTarget()
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible', referrer: '', readyState: 'loading' })
  nav = {}
  session = new MemoryStorage()
  vi.stubGlobal('localStorage', local)
  vi.stubGlobal('sessionStorage', session)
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
    await start(stats, router('/'))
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
    await start(stats, r)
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
    await start(stats, r)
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
    await start(stats, router('/'))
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
    // the player's reports (about every 5 s) of a video played on from the start to 30 s: each adds
    // what it played (store.ts recordVideoProgress), so a jump to 30 s with 5 s played would reach
    // only 5 s; the last report commits on its own a moment later
    for (let position = 5; position <= 30; position += 5) {
      store.recordVideoProgress(lesson.id, { positionSec: position, durationSec: 100, playedDeltaSec: 5 })
      vi.advanceTimersByTime(5_000)
    }
    vi.advanceTimersByTime(store.VIDEO_COMMIT_MS)
    expect(store.getProgress().videos[lesson.id]).toMatchObject({ maxWatchedSec: 30, watchedSec: 30 })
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
    // every second played counted once
    expect(total(`video.sec|${lesson.id}|0`)).toBe(30)
    const body = sent.map((s) => String(s.init.body)).join('\n')
    expect(body).not.toContain(store.getProgress().deviceId)
    expect(body).not.toContain(session.id)
  })

  it('reports a running timed test, a jump, a video error and the account form', async () => {
    const { stats } = await boot()
    await start(stats, router('/'))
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
    await start(stats, r)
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
    await start(stats, r)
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
    await start(stats, r) // the first page goes out at once and is refused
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
    await start(stats, router('/'))
    store.startSession('practice', lesson.id)
    const before = JSON.parse(local.getItem('tangent.stats.v1') ?? '{}') as { reach: Record<string, number> }
    expect(Object.keys(before.reach)).toContain(`practice.reach|${lesson.id}`)
    store.resetProgress()
    const after = JSON.parse(local.getItem('tangent.stats.v1') ?? '{}') as { reach: Record<string, number>; first: string }
    expect(after.reach).toEqual({})
    expect(after.first).toBe('2026-11-17')
  })
})

describe('"on the site now": one beat per tab in any 2 minutes', () => {
  it('does not beat again when the same tab loads more pages within 2 minutes, then beats on time', async () => {
    const home = await boot()
    await start(home.stats, router('/'))
    const firstBeat = Date.now()
    expect(names(allEvents())).toContain('beat|home|0')

    // a typed address 7 s later, then a reload: each page is counted and sent at once, with no beat
    for (const path of ['/settings', '/settings']) {
      vi.advanceTimersByTime(7_000)
      leave()
      nextPage()
      sent = []
      const page = await boot()
      await start(page.stats, router(path))
      expect(sent).toHaveLength(1)
      expect(names(allEvents())).toContain('page|settings|0')
      expect(beats()).toBe(0)
    }
    expect(session.getItem('tangent.stats.beat')).toBeNull()

    // the tab's next beat comes 2 minutes after its last one, from the page it is on now
    sent = []
    vi.advanceTimersByTime(firstBeat + home.stats.BEAT_MS - Date.now() - 1)
    expect(beats()).toBe(0)
    vi.advanceTimersByTime(1)
    expect(names(allEvents())).toEqual(['beat|settings|0'])
  })

  it('beats at once on a page loaded 2 minutes or more after the tab last beat', async () => {
    const first = await boot()
    await start(first.stats, router('/'))
    // hidden for 3 minutes (no beats while hidden), then a reload
    hide()
    vi.advanceTimersByTime(3 * 60_000)
    leave()
    nextPage()
    sent = []
    const second = await boot()
    await start(second.stats, router('/units'))
    expect(sent).toHaveLength(1)
    expect(names(allEvents())).toContain('beat|units|0')
  })

  it('beats at once in a copy of the tab, which never gets a beat from a page still open', async () => {
    const first = await boot()
    await start(first.stats, router('/'))
    // a reload: the new page takes the tab's last beat back out of sessionStorage
    vi.advanceTimersByTime(5_000)
    leave()
    nextPage()
    const second = await boot()
    await start(second.stats, router('/units'))
    // 5 s later the tab is duplicated, or a link in it opened in a new tab
    vi.advanceTimersByTime(5_000)
    copyOfTab()
    sent = []
    const copy = await boot()
    await start(copy.stats, router(lessonPath))
    expect(names(allEvents())).toContain('beat|lesson|0')
    expect(beats()).toBe(1)
  })

  // Back to a page kept in memory: Chrome shows it (visibilitychange, then pageshow) before the page
  // in between leaves, so that page's beat comes a moment later, through a storage event. Other
  // browsers may let the page in between leave first, or show the page with no visibilitychange.
  it.each([
    { order: 'Chrome: shown, then the page in between leaves', leavesFirst: false, events: ['visibilitychange', 'pageshow'] },
    { order: 'pageshow, visibilitychange, then the page in between leaves', leavesFirst: false, events: ['pageshow', 'visibilitychange'] },
    { order: 'pageshow alone, then the page in between leaves', leavesFirst: false, events: ['pageshow'] },
    { order: 'the page in between leaves, then pageshow, visibilitychange', leavesFirst: true, events: ['pageshow', 'visibilitychange'] },
    { order: 'the page in between leaves, then pageshow alone', leavesFirst: true, events: ['pageshow'] },
  ])('beats from the tab’s last beat when Back brings a page kept in memory ($order)', async ({ leavesFirst, events }) => {
    const pageA = await boot()
    await start(pageA.stats, router('/'))
    const firstBeat = Date.now()
    const a = thisPage()
    // a link to a full load: page A is kept in memory (pagehide, persisted)
    vi.advanceTimersByTime(5_000)
    leave(true)
    nextPage()
    sent = []
    const pageB = await boot()
    await start(pageB.stats, router('/units'))
    const b = thisPage()
    expect(names(allEvents())).toContain('page|units|0')
    expect(beats()).toBe(0)
    // page B beats 2 minutes after the tab's last beat, then Back to page A 7 s later
    sent = []
    vi.advanceTimersByTime(firstBeat + pageB.stats.BEAT_MS - Date.now())
    expect(names(allEvents())).toEqual(['beat|units|0'])
    const secondBeat = Date.now()
    vi.advanceTimersByTime(7_000)
    sent = []
    if (leavesFirst) leave(true)
    comeBack(a, events)
    if (!leavesFirst) {
      // shown with page B's beat not handed over yet: no beat from page A's own, older one
      expect(beats()).toBe(0)
      showPage(b)
      leave(true)
      showPage(a)
      vi.advanceTimersByTime(3)
    }
    storageEvent('tangent.stats.beat')
    // page B's beat is taken, not left behind for a copy of the tab
    expect(session.getItem('tangent.stats.beat')).toBeNull()
    expect(beats()).toBe(0)
    vi.advanceTimersByTime(secondBeat + pageA.stats.BEAT_MS - Date.now() - 1)
    expect(beats()).toBe(0)
    vi.advanceTimersByTime(1)
    expect(names(allEvents())).toEqual(['beat|home|0'])
  })

  it('beats at once when Back brings a page kept in memory after 2 minutes on another site', async () => {
    const pageA = await boot()
    await start(pageA.stats, router('/'))
    const a = thisPage()
    // a link out: page A is kept in memory and hands its beat over, which nothing takes
    vi.advanceTimersByTime(5_000)
    leave(true)
    vi.advanceTimersByTime(3 * 60_000)
    sent = []
    comeBack(a, ['visibilitychange', 'pageshow'])
    expect(names(allEvents())).toEqual(['beat|home|0'])
    expect(session.getItem('tangent.stats.beat')).toBeNull()
  })

  // the beat handed over is there when the page is shown, so it decides once: a second call (the
  // pageshow after the visibilitychange) must not start a wait that puts the beat off
  it.each([
    { order: 'visibilitychange, then pageshow', events: ['visibilitychange', 'pageshow'] },
    { order: 'pageshow, then visibilitychange', events: ['pageshow', 'visibilitychange'] },
    { order: 'pageshow alone', events: ['pageshow'] },
  ])('beats on time when Back brings a page kept in memory just under 2 minutes after its beat ($order)', async ({ events }) => {
    const pageA = await boot()
    await start(pageA.stats, router('/'))
    const firstBeat = Date.now()
    const a = thisPage()
    // a link out: page A is kept in memory and hands its beat over; Back 1 s before the next is due
    vi.advanceTimersByTime(5_000)
    leave(true)
    vi.advanceTimersByTime(firstBeat + pageA.stats.BEAT_MS - 1_000 - Date.now())
    sent = []
    comeBack(a, events)
    expect(session.getItem('tangent.stats.beat')).toBeNull()
    vi.advanceTimersByTime(999)
    expect(beats()).toBe(0)
    vi.advanceTimersByTime(1)
    expect(names(allEvents())).toEqual(['beat|home|0'])
    vi.advanceTimersByTime(pageA.stats.RESTORE_WAIT_MS)
    expect(beats()).toBe(1)
  })

  it('hands the newer beat on when a page shown again leaves before the beat handed to it arrives', async () => {
    const pageA = await boot()
    await start(pageA.stats, router('/'))
    const firstBeat = Date.now()
    const a = thisPage()
    vi.advanceTimersByTime(5_000)
    leave(true)
    nextPage()
    const pageB = await boot()
    await start(pageB.stats, router('/units'))
    const b = thisPage()
    // page B beats 2 minutes after the tab's last beat, then Back: page A is shown and waits
    sent = []
    vi.advanceTimersByTime(firstBeat + pageB.stats.BEAT_MS - Date.now())
    expect(names(allEvents())).toEqual(['beat|units|0'])
    const secondBeat = Date.now()
    vi.advanceTimersByTime(7_000)
    sent = []
    comeBack(a, ['visibilitychange', 'pageshow'])
    expect(beats()).toBe(0)
    // page B leaves, then page A leaves again (a quick link) before the storage event is handled
    showPage(b)
    leave(true)
    showPage(a)
    leave(true)
    // page A hands on page B's newer beat, not its own older one
    expect(session.getItem('tangent.stats.beat')).toBe(String(secondBeat))
    nextPage()
    const pageC = await boot()
    await start(pageC.stats, router('/settings'))
    expect(names(allEvents())).toContain('page|settings|0')
    expect(beats()).toBe(0)
    // one beat 2 minutes after page B's: page A's wait, pending as it left, never beats
    sent = []
    vi.advanceTimersByTime(secondBeat + pageC.stats.BEAT_MS - Date.now() - 1)
    expect(beats()).toBe(0)
    vi.advanceTimersByTime(1)
    expect(names(allEvents())).toEqual(['beat|settings|0'])
    vi.advanceTimersByTime(pageC.stats.RESTORE_WAIT_MS)
    expect(beats()).toBe(1)
  })

  it('waits at most RESTORE_WAIT_MS for the page in between to hand its beat over, and takes it later', async () => {
    const pageA = await boot()
    await start(pageA.stats, router('/'))
    const a = thisPage()
    vi.advanceTimersByTime(5_000)
    leave(true)
    nextPage()
    const pageB = await boot()
    await start(pageB.stats, router('/units'))
    const b = thisPage()
    // page B beats on its own, then Back: page A is shown and page B is slow to leave
    vi.advanceTimersByTime(pageB.stats.BEAT_MS)
    sent = []
    comeBack(a, ['visibilitychange', 'pageshow'])
    vi.advanceTimersByTime(pageA.stats.RESTORE_WAIT_MS - 1)
    expect(beats()).toBe(0)
    // nothing came: page A goes by its own last beat, over 2 minutes old
    vi.advanceTimersByTime(1)
    expect(names(allEvents())).toEqual(['beat|home|0'])
    const ownBeat = Date.now()
    // page B's older beat, handed over late, is taken and holds nothing off
    showPage(b)
    leave(true)
    showPage(a)
    storageEvent('tangent.stats.beat')
    expect(session.getItem('tangent.stats.beat')).toBeNull()
    sent = []
    vi.advanceTimersByTime(ownBeat + pageA.stats.BEAT_MS - Date.now() - 1)
    expect(beats()).toBe(0)
    vi.advanceTimersByTime(1)
    expect(names(allEvents())).toEqual(['beat|home|0'])
  })

  it('does not hold the next page’s beat off with a beat that was never sent', async () => {
    const first = await boot()
    first.consent.setStatsSwitch(false)
    await start(first.stats, router('/'))
    expect(sent).toEqual([])
    first.consent.setStatsSwitch(true)
    vi.advanceTimersByTime(5_000)
    leave()
    nextPage()
    const second = await boot()
    await start(second.stats, router('/units'))
    expect(names(allEvents())).toContain('beat|units|0')
  })
})

describe('loading the counting code after the page', () => {
  it('sends nothing while the page loads, then counts what happened before once the browser is idle', async () => {
    const { stats } = await boot()
    let idle: (() => void) | null = null
    const ric = vi.fn((cb: () => void) => {
      idle = cb
      return 1
    })
    win.requestIdleCallback = ric
    const r = router('/')
    stats.startStats(r)
    // before the load event: a route change and a page's own call are kept, nothing is sent
    r.go(lessonPath, '?t=30')
    stats.statsVideoJump(lesson.id)
    await vi.advanceTimersByTimeAsync(stats.LOAD_WAIT_MS - 1)
    expect(ric).not.toHaveBeenCalled()
    expect(sent).toEqual([])
    // loaded: waits for the browser to be idle (with a deadline)
    win.dispatchEvent(new Event('load'))
    expect(ric).toHaveBeenCalledTimes(1)
    expect(ric.mock.calls[0]).toEqual([expect.any(Function), { timeout: stats.IDLE_TIMEOUT_MS }])
    await vi.advanceTimersByTimeAsync(stats.LOAD_WAIT_MS)
    expect(ric).toHaveBeenCalledTimes(1)
    expect(sent).toEqual([])
    // idle: the first page, the lesson and the jump go out at once with a beat
    expect(idle).not.toBeNull()
    idle!()
    expect(await stats.statsLoaded()).toBe(true)
    expect(sent).toHaveLength(1)
    const out = names(allEvents())
    expect(out).toEqual(
      expect.arrayContaining([
        'visit.day||0',
        'page|home|0',
        'page|lesson|0',
        `lesson.open|${lesson.id}|0`,
        `video.jump|${lesson.id}|0`,
        'beat|lesson|0',
      ]),
    )
    // the page the tab is on was already counted from the route change: once only
    expect(out.filter((n) => n === 'page|lesson|0')).toHaveLength(1)
    // from now on the counting code is live
    sent = []
    stats.statsAccountForm(0)
    hide()
    expect(names(allEvents())).toEqual(['account.form||0'])
  })

  it('goes ahead when the load event never comes', async () => {
    const { stats } = await boot()
    stats.startStats(router('/'))
    await vi.advanceTimersByTimeAsync(stats.LOAD_WAIT_MS - 1)
    expect(sent).toEqual([])
    await vi.advanceTimersByTimeAsync(1 + stats.NO_IDLE_DELAY_MS)
    expect(await stats.statsLoaded()).toBe(true)
    expect(names(allEvents())).toContain('page|home|0')
  })

  it('counts a crash before the code loaded against the page it happened on', async () => {
    const { stats } = await boot()
    const r = router('/')
    stats.startStats(r)
    r.go('/units')
    stats.statsRouteError()
    r.go('/')
    await ready(stats)
    hide()
    const out = names(allEvents())
    expect(out).toContain('error|units|0')
    expect(out).not.toContain('error|home|0')
  })

  it('never counts the admin dashboard, even when its view is handed over from another page', async () => {
    const { stats } = await boot()
    const r = router('/admin')
    stats.startStats(r)
    // the admin leaves the dashboard before the counting code loads (the tab is on /units now)
    r.go('/units')
    await ready(stats)
    hide()
    const out = names(allEvents())
    expect(out).toContain('page|units|0')
    expect(out.some((n) => n.startsWith('page|not-found'))).toBe(false)
    expect(total('page|units|0')).toBe(1)
  })

  it('sends nothing on the dashboard at any letter case', async () => {
    vi.stubGlobal('location', { pathname: '/ADMIN', hostname: 'site.example' })
    const { stats } = await boot()
    await start(stats, router('/ADMIN'))
    hide()
    vi.advanceTimersByTime(10 * 60_000)
    expect(sent).toEqual([])
  })

  it('keeps a bounded number of early calls, and still counts the page the tab is on', async () => {
    const { stats } = await boot()
    const r = router('/')
    stats.startStats(r)
    for (let i = 0; i < stats.MAX_EARLY + 50; i++) stats.statsVideoError(lesson.id)
    r.go('/units')
    await ready(stats)
    hide()
    // (a count goes out as tuples of at most 50; the first page view took one place)
    const errors = allEvents()
      .filter(([m]) => m === 'video.error')
      .reduce((sum, t) => sum + (t[3] ?? 1), 0)
    expect(errors).toBe(stats.MAX_EARLY - 1)
    expect(names(allEvents())).toContain('page|units|0')
  })

  it('sends nothing under Global Privacy Control, before or after the code loads', async () => {
    nav.globalPrivacyControl = true
    const { stats } = await boot()
    const r = router('/')
    stats.startStats(r)
    r.go(lessonPath)
    stats.statsVideoJump(lesson.id)
    await ready(stats)
    hide()
    vi.advanceTimersByTime(10 * 60_000)
    expect(sent).toEqual([])
  })

  it('counts a session started before the code loaded once, and nothing a sync merge or another tab brought', async () => {
    const { stats, store } = await boot()
    const skillId = lesson.skills[0]
    const others = courses.flatMap((c) => c.units.flatMap((u) => u.lessons)).filter((l) => l.id !== lesson.id)
    const fromSync = others[0]
    const fromTab = others[1]
    const r = router(`/practice/${lessonKey(lesson.id)}`, `?skill=${skillKey(skillId)}`)
    stats.startStats(r)

    // a skill practice link: the runner starts its session as the page mounts, long before load
    const session = store.startSession('practice', lesson.id, { total: 4, scope: { kind: 'skill', id: skillId } })
    // a sync merge brings another device's session, and another tab starts one: neither is this tab's
    const merged = store.getProgress()
    const elsewhere = (id: string, lessonId: string) => ({ ...session, id, lessonId, scope: undefined, startedAt: session.startedAt - 1000 })
    store.replaceProgress({ ...merged, sessions: [...merged.sessions, elsewhere('from-another-device', fromSync.id)] })
    const tab = store.getProgress()
    const storageEvent = Object.assign(new Event('storage'), {
      key: 'tangent.progress.v1',
      newValue: JSON.stringify({ ...tab, sessions: [...tab.sessions, elsewhere('from-another-tab', fromTab.id)] }),
    })
    win.dispatchEvent(storageEvent)
    expect(store.getProgress().sessions.map((s) => s.id)).toEqual(expect.arrayContaining(['from-another-device', 'from-another-tab']))
    // the first answer, still before load
    store.recordAttempt(answer(session.id, skillId))
    await vi.advanceTimersByTimeAsync(stats.LOAD_WAIT_MS - 1)
    expect(sent).toEqual([])

    await ready(stats)
    // after load: the second answer is diffed from the last change kept before
    store.recordAttempt(answer(session.id, skillId))
    hide()
    expect(total(`skill.start|${skillId}|0`)).toBe(1)
    expect(total(`skill.reach|${skillId}|0`)).toBe(1)
    expect(total(`skill.reach|${skillId}|1`)).toBe(1)
    expect(total(`skill.reach|${skillId}|2`)).toBe(1)
    expect(allEvents().filter(([m, k]) => m === 'answer' && k === skillId).reduce((sum, t) => sum + (t[3] ?? 1), 0)).toBe(2)
    // the sessions from elsewhere are lesson practice: counted, they would show here
    expect(total('journey||5')).toBe(0)
    for (const other of [fromSync, fromTab]) {
      expect(allEvents().filter(([, k]) => k === other.id)).toEqual([])
    }
  })

  it('keeps every progress change before the code loads, joining the ones past the cap', async () => {
    const { stats, store } = await boot()
    const skillId = lesson.skills[0]
    stats.startStats(router('/'))
    const session = store.startSession('practice', lesson.id, { total: 200, scope: { kind: 'skill', id: skillId } })
    for (let i = 0; i < stats.MAX_EARLY_PROGRESS + 20; i++) store.recordAttempt(answer(session.id, skillId))
    await ready(stats)
    store.recordAttempt(answer(session.id, skillId))
    hide()
    const answered = stats.MAX_EARLY_PROGRESS + 21
    expect(total(`skill.start|${skillId}|0`)).toBe(1)
    expect(allEvents().filter(([m, k]) => m === 'answer' && k === skillId).reduce((sum, t) => sum + (t[3] ?? 1), 0)).toBe(answered)
    // skill.reach goes up one answer at a time to 99 (the furthest bucket before finished)
    expect(total(`skill.reach|${skillId}|99`)).toBe(1)
  })

  it('keeps index.ts free of runtime imports beyond config and the progress store, so the counting code stays out of the entry chunk', () => {
    // the check itself sees side-effect imports and re-exports, and skips only what is erased
    expect(
      runtimeImports(
        [
          "import './runtime'",
          "export * from './marks'",
          "export { gate } from './marks'",
          "export * as derive from './derive'",
          "import {\n  type StatsQueue,\n} from './queue'",
          "import type { Marks } from './marks'",
          "export type { KnownIds } from './derive'",
          '/* import { x } from "./pages" */',
          "// import { y } from './pages'",
          "export const later = () => import('./runtime')",
        ].join('\n'),
      ),
    ).toEqual(['./runtime', './marks', './marks', './derive', './queue'])

    // the store is already loaded before the first render (the layout reads progress)
    expect(runtimeImports(indexSource)).toEqual(['../../config', '../progress/store'])
    // the counting code is only ever loaded with import()
    expect(indexSource).toContain("import('./runtime')")
  })
})
