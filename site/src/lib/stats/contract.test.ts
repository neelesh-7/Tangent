import { describe, expect, it } from 'vitest'
import { courses, getSkill } from '../../content/index'
import {
  BANDS,
  ID_RE,
  MAX_EVENTS,
  MAX_KEY_LENGTH,
  METRICS,
  MODE,
  PAGE_KINDS,
  SERIES,
  SERVER_METRICS,
  bucketList,
  bucketOk,
  cleanTuple,
  isoWeek,
  keyOk,
  levelOfBand,
  metricSpec,
  monthOf,
  parseBatch,
  scoreBand,
  torontoDay,
  torontoHour,
  type StatsTuple,
} from './contract'

const at = (iso: string) => Date.parse(iso)

// The whole frozen metric table, written out, so any change to it shows up here in review.
const Z = [0]
const K_REACH = [0, 100]
const QUARTERS = [0, 25, 50, 75, 100]
const DECILES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
const BANDS_ = [0, 50, 60, 70, 80, 90, 100]
const ANSWER = [
  110, 111, 120, 121, 130, 131, 210, 211, 220, 221, 230, 231, 310, 311, 320, 321, 330, 331, 410, 411, 420, 421, 430, 431, 510, 511, 520, 521,
  530, 531, 610, 611, 620, 621, 630, 631, 710, 711, 720, 721, 730, 731,
]
const PINNED: Record<string, [kind: string, key: string, buckets: number[], nMax: number]> = {
  'visit.day': ['daily', 'none', [0, 1, 2, 3, 4], 1],
  'visit.week': ['weekly', 'none', Z, 1],
  'visit.month': ['monthly', 'none', Z, 1],
  'visit.device': ['daily', 'device', Z, 1],
  'visit.from': ['session', 'source', Z, 1],
  'visit.acct': ['daily', 'none', Z, 1],
  page: ['count', 'page', Z, 50],
  'page.hour': ['count', 'none', [0, 23], 50],
  beat: ['live', 'page', Z, 1],
  journey: ['once', 'none', [1, 11], 1],
  'unit.reach': ['once', 'unit', [0, 5], 1],
  'lesson.view': ['count', 'lesson', Z, 50],
  'lesson.open': ['once', 'lesson', Z, 1],
  'lesson.day': ['daily', 'lesson', Z, 1],
  'video.reach': ['once', 'lesson', DECILES, 1],
  'video.sec': ['sum', 'lesson', Z, 1800],
  'video.jump': ['count', 'lesson', Z, 50],
  'video.error': ['count', 'lesson', Z, 50],
  print: ['count', 'lessonOrUnit', [0, 1, 2], 50],
  'practice.reach': ['once', 'lesson', K_REACH, 1],
  'practice.start': ['count', 'lesson', Z, 50],
  'practice.done': ['count', 'lesson', BANDS_, 50],
  'skill.reach': ['once', 'skill', K_REACH, 1],
  'skill.start': ['count', 'skill', Z, 50],
  'skill.done': ['count', 'skill', BANDS_, 50],
  'review.reach': ['once', 'reviewKey', K_REACH, 1],
  'review.start': ['count', 'reviewKey', Z, 50],
  'review.done': ['count', 'reviewKey', BANDS_, 50],
  'challenge.reach': ['once', 'course', K_REACH, 1],
  'challenge.start': ['count', 'course', Z, 50],
  'challenge.done': ['count', 'course', BANDS_, 50],
  'utest.reach': ['once', 'unit', K_REACH, 1],
  'utest.start': ['count', 'unit', Z, 50],
  'utest.done': ['count', 'unit', BANDS_, 50],
  'test.reach': ['once', 'unit', QUARTERS, 1],
  'test.start': ['count', 'unit', Z, 50],
  'test.done': ['count', 'unit', BANDS_, 50],
  'test.answered': ['count', 'unit', QUARTERS, 50],
  'test.timeout': ['count', 'unit', Z, 50],
  'test.cat': ['count', 'unitCat', BANDS_, 50],
  'exam.reach': ['once', 'course', QUARTERS, 1],
  'exam.start': ['count', 'course', Z, 50],
  'exam.done': ['count', 'course', BANDS_, 50],
  'exam.answered': ['count', 'course', QUARTERS, 50],
  'exam.timeout': ['count', 'course', Z, 50],
  'exam.part': ['count', 'unit', BANDS_, 50],
  'exam.cat': ['count', 'courseCat', BANDS_, 50],
  answer: ['count', 'skill', ANSWER, 50],
  'answer.sec': ['sum', 'skill', [1, 7], 600],
  hint: ['count', 'skill', Z, 50],
  blank: ['count', 'skill', [1, 7], 50],
  mistake: ['count', 'mistake', Z, 50],
  mastery: ['once', 'skill', [2, 3, 4], 1],
  bonus: ['count', 'lesson', Z, 50],
  'account.form': ['count', 'none', [0, 1, 2], 50],
  error: ['count', 'page', Z, 50],
  'auth.signup': ['count', 'none', Z, 1],
  'auth.login': ['count', 'none', Z, 1],
  'auth.login_fail': ['count', 'none', Z, 1],
}

describe('the metric table', () => {
  it('is exactly the frozen contract (59 metrics)', () => {
    expect(Object.keys(PINNED)).toHaveLength(59)
    const actual = Object.fromEntries(Object.entries(METRICS).map(([name, s]) => [name, [s.kind, s.key, [...s.buckets], s.nMax]]))
    expect(actual).toEqual(PINNED)
  })

  it('has well-formed specs: sorted bucket sets, valid ranges, nMax 1 for marked kinds', () => {
    for (const [name, spec] of Object.entries(METRICS)) {
      const b = spec.buckets
      expect(b.length, name).toBeGreaterThan(0)
      for (const x of b) expect(Number.isSafeInteger(x), name).toBe(true)
      if (b.length === 2) expect(b[0], `${name}: a range`).toBeLessThan(b[1])
      else expect([...b], name).toEqual([...new Set(b)].sort((x, y) => x - y))
      expect(Number.isSafeInteger(spec.nMax) && spec.nMax >= 1, name).toBe(true)
      if (['once', 'daily', 'weekly', 'monthly', 'session', 'live'].includes(spec.kind)) expect(spec.nMax, name).toBe(1)
    }
  })

  it('names one metric per area for reach, start and done', () => {
    for (const area of Object.keys(MODE)) {
      for (const suffix of ['reach', 'start', 'done']) expect(metricSpec(`${area}.${suffix}`), `${area}.${suffix}`).toBeDefined()
      expect(METRICS[`${area}.done`].buckets).toEqual(BANDS)
    }
    expect(bucketList(METRICS['practice.reach'])).toHaveLength(101)
    expect(METRICS['test.reach'].buckets).toEqual([0, 25, 50, 75, 100])
  })

  it('counts page views by Eastern hour', () => {
    expect(METRICS['page.hour']).toEqual({ kind: 'count', key: 'none', buckets: [0, 23], nMax: 50 })
    expect(bucketList(METRICS['page.hour'])).toEqual(Array.from({ length: 24 }, (_, i) => i))
  })

  it('lists the server-only metrics and every series metric', () => {
    for (const m of SERVER_METRICS) expect(metricSpec(m), m).toBeDefined()
    for (const s of SERIES) {
      const [metric, bucket] = s.split(':')
      const spec = metricSpec(metric)
      expect(spec, s).toBeDefined()
      if (spec && bucket !== undefined) expect(bucketOk(spec, Number(bucket)), s).toBe(true)
    }
  })

  it('answer buckets cover every mode, difficulty and result', () => {
    const spec = METRICS.answer
    expect(bucketList(spec)).toHaveLength(42)
    expect(bucketOk(spec, MODE.practice * 100 + 1 * 10 + 1)).toBe(true)
    expect(bucketOk(spec, MODE.exam * 100 + 3 * 10 + 0)).toBe(true)
    expect(bucketOk(spec, 100)).toBe(false)
    expect(bucketOk(spec, 812)).toBe(false)
    expect(bucketOk(spec, 142)).toBe(false)
  })

  it('does not know inherited object names', () => {
    for (const name of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) expect(metricSpec(name), name).toBeUndefined()
  })
})

describe('ids and keys', () => {
  it('match every id of the published course', () => {
    let lessons = 0
    let skills = 0
    for (const course of courses) {
      expect(ID_RE.course.test(course.id), course.id).toBe(true)
      for (const unit of course.units) {
        expect(ID_RE.unit.test(unit.id), unit.id).toBe(true)
        expect(keyOk('unitCat', `${unit.id}:KU`)).toBe(true)
        for (const lesson of unit.lessons) {
          lessons++
          expect(ID_RE.lesson.test(lesson.id), lesson.id).toBe(true)
          expect(keyOk('lessonOrUnit', lesson.id) && keyOk('reviewKey', lesson.id)).toBe(true)
          for (const skillId of lesson.skills) {
            skills++
            expect(ID_RE.skill.test(skillId), skillId).toBe(true)
            for (const m of getSkill(skillId)?.misconceptionIds ?? []) {
              expect(ID_RE.misconception.test(m), m).toBe(true)
              expect(keyOk('mistake', `${skillId}:${m}`), `${skillId}:${m}`).toBe(true)
            }
          }
        }
      }
    }
    expect(lessons).toBeGreaterThan(0)
    expect(skills).toBeGreaterThan(0)
  })

  it('checks each key class', () => {
    expect(keyOk('none', '')).toBe(true)
    expect(keyOk('none', 'x')).toBe(false)
    expect(keyOk('lesson', 'mcv4u.u2.power-rule')).toBe(true)
    expect(keyOk('lesson', 'mcv4u.u5-5.derivative-of-sine')).toBe(true)
    expect(keyOk('lesson', 'mcv4u.u2')).toBe(false)
    expect(keyOk('lesson', 'MCV4U.u2.power-rule')).toBe(false)
    expect(keyOk('unit', 'mcv4u.u5-5')).toBe(true)
    expect(keyOk('unit', 'mcv4u.u2.power-rule')).toBe(false)
    expect(keyOk('course', 'mcv4u')).toBe(true)
    expect(keyOk('course', 'mcv4u.u1')).toBe(false)
    expect(keyOk('skill', 'mcv4u.first-principles.fxh')).toBe(true)
    expect(keyOk('skill', 'mcv4u')).toBe(false)
    expect(keyOk('mistake', 'mcv4u.power-rule.roots:kept-exponent')).toBe(true)
    expect(keyOk('mistake', 'mcv4u.power-rule.roots')).toBe(false)
    expect(keyOk('mistake', ':kept-exponent')).toBe(false)
    expect(keyOk('mistake', 'mcv4u.power-rule.roots:Kept Exponent')).toBe(false)
    for (const p of PAGE_KINDS) expect(keyOk('page', p)).toBe(true)
    expect(keyOk('page', 'admin')).toBe(false)
    expect(keyOk('device', 'tablet')).toBe(true)
    expect(keyOk('device', 'watch')).toBe(false)
    expect(keyOk('source', 'school')).toBe(true)
    expect(keyOk('source', 'https://example.com')).toBe(false)
    expect(keyOk('lessonOrUnit', 'mcv4u.u1')).toBe(true)
    expect(keyOk('lessonOrUnit', 'mcv4u')).toBe(false)
    expect(keyOk('reviewKey', 'mixed')).toBe(true)
    expect(keyOk('reviewKey', 'mcv4u.u1')).toBe(false)
    expect(keyOk('unitCat', 'mcv4u.u3:COM')).toBe(true)
    expect(keyOk('unitCat', 'mcv4u:COM')).toBe(false)
    expect(keyOk('unitCat', 'mcv4u.u3:XX')).toBe(false)
    expect(keyOk('unitCat', 'mcv4u.u3')).toBe(false)
    expect(keyOk('courseCat', 'mcv4u:APP')).toBe(true)
    expect(keyOk('courseCat', 'mcv4u.u3:APP')).toBe(false)
  })

  it('refuses keys longer than the limit', () => {
    const long = `mcv4u.u1.${'a'.repeat(MAX_KEY_LENGTH)}`
    expect(ID_RE.lesson.test(long)).toBe(true)
    expect(keyOk('lesson', long)).toBe(false)
  })
})

describe('parseBatch', () => {
  it('accepts the documented example and fills in n', () => {
    const body = JSON.parse('{"v":1,"e":[["page","lesson",0,1],["video.reach","mcv4u.u1.chain-rule",50,1],["lesson.view","mcv4u.u1.chain-rule",0]]}') as unknown
    expect(parseBatch(body)).toEqual({
      ok: [
        ['page', 'lesson', 0, 1],
        ['video.reach', 'mcv4u.u1.chain-rule', 50, 1],
        ['lesson.view', 'mcv4u.u1.chain-rule', 0, 1],
      ],
      dropped: 0,
    })
  })

  it('refuses the whole request when the body is not a batch', () => {
    for (const bad of [null, undefined, 'x', 3, [], [['page', 'home', 0]], {}, { v: 2, e: [] }, { v: '1', e: [] }, { v: 1 }, { v: 1, e: {} }]) {
      expect(parseBatch(bad), JSON.stringify(bad)).toBeNull()
    }
  })

  it('takes at most MAX_EVENTS tuples', () => {
    const tuple: StatsTuple = ['page', 'home', 0, 1]
    expect(parseBatch({ v: 1, e: Array.from({ length: MAX_EVENTS }, () => tuple) })?.ok).toHaveLength(MAX_EVENTS)
    expect(parseBatch({ v: 1, e: Array.from({ length: MAX_EVENTS + 1 }, () => tuple) })).toBeNull()
    expect(parseBatch({ v: 1, e: [] })).toEqual({ ok: [], dropped: 0 })
  })

  it('drops and counts bad tuples, keeping the good ones', () => {
    const e: unknown[] = [
      ['page', 'home', 0], // good
      ['nope', '', 0], // unknown metric
      ['__proto__', '', 0],
      ['constructor', '', 0],
      ['auth.signup', '', 0], // server only
      ['auth.login', '', 0, 1],
      ['auth.login_fail', '', 0],
      ['lesson.view', 'mcv4u.u1', 0], // wrong key class
      ['page', 'admin', 0],
      ['visit.day', 'x', 0],
      ['video.reach', 'mcv4u.u1.chain-rule', 55], // bucket not in the set
      ['practice.reach', 'mcv4u.u1.chain-rule', 101], // out of range
      ['practice.reach', 'mcv4u.u1.chain-rule', 1.5],
      ['practice.reach', 'mcv4u.u1.chain-rule', -1],
      ['page.hour', '', 24],
      ['page', 'home', 0, 0], // n out of range
      ['page', 'home', 0, 51],
      ['page', 'home', 0, 2.5],
      ['lesson.open', 'mcv4u.u1.chain-rule', 0, 2], // once: n is 1
      ['page', 'home', '0'], // wrong types
      [1, 'home', 0],
      ['page', null, 0],
      ['page', 'home', 0, '1'],
      ['page', 'home'], // wrong length
      ['page', 'home', 0, 1, 1],
      { metric: 'page' },
      'page',
      null,
      ['practice.reach', 'mcv4u.u1.chain-rule', 37], // good
      ['video.sec', 'mcv4u.u1.chain-rule', 0, 1800], // good
      ['page.hour', '', 23, 3], // good
      ['beat', 'lesson', 0], // good (live)
    ]
    const result = parseBatch({ v: 1, e })
    expect(result?.ok).toEqual([
      ['page', 'home', 0, 1],
      ['practice.reach', 'mcv4u.u1.chain-rule', 37, 1],
      ['video.sec', 'mcv4u.u1.chain-rule', 0, 1800],
      ['page.hour', '', 23, 3],
      ['beat', 'lesson', 0, 1],
    ])
    expect(result?.dropped).toBe(e.length - 5)
  })

  it('refuses every server-only metric from a browser', () => {
    for (const m of SERVER_METRICS) expect(cleanTuple([m, '', 0, 1]), m).toBeNull()
  })

  it('checks n against each metric', () => {
    expect(cleanTuple(['video.sec', 'mcv4u.u1.chain-rule', 0, 1801])).toBeNull()
    expect(cleanTuple(['answer.sec', 'mcv4u.first-principles.fxh', MODE.review, 600])).toEqual(['answer.sec', 'mcv4u.first-principles.fxh', 3, 600])
    expect(cleanTuple(['answer.sec', 'mcv4u.first-principles.fxh', MODE.review, 601])).toBeNull()
    expect(cleanTuple(['answer.sec', 'mcv4u.first-principles.fxh', 8, 1])).toBeNull()
  })

  it('accepts each area and key class', () => {
    const good: StatsTuple[] = [
      ['visit.day', '', 4],
      ['visit.device', 'phone', 0],
      ['visit.from', 'search', 0],
      ['journey', '', 11],
      ['unit.reach', 'mcv4u.u1', 5],
      ['print', 'mcv4u.u1', 2],
      ['print', 'mcv4u.u1.chain-rule', 0],
      ['skill.done', 'mcv4u.first-principles.fxh', 90],
      ['review.reach', 'mixed', 100],
      ['challenge.start', 'mcv4u', 0],
      ['utest.done', 'mcv4u.u2', 0],
      ['test.cat', 'mcv4u.u2:TH', 70],
      ['exam.cat', 'mcv4u:KU', 100],
      ['exam.part', 'mcv4u.u3', 60],
      ['mistake', 'mcv4u.power-rule.roots:kept-exponent', 0],
      ['mastery', 'mcv4u.power-rule.roots', 4],
      ['account.form', '', 1],
      ['error', 'not-found', 0],
    ]
    for (const t of good) expect(cleanTuple(t), t.join(' ')).toEqual([t[0], t[1], t[2], 1])
    expect(cleanTuple(['exam.cat', 'mcv4u.u1:KU', 100])).toBeNull()
    expect(cleanTuple(['mastery', 'mcv4u.power-rule.roots', 1])).toBeNull()
  })
})

describe('bands and levels', () => {
  it('bands a percent', () => {
    expect(scoreBand(0)).toBe(0)
    expect(scoreBand(49.99)).toBe(0)
    expect(scoreBand(50)).toBe(50)
    expect(scoreBand(59.9)).toBe(50)
    expect(scoreBand(70)).toBe(70)
    expect(scoreBand((7 / 10) * 100)).toBe(70)
    expect(scoreBand((14 / 20) * 100)).toBe(70)
    expect(scoreBand(89.99)).toBe(80)
    expect(scoreBand(99.9)).toBe(90)
    expect(scoreBand(100)).toBe(100)
    expect(scoreBand(130)).toBe(100)
    expect(scoreBand(-5)).toBe(0)
    expect(scoreBand(Number.NaN)).toBe(0)
    for (let p = 0; p <= 100; p += 0.5) expect(BANDS as readonly number[]).toContain(scoreBand(p))
  })

  it('gives the Ontario level of a band', () => {
    expect(BANDS.map(levelOfBand)).toEqual([0, 1, 2, 3, 4, 4, 4])
    expect(levelOfBand(Number.NaN)).toBe(0)
  })
})

describe('Eastern-time days, weeks and months', () => {
  it('uses daylight time in summer and standard time in winter', () => {
    // summer: UTC-4
    expect(torontoDay(at('2026-07-01T03:59:00Z'))).toBe('2026-06-30')
    expect(torontoDay(at('2026-07-01T04:00:00Z'))).toBe('2026-07-01')
    // winter: UTC-5
    expect(torontoDay(at('2026-01-15T04:30:00Z'))).toBe('2026-01-14')
    expect(torontoDay(at('2026-01-15T05:00:00Z'))).toBe('2026-01-15')
  })

  it('stays right across the November change (Sunday Nov 1, 2026, 2:00 EDT)', () => {
    expect(torontoDay(at('2026-10-31T03:30:00Z'))).toBe('2026-10-30') // 23:30 EDT
    expect(torontoDay(at('2026-10-31T04:30:00Z'))).toBe('2026-10-31') // 00:30 EDT
    expect(torontoDay(at('2026-11-01T05:30:00Z'))).toBe('2026-11-01') // 01:30 the first time, EDT
    expect(torontoDay(at('2026-11-01T06:30:00Z'))).toBe('2026-11-01') // 01:30 the second time, EST
    expect(torontoDay(at('2026-11-02T04:30:00Z'))).toBe('2026-11-01') // 23:30 EST
    expect(torontoDay(at('2026-11-02T05:00:00Z'))).toBe('2026-11-02') // midnight EST
    expect(torontoHour(at('2026-11-01T05:30:00Z'))).toBe(1)
    expect(torontoHour(at('2026-11-01T06:30:00Z'))).toBe(1)
    expect(torontoHour(at('2026-11-01T07:30:00Z'))).toBe(2)
  })

  it('stays right across the March change (Sunday Mar 8, 2026, 2:00 EST)', () => {
    expect(torontoDay(at('2026-03-08T04:30:00Z'))).toBe('2026-03-07') // 23:30 EST
    expect(torontoDay(at('2026-03-08T05:30:00Z'))).toBe('2026-03-08') // 00:30 EST
    expect(torontoDay(at('2026-03-09T03:30:00Z'))).toBe('2026-03-08') // 23:30 EDT
    expect(torontoDay(at('2026-03-09T04:30:00Z'))).toBe('2026-03-09') // 00:30 EDT
    expect(torontoHour(at('2026-03-08T06:59:00Z'))).toBe(1)
    expect(torontoHour(at('2026-03-08T07:00:00Z'))).toBe(3)
  })

  it('gives every hour from 0 to 23', () => {
    const hours = new Set<number>()
    for (let h = 0; h < 24; h++) hours.add(torontoHour(at('2026-11-17T05:00:00Z') + h * 3_600_000))
    expect([...hours].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i))
    expect(torontoHour(at('2026-11-17T05:00:00Z'))).toBe(0)
  })

  it('throws on an invalid time', () => {
    expect(() => torontoDay(Number.NaN)).toThrow()
  })

  it('names ISO weeks, including year ends', () => {
    expect(isoWeek('2026-11-17')).toBe('2026-W47')
    expect(isoWeek('2026-01-01')).toBe('2026-W01') // a Thursday
    expect(isoWeek('2027-01-01')).toBe('2026-W53') // 2026 has 53 weeks
    expect(isoWeek('2027-01-04')).toBe('2027-W01')
    expect(isoWeek('2024-12-30')).toBe('2025-W01') // a Monday in the next year's week 1
    expect(isoWeek('2021-01-03')).toBe('2020-W53') // a Sunday in the last year's week 53
    expect(isoWeek('2024-02-29')).toBe('2024-W09')
  })

  it('keeps a Sunday night in its week across the November change', () => {
    // 23:30 EST on Sunday Nov 1 is already Monday in UTC
    const ms = at('2026-11-02T04:30:00Z')
    expect(isoWeek(torontoDay(ms))).toBe('2026-W44')
    expect(isoWeek(torontoDay(ms + 3_600_000))).toBe('2026-W45')
  })

  it('names months', () => {
    expect(monthOf('2026-11-17')).toBe('2026-11')
    expect(monthOf(torontoDay(at('2026-12-01T04:59:00Z')))).toBe('2026-11')
  })

  it('throws on something that is not a day', () => {
    for (const bad of ['', '2026-11', '2026-13-01', '2026-02-30', '26-11-17', '2026-11-17T00:00']) {
      expect(() => isoWeek(bad), bad).toThrow()
      expect(() => monthOf(bad), bad).toThrow()
    }
  })
})
