import { describe, expect, it } from 'vitest'
import { createSafeStorage } from '../progress/storage'
import type { StatsTuple } from './contract'
import { MARKS_KEY, clearProgressMarks, emptyMarks, gate, loadMarks, parseMarks, returnGap, saveMarks, visitEvents, type Marks, type VisitEnv } from './marks'

const LESSON = 'mcv4u.u1.power-rule'
const env: VisitEnv = { device: 'phone', source: null, account: false }

/** A page view's visit counts through the gate, as the runtime does it. */
function visit(marks: Marks, day: string, extra: Partial<VisitEnv> = {}) {
  return gate(marks, visitEvents(marks, day, { ...env, ...extra }), { day, persistent: true })
}

const names = (send: StatsTuple[]) => send.map(([m, k, b]) => `${m}|${k}|${b}`)

/** A Storage whose writes always fail (quota, or storage switched off). */
function throwingBackend(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: () => null,
    removeItem: (k) => void data.delete(k),
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
  }
}

function memoryBackend(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: () => null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  }
}

describe('visits by day, week and month', () => {
  it('counts the first visit ever, then once a day with the gap since the last visit', () => {
    let m = emptyMarks()
    let r = visit(m, '2026-11-17')
    expect(names(r.send)).toEqual(['visit.day||0', 'visit.week||0', 'visit.month||0', 'visit.device|phone|0', 'journey||1'])
    m = r.marks
    expect(m).toMatchObject({ first: '2026-11-17', day: '2026-11-17', week: '2026-W47', month: '2026-11' })

    // the rest of the day: nothing
    r = visit(m, '2026-11-17')
    expect(r.send).toEqual([])
    expect(r.changed).toBe(false)

    // the next day (same week and month): 1 day since the last visit
    r = visit(m, '2026-11-18')
    expect(names(r.send)).toEqual(['visit.day||1', 'visit.device|phone|0'])
    m = r.marks

    // the gap classes
    expect(returnGap(m, '2026-11-19')).toBe(1)
    expect(returnGap(m, '2026-11-20')).toBe(2)
    expect(returnGap(m, '2026-11-25')).toBe(2)
    expect(returnGap(m, '2026-11-26')).toBe(3)
    expect(returnGap(m, '2026-12-18')).toBe(3)
    expect(returnGap(m, '2026-12-19')).toBe(4)
    expect(returnGap(emptyMarks(), '2026-12-19')).toBe(0)
  })

  it('rolls over the ISO week and the month', () => {
    let m = visit(emptyMarks(), '2026-11-29').marks // a Sunday: ISO week 48 ends
    let r = visit(m, '2026-11-30') // Monday: week 49, still November
    expect(names(r.send)).toContain('visit.week||0')
    expect(names(r.send)).not.toContain('visit.month||0')
    m = r.marks
    expect(m.week).toBe('2026-W49')
    r = visit(m, '2026-12-01') // same week, new month
    expect(names(r.send)).toContain('visit.month||0')
    expect(names(r.send)).not.toContain('visit.week||0')
    // across the new year: 2027-01-01 is in ISO week 2026-W53
    m = visit(r.marks, '2026-12-31').marks
    r = visit(m, '2027-01-01')
    expect(names(r.send)).toEqual(['visit.day||1', 'visit.month||0', 'visit.device|phone|0'])
  })

  it('counts an account day and the account journey step, and a tab source when given', () => {
    const r = visit(emptyMarks(), '2026-11-17', { account: true, source: 'search' })
    expect(names(r.send)).toEqual([
      'visit.day||0',
      'visit.week||0',
      'visit.month||0',
      'visit.device|phone|0',
      'journey||1',
      'visit.acct||0',
      'journey||11',
      'visit.from|search|0',
    ])
    // the session metric is the caller's to send once per tab; the journey step is once ever
    const again = visit(r.marks, '2026-11-18', { account: true, source: 'direct' })
    expect(names(again.send)).toEqual(['visit.day||1', 'visit.device|phone|0', 'visit.acct||0', 'visit.from|direct|0'])
  })
})

describe('once-per-browser counts', () => {
  const day = '2026-11-17'
  const run = (m: Marks, events: StatsTuple[]) => gate(m, events, { day, persistent: true })

  it('sends a video reach once, filling in the deciles passed on the way', () => {
    let r = run(emptyMarks(), [['video.reach', LESSON, 0, 1]])
    expect(names(r.send)).toEqual([`video.reach|${LESSON}|0`])
    r = run(r.marks, [['video.reach', LESSON, 50, 1]])
    expect(r.send.map(([, , b]) => b)).toEqual([10, 20, 30, 40, 50])
    expect(run(r.marks, [['video.reach', LESSON, 30, 1]]).send).toEqual([])
    expect(run(r.marks, [['video.reach', LESSON, 50, 1]]).send).toEqual([])
    r = run(r.marks, [['video.reach', LESSON, 100, 1]])
    expect(r.send.map(([, , b]) => b)).toEqual([60, 70, 80, 90, 100])
    // every tuple carries n = 1
    expect(r.send.every((t) => t[3] === 1)).toBe(true)
  })

  it('sends practice reach as started, each question answered, and finished', () => {
    let r = run(emptyMarks(), [['practice.reach', LESSON, 3, 1]])
    expect(r.send.map(([, , b]) => b)).toEqual([0, 1, 2, 3])
    r = run(r.marks, [['practice.reach', LESSON, 4, 1], ['practice.reach', LESSON, 100, 1]])
    expect(r.send.map(([, , b]) => b)).toEqual([4, 100])
    // a later set never goes back below finished
    expect(run(r.marks, [['practice.reach', LESSON, 12, 1]]).send).toEqual([])
    // finishing straight away sends started and finished only
    expect(run(emptyMarks(), [['practice.reach', LESSON, 100, 1]]).send.map(([, , b]) => b)).toEqual([0, 100])
  })

  it('sends mastery levels once, the skipped ones included', () => {
    const r = run(emptyMarks(), [['mastery', 'mcv4u.power-rule.basic', 3, 1]])
    expect(r.send.map(([, , b]) => b)).toEqual([2, 3])
    expect(run(r.marks, [['mastery', 'mcv4u.power-rule.basic', 2, 1]]).send).toEqual([])
  })

  it('sends each journey step and unit step once, in any order', () => {
    let r = run(emptyMarks(), [['journey', '', 5, 1], ['unit.reach', 'mcv4u.u1', 4, 1], ['journey', '', 5, 1]])
    expect(names(r.send)).toEqual(['journey||5', 'unit.reach|mcv4u.u1|4'])
    r = run(r.marks, [['journey', '', 2, 1], ['unit.reach', 'mcv4u.u1', 0, 1], ['unit.reach', 'mcv4u.u1', 4, 1], ['unit.reach', 'mcv4u.u2', 4, 1]])
    expect(names(r.send)).toEqual(['journey||2', 'unit.reach|mcv4u.u1|0', 'unit.reach|mcv4u.u2|4'])
    expect(r.marks.journey).toBe((1 << 5) | (1 << 2))
  })

  it('sends daily counts once a day and plain counts every time', () => {
    const events: StatsTuple[] = [['lesson.day', LESSON, 0, 1], ['lesson.view', LESSON, 0, 1], ['video.sec', LESSON, 0, 12], ['beat', 'lesson', 0, 1]]
    const first = run(emptyMarks(), events)
    expect(first.send).toEqual(events)
    const second = run(first.marks, events)
    expect(second.send).toEqual(events.slice(1))
    const tomorrow = gate(second.marks, events, { day: '2026-11-18', persistent: true })
    expect(tomorrow.send).toEqual(events)
  })

  it('never changes the marks it was given', () => {
    const m = emptyMarks()
    const snapshot = JSON.stringify(m)
    run(m, [['video.reach', LESSON, 50, 1], ['journey', '', 2, 1], ['lesson.day', LESSON, 0, 1]])
    visit(m, day)
    expect(JSON.stringify(m)).toBe(snapshot)
  })

  it('a reset forgets the progress marks but keeps the visit marks', () => {
    let m = visit(emptyMarks(), day, { account: true }).marks
    m = run(m, [['video.reach', LESSON, 50, 1], ['journey', '', 3, 1], ['unit.reach', 'mcv4u.u1', 1, 1]]).marks
    const cleared = clearProgressMarks(m)
    expect(cleared.reach).toEqual({})
    expect(cleared.bits).toEqual({})
    expect(cleared.journey).toBe((1 << 1) | (1 << 11))
    expect(cleared).toMatchObject({ first: day, day, week: m.week, month: m.month, today: m.today })
    expect(run(cleared, [['video.reach', LESSON, 0, 1]]).send).toHaveLength(1)
  })
})

describe('storage', () => {
  it('saves and loads, and reads anything malformed as empty', () => {
    const storage = createSafeStorage(memoryBackend())
    const m = visit(emptyMarks(), '2026-11-17').marks
    expect(saveMarks(storage, m)).toBe(true)
    expect(loadMarks(storage)).toEqual(m)

    storage.set(MARKS_KEY, '{broken')
    expect(loadMarks(storage)).toEqual(emptyMarks())
    expect(parseMarks({ v: 2 })).toEqual(emptyMarks())
    expect(parseMarks({ v: 1, first: 'yesterday', reach: { a: 3, b: -1, c: 'x' }, journey: 'all', today: { day: 5, keys: [1, 'k'] } })).toEqual({
      ...emptyMarks(),
      reach: { a: 3 },
      today: { day: '', keys: ['k'] },
    })
  })

  it('sends only count, sum and live metrics when the marks cannot be kept', () => {
    const storage = createSafeStorage(throwingBackend())
    expect(saveMarks(storage, emptyMarks())).toBe(false)
    expect(storage.persistent).toBe(false)
    const events: StatsTuple[] = [
      ...visitEvents(emptyMarks(), '2026-11-17', { ...env, source: 'direct' }),
      ['lesson.open', LESSON, 0, 1],
      ['lesson.view', LESSON, 0, 1],
      ['answer.sec', 'mcv4u.power-rule.basic', 1, 20],
      ['beat', 'lesson', 0, 1],
    ]
    const r = gate(emptyMarks(), events, { day: '2026-11-17', persistent: storage.persistent })
    expect(names(r.send)).toEqual([`lesson.view|${LESSON}|0`, 'answer.sec|mcv4u.power-rule.basic|1', 'beat|lesson|0'])
    expect(r.changed).toBe(false)
  })
})
