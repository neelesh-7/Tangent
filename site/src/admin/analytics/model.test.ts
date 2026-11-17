/**
 * The analytics model against the bundled course and seeded fixture counts (no real data): filters
 * and presets, unit grouping from the course (not from ids), lessons, tests, skills, mistakes, the
 * journey, ranked lists and how hidden spreads come through.
 */
import { describe, expect, it } from 'vitest'
import { BANDS, SERIES, levelOfBand, type AnalyticsReport, type StatRow } from '../../lib/stats/contract'
import {
  Counts,
  HIDDEN_BUCKET,
  NOT_IN_BUILD,
  areaStats,
  decodeAnswer,
  examStats,
  filtersQuery,
  humanize,
  isReport,
  journey,
  kReach,
  lessonFromRoute,
  lessonGroups,
  lessonStats,
  mistakeLabel,
  mistakeRows,
  outline,
  parseFilters,
  presetRange,
  ranked,
  shortId,
  skillStats,
  spreadOf,
  testUnitIds,
  unitTestStats,
  visitorMix,
} from './model'

const TODAY = '2026-11-17'
const POWER = 'mcv4u.u2.power-rule'
const FIRST = 'mcv4u.u1.first-principles'
const FUTURE = 'mcv4u.u9.a-lesson-from-later'

type Learners = AnalyticsReport['learners']

/** A spread hidden whole: every band and every level. */
const HIDDEN = { bands: [null, null, null, null, null, null, null], levels: [null, null, null, null, null] }

function report(rows: StatRow[], learners: Partial<Learners> = {}): AnalyticsReport {
  const days = [TODAY]
  return {
    v: 1,
    generatedAt: 0,
    range: { from: TODAY, to: TODAY, days },
    firstDay: TODAY,
    rows,
    totals: rows,
    daily: Object.fromEntries(SERIES.map((s) => [s, [0]])) as AnalyticsReport['daily'],
    hours: Array<number>(24).fill(0),
    uniques: { today: 0, yesterday: 0, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 },
    accounts: { total: 0, createdInRange: 0, perDay: [0], synced: 0, active7: 0, active30: 0, signedInNow: 0, excludedAdmins: 0 },
    learners: {
      accounts: 0,
      partial: false,
      activeByDay: [0],
      lessons: {},
      units: {},
      exam: {},
      review: [0, 0],
      challenge: [0, 0],
      skills: {},
      mistakes: [],
      cohorts: [],
      ...learners,
    },
    system: {
      uptimeSec: 1,
      rssBytes: 1,
      heapUsedBytes: 1,
      dbBytes: 1,
      statsDailyRows: 0,
      factsRows: 0,
      factsLagging: 0,
      diskFreeBytes: null,
      ingest: {
        sinceStart: { batches: 0, events: 0, dropped: 0, limited: 0, optedOut: 0, rejected: 0 },
        lastHour: { batches: 0, events: 0, dropped: 0, limited: 0, optedOut: 0, rejected: 0 },
      },
      jobs: {},
    },
  }
}

describe('filters', () => {
  it('presets end today; the school year starts on Sep 1', () => {
    expect(presetRange('today', TODAY)).toEqual({ from: TODAY, to: TODAY })
    expect(presetRange('7d', TODAY)).toEqual({ from: '2026-11-11', to: TODAY })
    expect(presetRange('30d', TODAY)).toEqual({ from: '2026-10-19', to: TODAY })
    expect(presetRange('90d', TODAY).from).toBe('2026-08-20')
    expect(presetRange('school', TODAY)).toEqual({ from: '2026-09-01', to: TODAY })
    expect(presetRange('school', '2027-03-02')).toEqual({ from: '2026-09-01', to: '2027-03-02' })
    expect(presetRange('school', '2026-09-01')).toEqual({ from: '2026-09-01', to: '2026-09-01' })
    expect(presetRange('all', TODAY)).toEqual({ from: '2025-10-14', to: TODAY }) // 400 days, the most kept
  })

  it('parses the hash query, falling back to 30 days', () => {
    expect(parseFilters('', TODAY)).toEqual({ preset: '30d', from: '2026-10-19', to: TODAY, unit: null, source: 'everyone' })
    expect(parseFilters('range=7d&unit=derivatives&source=accounts', TODAY)).toEqual({
      preset: '7d',
      from: '2026-11-11',
      to: TODAY,
      unit: 'mcv4u.u1',
      source: 'accounts',
    })
    expect(parseFilters('range=custom&from=2026-11-01&to=2026-11-10', TODAY)).toMatchObject({ preset: 'custom', from: '2026-11-01', to: '2026-11-10' })
    // a backwards, too long or broken custom range, an unknown preset or unit
    for (const q of [
      'range=custom&from=2026-11-10&to=2026-11-01',
      'range=custom&from=2024-01-01&to=2026-11-10',
      'range=custom&from=2026-02-30&to=2026-03-01',
      'range=week',
    ]) {
      expect(parseFilters(q, TODAY).preset).toBe('30d')
    }
    expect(parseFilters('unit=no-such-unit', TODAY).unit).toBeNull()
  })

  it('writes the query back with slugs, never ids', () => {
    const f = parseFilters('range=7d&unit=derivatives&source=accounts', TODAY)
    const q = filtersQuery(f)
    expect(q).toBe('range=7d&unit=derivatives&source=accounts')
    expect(q).not.toContain('mcv4u')
    expect(parseFilters(q, TODAY)).toEqual(f)
    expect(filtersQuery(parseFilters('', TODAY))).toBe('')
    expect(filtersQuery(parseFilters('range=custom&from=2026-11-01&to=2026-11-10', TODAY))).toBe('range=custom&from=2026-11-01&to=2026-11-10')
  })
})

describe('the outline', () => {
  it('groups lessons by the unit that lists them, not by their ids', () => {
    const o = outline()
    // power-rule's id says u2, but the course lists it in Unit 1
    expect(o.lessons.get(POWER)?.unitId).toBe('mcv4u.u1')
    const groups = lessonGroups(new Counts([]), report([]), 'everyone', null)
    const unit1 = groups.find((g) => g.unitId === 'mcv4u.u1')
    expect(unit1?.lessons.map((l) => l.id)).toContain(POWER)
    expect(groups.find((g) => g.unitId === 'mcv4u.u2')?.lessons.map((l) => l.id)).not.toContain(POWER)
    // every published lesson is listed, numbered as on the site
    expect(groups.flatMap((g) => g.lessons)).toHaveLength(o.lessons.size)
    expect(unit1?.lessons[1].name).toBe('2. The Power Rule')
  })

  it('lists counted lessons this build does not know last, without the course code', () => {
    const rows: StatRow[] = [['lesson.open', FUTURE, 0, 3]]
    const groups = lessonGroups(new Counts(rows), report(rows), 'everyone', null)
    const last = groups.at(-1)
    expect(last?.unitId).toBeNull()
    expect(last?.title).toBe(NOT_IN_BUILD)
    expect(last?.lessons).toEqual([expect.objectContaining({ id: FUTURE, name: 'u9.a-lesson-from-later', known: false, opened: 3 })])
    // a unit filter shows that unit only
    expect(lessonGroups(new Counts(rows), report(rows), 'everyone', 'mcv4u.u2').map((g) => g.unitId)).toEqual(['mcv4u.u2'])
    expect(shortId('mcv4u.u1')).toBe('u1')
  })

  it('finds a lesson from its slug or id', () => {
    expect(lessonFromRoute('power-rule')).toBe(POWER)
    expect(lessonFromRoute(POWER)).toBe(POWER)
    expect(lessonFromRoute('nope')).toBeNull()
    expect(lessonFromRoute(undefined)).toBeNull()
  })
})

describe('counts', () => {
  it('looks up and sums rows', () => {
    const c = new Counts([
      ['page', 'home', 0, 4],
      ['page', 'lesson', 0, 6],
      ['page', 'home', 0, 1],
      ['answer', 'a.b', 121, 2],
    ])
    expect(c.get('page', 'home')).toBe(5)
    expect(c.sum('page')).toBe(11)
    expect(c.sum('page', 'lesson')).toBe(6)
    expect(c.keys('page').sort()).toEqual(['home', 'lesson'])
    expect([...c.buckets('answer', 'a.b')]).toEqual([[121, 2]])
    expect([...c.bucketTotals('page')]).toEqual([[0, 11]])
    expect(c.get('nothing')).toBe(0)
  })

  it('kReach turns "answered k" counts into a survival curve, finished last', () => {
    const m = new Map([
      [0, 8],
      [1, 7],
      [3, 5],
      [100, 3],
    ])
    expect(kReach(m)).toEqual([
      { bucket: 0, value: 8 },
      { bucket: 1, value: 7 },
      { bucket: 2, value: 5 },
      { bucket: 3, value: 5 },
      { bucket: 100, value: 3 },
    ])
    expect(kReach(new Map())).toEqual([
      { bucket: 0, value: 0 },
      { bucket: 100, value: 0 },
    ])
  })
})

describe('lessons', () => {
  const rows: StatRow[] = [
    ['lesson.open', POWER, 0, 12],
    ['lesson.view', POWER, 0, 30],
    ['video.reach', POWER, 0, 10],
    ['video.reach', POWER, 50, 6],
    ['video.reach', POWER, 90, 4],
    ['video.sec', POWER, 0, 5400],
    ['video.jump', POWER, 0, 2],
    ['practice.reach', POWER, 0, 8],
    ['practice.reach', POWER, 1, 7],
    ['practice.reach', POWER, 2, 6],
    ['practice.reach', POWER, 100, 3],
    ['practice.done', POWER, 70, 3],
  ]

  it('everyone: reach curve, finish rate, never played, practice and hidden small spreads', () => {
    const l = lessonStats(POWER, new Counts(rows), report(rows), 'everyone')
    expect(l).toMatchObject({
      name: '2. The Power Rule',
      known: true,
      opened: 12,
      views: 30,
      started: 10,
      finished: 4,
      finishRate: 0.4,
      watchSec: 5400,
      neverPlayed: 2,
      jumps: 2,
      errors: 0,
      practiceStarted: 8,
      practiceFinished: 3,
      practiceRate: 3 / 8,
    })
    // browsers that reached 50 % also passed 10 % to 40 %, even with no count sent for them
    expect(l.reach).toEqual([10, 6, 6, 6, 6, 6, 4, 4, 4, 4, 0])
    // three finished sets in one band: fewer than 5, so hidden
    expect(l.scores).toEqual({ bands: [null, null, null, null, null, null, null], levels: [null, null, null, null, null] })
    const more: StatRow[] = [...rows.filter((r) => r[0] !== 'practice.done'), ['practice.done', POWER, 70, 6], ['practice.done', POWER, 90, 5]]
    expect(lessonStats(POWER, new Counts(more), report(more), 'everyone').scores).toEqual({ bands: [0, 0, 0, 6, 0, 5, 0], levels: [0, 0, 0, 6, 5] })
    // any band of 1 to 4 hides the whole spread, levels included, even when a level adds up to 5 or more
    const level4: StatRow[] = [
      ['practice.done', POWER, 80, 3],
      ['practice.done', POWER, 90, 2],
      ['practice.done', POWER, 100, 1],
      ['practice.done', POWER, 0, 9],
    ]
    expect(lessonStats(POWER, new Counts(level4), report(level4), 'everyone').scores).toEqual(HIDDEN)
    expect(l.bonus).toBe(0)
    const bonus: StatRow[] = [...rows, ['bonus', POWER, 0, 2]]
    expect(lessonStats(POWER, new Counts(bonus), report(bonus), 'everyone').bonus).toBe(2)
  })

  it('no level gives a hidden band away', () => {
    // under 50: 6, 80s: 7, 90s: 2. The 2 hides the whole spread: with "finished 15" shown, any
    // shown band or level would give it back
    const raw = [6, 0, 0, 0, 7, 2, 0]
    expect(spreadOf(raw)).toEqual(HIDDEN)
    // every spread: a level shows only when all its bands show, and then it is their sum
    let seed = 7
    const next = () => (seed = (seed * 48271) % 2147483647) % 9
    for (let n = 0; n < 500; n++) {
      const bands = BANDS.map(() => next())
      const s = spreadOf(bands)
      bands.forEach((raw, i) => {
        if (s.bands[i] !== null) expect(s.bands[i]).toBe(raw)
      })
      for (let level = 0; level <= 4; level++) {
        const parts = BANDS.map((band, i) => ({ band, i })).filter(({ band }) => levelOfBand(band) === level)
        const shown = parts.every(({ i }) => s.bands[i] !== null)
        expect(s.levels[level], JSON.stringify(bands)).toBe(shown ? parts.reduce((a, { i }) => a + bands[i], 0) : null)
      }
    }
  })

  it('account holders: exact figures with the server’s hidden cells', () => {
    const r = report([], {
      accounts: 7,
      lessons: {
        [POWER]: {
          videoReached: [7, 7, 6, 6, 5, 5, 5, 4, 4, 3, 1],
          watchSec: 3600,
          practiceStarted: 6,
          practiceFinished: 5,
          practiceReached: [6, 6, 5],
          bestBands: [0, 0, 0, 0, 5, 0, 5],
        },
      },
    })
    const l = lessonStats(POWER, new Counts([]), r, 'accounts')
    expect(l).toMatchObject({ opened: null, views: null, neverPlayed: null, started: 7, finished: 3, practiceStarted: 6, practiceFinished: 5, watchSec: 3600 })
    expect(l.practiceReach).toEqual([
      { bucket: 0, value: 6 },
      { bucket: 1, value: 6 },
      { bucket: 2, value: 5 },
      { bucket: 100, value: 5 },
    ])
    expect(l.scores).toEqual({ bands: [0, 0, 0, 0, 5, 0, 5], levels: [0, 0, 0, 0, 10] })
    // an older server hid only some cells: hidden whole here
    const partly = report([], { accounts: 7, lessons: { [POWER]: { ...r.learners.lessons[POWER], bestBands: [0, 0, 0, null, 5, null, 0] } } })
    expect(lessonStats(POWER, new Counts([]), partly, 'accounts').scores).toEqual(HIDDEN)
    // a lesson nobody with an account touched
    expect(lessonStats(FIRST, new Counts([]), r, 'accounts')).toMatchObject({
      started: 0,
      finishRate: null,
      scores: { bands: [null, null, null, null, null, null, null], levels: [null, null, null, null, null] },
    })
  })
})

describe('tests and the exam', () => {
  const rows: StatRow[] = [
    ['test.reach', 'mcv4u.u1', 0, 10],
    ['test.reach', 'mcv4u.u1', 25, 8],
    ['test.reach', 'mcv4u.u1', 50, 7],
    ['test.reach', 'mcv4u.u1', 100, 4],
    // 13 tests started by those 10 browsers (retakes included)
    ['test.start', 'mcv4u.u1', 0, 13],
    ['test.done', 'mcv4u.u1', 70, 6],
    ['test.timeout', 'mcv4u.u1', 0, 2],
    ['test.answered', 'mcv4u.u1', 75, 2],
    ['test.answered', 'mcv4u.u1', 100, 4],
    ['test.cat', 'mcv4u.u1:KU', 80, 6],
    ['utest.reach', 'mcv4u.u1', 0, 5],
    ['utest.reach', 'mcv4u.u1', 4, 4],
    ['utest.reach', 'mcv4u.u1', 100, 2],
    ['exam.reach', 'mcv4u', 0, 3],
    ['exam.part', 'mcv4u.u1', 90, 5],
    ['test.reach', 'mcv4u.u9', 0, 1],
  ]
  const c = new Counts(rows)

  it('timed and untimed unit tests from the anonymous counts', () => {
    const u = unitTestStats('mcv4u.u1', c, report(rows), 'everyone')
    expect(u.name).toBe('Unit 1: Derivatives')
    expect(u.timed).toEqual({
      started: 10,
      sessions: 13,
      running: [8, 7, 4, 4],
      handedIn: 6,
      timedOut: 2,
      // tests started minus tests handed in, both per test taken
      abandoned: 7,
      answered: [0, 0, 0, 2, 4],
      scores: { bands: [0, 0, 0, 6, 0, 0, 0], levels: [0, 0, 0, 6, 0] },
    })
    expect(u.untimed.started).toBe(5)
    expect(u.untimed.finished).toBe(2)
    expect(u.untimed.reach?.map((p) => p.value)).toEqual([5, 4, 4, 4, 4, 2])
    expect(u.categories?.KU).toEqual({ bands: [0, 0, 0, 0, 6, 0, 0], levels: [0, 0, 0, 0, 6] })
    expect(u.categories?.TH).toEqual({ bands: [0, 0, 0, 0, 0, 0, 0], levels: [0, 0, 0, 0, 0] })
  })

  it('never handed in compares tests with tests, so retakes do not hide it', () => {
    // 2 browsers: one took the test 3 times and handed each in, the other started once and left
    const retakes: StatRow[] = [
      ['test.reach', 'mcv4u.u1', 0, 2],
      ['test.start', 'mcv4u.u1', 0, 4],
      ['test.done', 'mcv4u.u1', 80, 3],
    ]
    const t = unitTestStats('mcv4u.u1', new Counts(retakes), report(retakes), 'everyone').timed
    expect(t).toMatchObject({ started: 2, sessions: 4, handedIn: 3, abandoned: 1 })
    // hand-ins of tests started before these dates never make it negative
    const late: StatRow[] = [['test.done', 'mcv4u.u1', 80, 3]]
    expect(unitTestStats('mcv4u.u1', new Counts(late), report(late), 'everyone').timed.abandoned).toBe(0)
  })

  it('lists counted units this build does not know after the outline’s', () => {
    expect(testUnitIds(c, report(rows), null).at(-1)).toBe('mcv4u.u9')
    expect(testUnitIds(c, report(rows), 'mcv4u.u2')).toEqual(['mcv4u.u2'])
  })

  it('the exam, by part', () => {
    const e = examStats('mcv4u', c, report(rows), 'everyone')
    expect(e.name).toBe('Calculus & Vectors')
    expect(e.timed.started).toBe(3)
    expect(e.parts?.map((p) => p.unitId)).toEqual(['mcv4u.u1', 'mcv4u.u2', 'mcv4u.u3'])
    expect(e.parts?.[0].scores).toEqual({ bands: [0, 0, 0, 0, 0, 5, 0], levels: [0, 0, 0, 0, 5] })
    const f = examStats(
      'mcv4u',
      c,
      report([], { exam: { mcv4u: { started: 4, handedIn: 3, timedOut: 1, bands: [null, null, null, null, null, null, null] } } }),
      'accounts',
    )
    expect(f.timed).toMatchObject({ started: 4, sessions: null, handedIn: 3, abandoned: 1, running: null, answered: null })
  })
})

describe('skills and mistakes', () => {
  const skill = 'mcv4u.first-principles.fxh'

  it('decodes answer buckets', () => {
    expect(decodeAnswer(121)).toEqual({ mode: 1, difficulty: 2, correct: true })
    expect(decodeAnswer(730)).toEqual({ mode: 7, difficulty: 3, correct: false })
  })

  it('first-try accuracy by difficulty and mode, time, hints and mastery', () => {
    const rows: StatRow[] = [
      ['answer', skill, 121, 6],
      ['answer', skill, 120, 4],
      ['answer', skill, 611, 2],
      ['answer.sec', skill, 1, 120],
      ['hint', skill, 0, 3],
      ['blank', skill, 1, 1],
      ['mastery', skill, 3, 2],
      ['answer', 'mcv4u.gone.old-skill', 111, 1],
    ]
    const all = skillStats(new Counts(rows), report(rows, { skills: { [skill]: [0, 5, 0, 6, 0] } }))
    const s = all.find((x) => x.id === skill)
    expect(s).toMatchObject({
      name: 'Find f(x + h)',
      lessonId: FIRST,
      lessonName: '1. The Derivative from First Principles',
      all: { n: 12, correct: 8 },
      byDifficulty: [
        { n: 2, correct: 2 },
        { n: 10, correct: 6 },
        { n: 0, correct: 0 },
      ],
      byMode: { 1: { n: 10, correct: 6 }, 6: { n: 2, correct: 2 } },
      secPerAnswer: 10,
      hints: 3,
      blanks: 1,
      // 2 browsers reached proficient: fewer than 5, so the whole mastery spread is hidden
      mastery: [null, null, null],
      accounts: [0, 5, 0, 6, 0],
    })
    const enough: StatRow[] = [...rows.filter((r) => r[0] !== 'mastery'), ['mastery', skill, 2, 9], ['mastery', skill, 3, 5]]
    expect(skillStats(new Counts(enough), report(enough)).find((x) => x.id === skill)).toMatchObject({ mastery: [9, 5, 0], accounts: null })
    // account levels an older server hid only in part: hidden whole
    const partly = skillStats(new Counts(rows), report(rows, { skills: { [skill]: [2, null, null, 6, 0] } }))
    expect(partly.find((x) => x.id === skill)?.accounts).toEqual([null, null, null, null, null])
    // every bundled skill is listed; an unknown one comes last
    expect(all.length).toBe(outline().skills.size + 1)
    expect(all.at(-1)).toMatchObject({ id: 'mcv4u.gone.old-skill', known: false, name: 'gone.old-skill' })
  })

  it('labels mistakes from the bundled skills, or in words', () => {
    expect(mistakeLabel(skill, 'binomial-square')).not.toBe(humanize('binomial-square'))
    expect(mistakeLabel(skill, 'binomial-square').length).toBeGreaterThan(3)
    expect(mistakeLabel('mcv4u.gone.old-skill', 'forgot-the-inside')).toBe('Forgot the inside')
    const rows: StatRow[] = [
      ['mistake', `${skill}:binomial-square`, 0, 4],
      ['mistake', `${skill}:f-plus-h`, 0, 9],
    ]
    const label = (s: string, m: string) => `${s}|${m}`
    expect(mistakeRows(new Counts(rows), report(rows), 'everyone', { label })).toEqual([
      { key: `${skill}:f-plus-h`, skillId: skill, skillName: 'Find f(x + h)', label: `${skill}|f-plus-h`, times: 9, accounts: null },
      { key: `${skill}:binomial-square`, skillId: skill, skillName: 'Find f(x + h)', label: `${skill}|binomial-square`, times: 4, accounts: null },
    ])
    const f = mistakeRows(new Counts([]), report([], { mistakes: [[`${skill}:f-plus-h`, 12, 5]] }), 'accounts', { label })
    expect(f).toEqual([{ key: `${skill}:f-plus-h`, skillId: skill, skillName: 'Find f(x + h)', label: `${skill}|f-plus-h`, times: 12, accounts: 5 }])
  })

  it('labels only the mistakes it returns, after keeping and cutting', () => {
    const rows: StatRow[] = [
      ...Array.from({ length: 300 }, (_, i): StatRow => ['mistake', `mcv4u.gone.skill-${i}:retired-${i}`, 0, 1000 - i]),
      ['mistake', `${skill}:f-plus-h`, 0, 2],
      ['mistake', `${skill}:binomial-square`, 0, 1],
    ]
    const labelled: string[] = []
    const label = (_skillId: string, m: string) => {
      labelled.push(m)
      return m
    }
    const kept = mistakeRows(new Counts(rows), report(rows), 'everyone', { label, limit: 1, keep: (id) => id === skill })
    expect(kept.map((m) => m.key)).toEqual([`${skill}:f-plus-h`])
    expect(labelled).toEqual(['f-plus-h'])
    labelled.length = 0
    expect(mistakeRows(new Counts(rows), report(rows), 'everyone', { label, limit: 20 })).toHaveLength(20)
    expect(labelled).toHaveLength(20)
  })
})

describe('other practice modes', () => {
  it('skill practice, review and challenge: started, how far, finished and scores', () => {
    const a = 'mcv4u.first-principles.fxh'
    const b = 'mcv4u.power-rule.basic-polynomial'
    const rows: StatRow[] = [
      ['skill.start', a, 0, 9],
      ['skill.start', b, 0, 3],
      ['skill.reach', a, 0, 6],
      ['skill.reach', a, 1, 5],
      ['skill.reach', a, 2, 4],
      ['skill.reach', a, 100, 3],
      ['skill.reach', b, 0, 2],
      ['skill.reach', b, 1, 1],
      ['skill.reach', b, 100, 1],
      ['skill.done', a, 80, 5],
      ['skill.done', b, 90, 1],
      ['review.reach', 'mixed', 0, 4],
    ]
    const r = report(rows, { review: [7, 5], challenge: [2, 0] })
    const s = areaStats(new Counts(rows), r, 'skill')
    expect(s).toMatchObject({ label: 'Skill practice', sets: 12, done: 6, started: 8, finished: 4, accounts: null })
    // every skill together, at least this far
    expect(s.reach).toEqual([
      { bucket: 0, value: 8 },
      { bucket: 1, value: 6 },
      { bucket: 2, value: 4 },
      { bucket: 100, value: 4 },
    ])
    // one skill's 90s band holds 1: that skill's spread is hidden, so the sum of every skill is too
    expect(s.scores).toEqual(HIDDEN)
    const more: StatRow[] = [...rows.filter((r) => r[0] !== 'skill.done'), ['skill.done', a, 80, 5], ['skill.done', b, 90, 6], ['skill.done', b, 80, 5]]
    expect(areaStats(new Counts(more), r, 'skill').scores).toEqual({ bands: [0, 0, 0, 0, 10, 6, 0], levels: [0, 0, 0, 0, 16] })
    expect(areaStats(new Counts(rows), r, 'review')).toMatchObject({ started: 4, finished: 0, accounts: [7, 5] })
    expect(areaStats(new Counts(rows), r, 'challenge')).toMatchObject({ sets: 0, started: 0, accounts: [2, 0] })
  })
})

describe('spreads the server hid', () => {
  // what the server sends in place of a small spread: one row, bucket -1, n = how many were counted
  // in it (0 for mastery)
  const U1 = 'mcv4u.u1'
  const skill = 'mcv4u.first-principles.fxh'
  const rows: StatRow[] = [
    ['practice.reach', POWER, 0, 8],
    ['practice.reach', POWER, 100, 3],
    ['practice.done', POWER, -1, 3],
    ['test.start', U1, 0, 4],
    ['test.done', U1, -1, 3],
    ['test.cat', `${U1}:KU`, -1, 3],
    ['test.cat', `${U1}:APP`, 70, 3],
    ['test.cat', `${U1}:APP`, 80, 2],
    ['utest.done', U1, -1, 2],
    ['exam.done', 'mcv4u', -1, 1],
    ['exam.part', U1, -1, 1],
    ['exam.cat', 'mcv4u:TH', -1, 1],
    ['skill.done', skill, -1, 4],
    ['review.done', 'mixed', 90, 6],
    ['mastery', skill, -1, 0],
    ['test.done', 'mcv4u.u9', -1, 2],
  ]
  const c = new Counts(rows)
  const r = report(rows)

  it('is the same bucket as the server’s', () => {
    expect(HIDDEN_BUCKET).toBe(-1)
  })

  it('shows as hidden, with the activity counts kept', () => {
    const l = lessonStats(POWER, c, r, 'everyone')
    expect(l.scores).toEqual(HIDDEN)
    expect(l).toMatchObject({ practiceStarted: 8, practiceFinished: 3 })

    const u = unitTestStats(U1, c, r, 'everyone')
    // hand-ins still counted from the hidden row
    expect(u.timed).toMatchObject({ handedIn: 3, sessions: 4, abandoned: 1, scores: HIDDEN })
    expect(u.untimed.scores).toEqual(HIDDEN)
    expect(u.categories?.KU).toEqual(HIDDEN)
    // a category the server sent in full, but with a cell under 5: hidden here too
    expect(u.categories?.APP).toEqual(HIDDEN)
    expect(u.categories?.COM).toEqual({ bands: [0, 0, 0, 0, 0, 0, 0], levels: [0, 0, 0, 0, 0] })

    const e = examStats('mcv4u', c, r, 'everyone')
    expect(e.timed).toMatchObject({ handedIn: 1, scores: HIDDEN })
    expect(e.parts?.[0].scores).toEqual(HIDDEN)
    expect(e.categories?.TH).toEqual(HIDDEN)

    const skillArea = areaStats(c, r, 'skill')
    expect(skillArea).toMatchObject({ done: 4, scores: HIDDEN })
    expect(areaStats(c, r, 'review').scores).toEqual({ bands: [0, 0, 0, 0, 0, 6, 0], levels: [0, 0, 0, 0, 6] })

    expect(skillStats(c, r).find((s) => s.id === skill)?.mastery).toEqual([null, null, null])
    // a unit known only from a hidden row is still listed
    expect(testUnitIds(c, r, null).at(-1)).toBe('mcv4u.u9')
  })
})

describe('visitors, the journey and ranked lists', () => {
  it('journey steps and the visitor mix', () => {
    const rows: StatRow[] = [
      ['journey', '', 1, 100],
      ['journey', '', 2, 60],
      ['journey', '', 11, 4],
      ['visit.day', '', 0, 30],
      ['visit.day', '', 1, 20],
      ['visit.day', '', 4, 5],
    ]
    const j = journey(new Counts(rows))
    expect(j).toHaveLength(11)
    expect(j[0]).toEqual({ label: 'Visited', value: 100 })
    expect(j[1]).toEqual({ label: 'Opened a lesson', value: 60 })
    expect(j[10]).toEqual({ label: 'Has an account', value: 4 })
    expect(visitorMix(new Counts(rows))).toEqual({ firstVisits: 30, returning: 25, gaps: [20, 0, 0, 5] })
  })

  it('ranks drop-off, low accuracy and unfinished sets, from at least 5', () => {
    const rows: StatRow[] = [
      ['video.reach', POWER, 0, 10],
      ['video.reach', POWER, 90, 2],
      ['video.reach', FIRST, 0, 20],
      ['video.reach', FIRST, 90, 15],
      ['video.reach', 'mcv4u.u1.chain-rule', 0, 4], // too few to rank
      ['practice.reach', POWER, 0, 6],
      ['practice.reach', POWER, 100, 3],
      ['answer', 'mcv4u.first-principles.fxh', 120, 15],
      ['answer', 'mcv4u.first-principles.fxh', 121, 5],
    ]
    const r = ranked(new Counts(rows), report(rows), 'everyone')
    expect(r.dropOff.map((x) => [x.id, x.rate, x.base])).toEqual([
      [POWER, 0.8, 10],
      [FIRST, 0.25, 20],
    ])
    expect(r.abandoned.map((x) => [x.id, x.rate])).toEqual([[POWER, 0.5]])
    expect(r.lowAccuracy.map((x) => [x.id, x.rate, x.base])).toEqual([['mcv4u.first-principles.fxh', 0.25, 20]])
  })
})

describe('isReport', () => {
  it('accepts a report and refuses anything else', () => {
    expect(isReport(report([]))).toBe(true)
    expect(isReport({ ...report([]), v: 2 })).toBe(false)
    expect(isReport({ v: 1 })).toBe(false)
    expect(isReport(null)).toBe(false)
  })
})
