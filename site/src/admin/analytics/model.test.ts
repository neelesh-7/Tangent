/**
 * The analytics model against the bundled course and seeded fixture counts (no real data): filters
 * and presets, unit grouping from the course (not from ids), lessons, tests, answers added up by
 * lesson and by mode, mistakes, review, page names, the journey, ranked lists and how hidden
 * spreads come through. Nothing the dashboard names may be a question generator, a mastery level or
 * a retired practice mode.
 */
import { describe, expect, it } from 'vitest'
import { BANDS, PAGE_KINDS, SERIES, levelOfBand, type AnalyticsReport, type StatRow } from '../../lib/stats/contract'
import {
  Counts,
  HIDDEN_BUCKET,
  MODE_LABELS,
  NOT_IN_BUILD,
  answerStats,
  answerTotals,
  blankAnswers,
  decodeAnswer,
  examStats,
  filtersQuery,
  humanize,
  isReport,
  journey,
  kReach,
  keyed,
  lessonFromRoute,
  lessonGroups,
  lessonOfGenerator,
  lessonStats,
  mistakeAccounts,
  mistakeLabel,
  mistakeRows,
  outline,
  pageLabel,
  parseFilters,
  presetRange,
  ranked,
  reviewStats,
  secPerAnswer,
  shortId,
  spreadOf,
  testUnitIds,
  unitTestStats,
  visitorMix,
} from './model'

const TODAY = '2026-11-17'
const POWER = 'mcv4u.u2.power-rule'
const FIRST = 'mcv4u.u1.first-principles'
const FUTURE = 'mcv4u.u9.a-lesson-from-later'
/** two question generators of the first lesson, and one this build doesn't know */
const FXH = 'mcv4u.first-principles.fxh'
const POLY = 'mcv4u.first-principles.poly-derivative'
const GONE = 'mcv4u.gone.old-generator'
/** words the dashboard never shows */
const RETIRED_WORDS = /skill|mastery|challenge|proficient|familiar|mastered/i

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

  it('knows the lesson of each question generator', () => {
    expect(lessonOfGenerator(FXH)).toBe(FIRST)
    expect(lessonOfGenerator(POLY)).toBe(FIRST)
    expect(lessonOfGenerator(GONE)).toBeNull()
    // every one belongs to a published lesson
    for (const lessonId of outline().generatorLessons.values()) expect(outline().lessons.has(lessonId)).toBe(true)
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

describe('answers and mistakes', () => {
  it('decodes answer buckets', () => {
    expect(decodeAnswer(121)).toEqual({ mode: 1, difficulty: 2, correct: true })
    expect(decodeAnswer(730)).toEqual({ mode: 7, difficulty: 3, correct: false })
  })

  it('adds first tries up by lesson: by difficulty and by mode, time, hints and blanks', () => {
    const rows: StatRow[] = [
      ['answer', FXH, 121, 6],
      ['answer', FXH, 120, 4],
      ['answer', FXH, 611, 2],
      ['answer', POLY, 131, 1],
      ['answer.sec', FXH, 1, 120],
      ['answer.sec', POLY, 6, 40],
      ['hint', FXH, 0, 3],
      ['blank', FXH, 1, 1],
      ['blank', POLY, 6, 2],
      ['answer', GONE, 111, 1],
    ]
    const byLesson = answerStats(new Counts(rows), (id) => lessonOfGenerator(id))
    // a generator this build doesn't know is in no lesson
    expect([...byLesson.keys()]).toEqual([FIRST])
    const a = byLesson.get(FIRST)
    expect(a).toEqual({
      all: { n: 13, correct: 9 },
      byDifficulty: [
        { n: 2, correct: 2 },
        { n: 10, correct: 6 },
        { n: 1, correct: 1 },
      ],
      byMode: { 1: { n: 11, correct: 7 }, 6: { n: 2, correct: 2 } },
      secByMode: { 1: 120, 6: 40 },
      hints: 3,
      blanksByMode: { 1: 1, 6: 2 },
      retired: 0,
    })
    expect(secPerAnswer(a!)).toBeCloseTo(160 / 13)
    expect(blankAnswers(a!)).toBe(3)
    // the whole site: every generator, the unknown one too
    expect(answerTotals(new Counts(rows)).all).toEqual({ n: 14, correct: 10 })
    expect(answerTotals(new Counts(rows), (id) => id === POLY).all).toEqual({ n: 1, correct: 1 })
    expect(answerTotals(new Counts([])).all).toEqual({ n: 0, correct: 0 })
    expect(secPerAnswer(answerTotals(new Counts([])))).toBeNull()
  })

  it('counts the retired practice modes as practice', () => {
    // mode 2 was one generator's practice, mode 4 the course-wide challenge
    const rows: StatRow[] = [
      ['answer', FXH, 121, 5],
      ['answer', FXH, 221, 3],
      ['answer', FXH, 420, 2],
      ['answer.sec', FXH, 2, 30],
      ['answer.sec', FXH, 4, 20],
      ['blank', FXH, 4, 1],
    ]
    const a = answerTotals(new Counts(rows))
    expect(a.byMode).toEqual({ 1: { n: 10, correct: 8 } })
    expect(a.secByMode).toEqual({ 1: 50 })
    expect(a.blanksByMode).toEqual({ 1: 1 })
    expect(a.retired).toBe(5)
    // the modes the dashboard lists are the ones the site has now
    expect(Object.values(MODE_LABELS)).toEqual(['Practice', 'Review', 'Untimed test', 'Unit test', 'Exam'])
  })

  it('labels mistakes from the bundled generators, or in words, with the lesson they came from', () => {
    expect(mistakeLabel(FXH, 'binomial-square')).not.toBe(humanize('binomial-square'))
    expect(mistakeLabel(FXH, 'binomial-square').length).toBeGreaterThan(3)
    expect(mistakeLabel(GONE, 'forgot-the-inside')).toBe('Forgot the inside')
    const rows: StatRow[] = [
      ['mistake', `${FXH}:binomial-square`, 0, 4],
      ['mistake', `${FXH}:f-plus-h`, 0, 9],
      ['mistake', `${GONE}:forgot-the-inside`, 0, 2],
    ]
    const label = (g: string, m: string) => `${g}|${m}`
    const lessonName = '1. The Derivative from First Principles'
    expect(mistakeRows(new Counts(rows), report(rows), 'everyone', { label })).toEqual([
      { key: `${FXH}:f-plus-h`, lessonId: FIRST, lessonName, label: `${FXH}|f-plus-h`, times: 9, accounts: null, atLeast: false },
      { key: `${FXH}:binomial-square`, lessonId: FIRST, lessonName, label: `${FXH}|binomial-square`, times: 4, accounts: null, atLeast: false },
      { key: `${GONE}:forgot-the-inside`, lessonId: null, lessonName: NOT_IN_BUILD, label: `${GONE}|forgot-the-inside`, times: 2, accounts: null, atLeast: false },
    ])
    const f = mistakeRows(new Counts([]), report([], { mistakes: [[`${FXH}:f-plus-h`, 12, 5]] }), 'accounts', { label })
    expect(f).toEqual([{ key: `${FXH}:f-plus-h`, lessonId: FIRST, lessonName, label: `${FXH}|f-plus-h`, times: 12, accounts: 5, atLeast: false }])
    expect(mistakeAccounts(f[0])).toBe('5 accounts')
    expect(mistakeAccounts({ ...f[0], accounts: 1 })).toBe('1 account')
    expect(mistakeAccounts(mistakeRows(new Counts(rows), report(rows), 'everyone', { label })[0])).toBeUndefined()
  })

  it('joins the same mistake from two generators of a lesson into one row', () => {
    const rows: StatRow[] = [
      ['mistake', `${FXH}:sign`, 0, 5],
      ['mistake', `${POLY}:sign-slip`, 0, 3],
      ['mistake', `${FXH}:other`, 0, 6],
    ]
    const label = (_g: string, m: string) => (m.startsWith('sign') ? 'Sign error' : 'Another mistake')
    expect(mistakeRows(new Counts(rows), report(rows), 'everyone', { label }).map((m) => [m.label, m.times, m.atLeast])).toEqual([
      ['Sign error', 8, false],
      ['Another mistake', 6, false],
    ])
    // account holders: an account can have made both, so only "at least" the larger count
    const r = report([], {
      mistakes: [
        [`${FXH}:sign`, 12, 5],
        [`${POLY}:sign-slip`, 4, 3],
      ],
    })
    const joined = mistakeRows(new Counts([]), r, 'accounts', { label })
    expect(joined).toEqual([expect.objectContaining({ key: `${FXH}:sign`, label: 'Sign error', times: 16, accounts: 5, atLeast: true })])
    expect(mistakeAccounts(joined[0])).toBe('at least 5 accounts')
  })

  it('labels only the mistakes it looks at, after keeping by lesson and cutting', () => {
    const rows: StatRow[] = [
      ...Array.from({ length: 300 }, (_, i): StatRow => ['mistake', `mcv4u.gone.gen-${i}:retired-${i}`, 0, 1000 - i]),
      ['mistake', `${FXH}:f-plus-h`, 0, 2],
      ['mistake', `${FXH}:binomial-square`, 0, 1],
    ]
    const labelled: string[] = []
    const label = (_g: string, m: string) => {
      labelled.push(m)
      return m
    }
    const kept = mistakeRows(new Counts(rows), report(rows), 'everyone', { label, limit: 1, keep: (lessonId) => lessonId === FIRST })
    expect(kept.map((m) => m.key)).toEqual([`${FXH}:f-plus-h`])
    expect(labelled).toEqual(['f-plus-h'])
    labelled.length = 0
    expect(mistakeRows(new Counts(rows), report(rows), 'everyone', { label, limit: 20 })).toHaveLength(20)
    expect(labelled).toHaveLength(20)
    // the lessons this build doesn't know are kept as null
    expect(mistakeRows(new Counts(rows), report(rows), 'everyone', { label, limit: 5, keep: (lessonId) => lessonId === null })).toHaveLength(5)
  })
})

describe('review', () => {
  it('sets and browsers started, how far, finished, scores and accounts', () => {
    const rows: StatRow[] = [
      ['review.start', 'mixed', 0, 9],
      ['review.start', POWER, 0, 3],
      ['review.reach', 'mixed', 0, 6],
      ['review.reach', 'mixed', 1, 5],
      ['review.reach', 'mixed', 2, 4],
      ['review.reach', 'mixed', 100, 3],
      ['review.reach', POWER, 0, 2],
      ['review.reach', POWER, 1, 1],
      ['review.reach', POWER, 100, 1],
      ['review.done', 'mixed', 80, 5],
      ['review.done', POWER, 90, 1],
    ]
    const r = report(rows, { review: [7, 5] })
    const s = reviewStats(new Counts(rows), r)
    expect(s).toMatchObject({ sets: 12, done: 6, started: 8, finished: 4, accounts: [7, 5] })
    // every review together, at least this far
    expect(s.reach).toEqual([
      { bucket: 0, value: 8 },
      { bucket: 1, value: 6 },
      { bucket: 2, value: 4 },
      { bucket: 100, value: 4 },
    ])
    // one lesson's 90s band holds 1: its spread is hidden, so the sum of every review is too
    expect(s.scores).toEqual(HIDDEN)
    const more: StatRow[] = [...rows.filter((x) => x[0] !== 'review.done'), ['review.done', 'mixed', 80, 5], ['review.done', POWER, 90, 6], ['review.done', POWER, 80, 5]]
    expect(reviewStats(new Counts(more), r).scores).toEqual({ bands: [0, 0, 0, 0, 10, 6, 0], levels: [0, 0, 0, 0, 16] })
  })
})

describe('page names', () => {
  it('never name a retired page or mode, and join kinds that share a name', () => {
    for (const kind of PAGE_KINDS) expect(pageLabel(kind), kind).not.toMatch(RETIRED_WORDS)
    for (const label of Object.values(MODE_LABELS)) expect(label).not.toMatch(RETIRED_WORDS)
    const rows: StatRow[] = [
      ['page', 'practice', 0, 10],
      ['page', 'skill-practice', 0, 4],
      ['page', 'challenge', 0, 2],
      ['page', 'home', 0, 12],
    ]
    expect(keyed(new Counts(rows), 'page', pageLabel)).toEqual([
      { key: 'practice', label: 'Practice', value: 14 },
      { key: 'home', label: 'Home', value: 12 },
      { key: 'challenge', label: 'Removed page', value: 2 },
    ])
  })
})

describe('spreads the server hid', () => {
  // what the server sends in place of a small spread: one row, bucket -1, n = how many were counted
  // in it
  const U1 = 'mcv4u.u1'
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
    ['review.done', 'mixed', 90, 6],
    ['review.done', POWER, -1, 3],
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

    // one lesson's review hidden: the sum of every review is too, the sets still counted
    expect(reviewStats(c, r)).toMatchObject({ done: 9, scores: HIDDEN })
    expect(reviewStats(new Counts(rows.filter((x) => x[1] !== POWER)), r).scores).toEqual({ bands: [0, 0, 0, 0, 0, 6, 0], levels: [0, 0, 0, 0, 6] })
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

  it('ranks lessons by drop-off, low accuracy and unfinished sets, from at least 5', () => {
    const rows: StatRow[] = [
      ['video.reach', POWER, 0, 10],
      ['video.reach', POWER, 90, 2],
      ['video.reach', FIRST, 0, 20],
      ['video.reach', FIRST, 90, 15],
      ['video.reach', 'mcv4u.u1.chain-rule', 0, 4], // too few to rank
      ['practice.reach', POWER, 0, 6],
      ['practice.reach', POWER, 100, 3],
      // the first lesson's questions: two generators added up, 20 first tries
      ['answer', FXH, 120, 10],
      ['answer', FXH, 121, 5],
      ['answer', POLY, 620, 5],
      // too few to rank (19)
      ['answer', 'mcv4u.power-rule.basic-polynomial', 121, 19],
    ]
    const r = ranked(new Counts(rows), report(rows), 'everyone')
    expect(r.dropOff.map((x) => [x.id, x.rate, x.base])).toEqual([
      [POWER, 0.8, 10],
      [FIRST, 0.25, 20],
    ])
    expect(r.abandoned.map((x) => [x.id, x.rate])).toEqual([[POWER, 0.5]])
    expect(r.lowAccuracy.map((x) => [x.id, x.name, x.rate, x.base])).toEqual([[FIRST, '1. The Derivative from First Principles', 0.25, 20]])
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
