import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeAttempt, makeCourse, makeLesson, makeSession, makeState, makeUnit, makeVideo, sessionWith } from './fixtures'
import { emptySkill, recomputeSkills } from './mastery'
import {
  continueLesson,
  courseMastery,
  courseStarted,
  dailyActivity,
  dueSkills,
  finishedSessions,
  hasActivity,
  humanizeId,
  isLessonComplete,
  lessonStatus,
  mistakes,
  ontarioLevel,
  openMisconceptionCount,
  quizResult,
  sessionScorePct,
  sessionsFor,
  skillLevel,
  totals,
  unitMastery,
  upcomingReviews,
  weakSkills,
} from './selectors'
import type { MasteryLevel, ProgressState, SkillProgress } from './types'

const levels = (map: Record<string, MasteryLevel>): Record<string, SkillProgress> =>
  Object.fromEntries(Object.entries(map).map(([id, level]) => [id, { ...emptySkill(id), level }]))

/** Build a state whose skills are derived from the given history. */
function stateFrom(history: ReturnType<typeof sessionWith>[], over: Partial<ProgressState> = {}): ProgressState {
  const attempts = history.flatMap((h) => h.attempts).sort((a, b) => a.ts - b.ts)
  const sessions = history.map((h) => h.session)
  return makeState({ attempts, sessions, skills: recomputeSkills({ attempts, sessions }), ...over })
}

afterEach(() => {
  vi.useRealTimers()
})

describe('skillLevel', () => {
  it('defaults to not-started', () => {
    expect(skillLevel(makeState(), 'nope')).toBe('not-started')
    expect(skillLevel(makeState({ skills: levels({ S1: 'familiar' }) }), 'S1')).toBe('familiar')
  })
})

describe('lessonStatus', () => {
  const lesson = makeLesson('L1', ['S1', 'S2'])

  it('is empty for a new learner', () => {
    expect(lessonStatus(makeState(), lesson)).toEqual({
      videoPct: 0,
      videoCompleted: false,
      practiceBest: null,
      practiceStarted: false,
      level: 'not-started',
      points: 0,
      proficientOrHigher: 0,
      totalSkills: 2,
      pct: 0,
    })
  })

  it('level is the lowest across skills; points the average', () => {
    const s = makeState({ skills: levels({ S1: 'mastered', S2: 'familiar' }) })
    expect(lessonStatus(s, lesson)).toMatchObject({ level: 'familiar', points: 75 })
  })

  it('a lesson without skills is not-started with 0 points', () => {
    const s = makeState({ skills: levels({ S1: 'mastered' }) })
    expect(lessonStatus(s, makeLesson('L9', []))).toMatchObject({ level: 'not-started', points: 0 })
  })

  it('reports video progress, capped and 100 when completed', () => {
    const watching = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', maxWatchedSec: 45, durationSec: 100 }) } })
    expect(lessonStatus(watching, lesson)).toMatchObject({ videoPct: 45, videoCompleted: false })
    const done = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', maxWatchedSec: 91, durationSec: 100, completed: true }) } })
    expect(lessonStatus(done, lesson)).toMatchObject({ videoPct: 100, videoCompleted: true })
  })

  it('falls back to the lesson duration when the stored one is unknown', () => {
    const s = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', maxWatchedSec: 25, durationSec: 0 }) } })
    expect(lessonStatus(s, lesson).videoPct).toBe(25)
  })

  it('best practice score counts finished practice sessions only (old lesson quizzes are ignored)', () => {
    const s = stateFrom([
      sessionWith([{ correct: true }, { correct: false }], { start: 1_000 }),
      sessionWith([{ correct: true }, { correct: true }, { correct: true }, { correct: false }], { start: 2_000 }),
      sessionWith([{ correct: true }], { start: 3_000, finished: false }),
      sessionWith([{ correct: true }, { correct: false }], { mode: 'quiz', start: 4_000 }),
      sessionWith([{ correct: false }, { correct: false }], { mode: 'quiz', start: 5_000, lessonId: 'OTHER' }),
    ])
    expect(lessonStatus(s, lesson)).toMatchObject({ practiceBest: 75 })
    expect(lessonStatus(s, lesson)).not.toHaveProperty('quizBest')
  })

  it('practice counts as started once a set has an answer, finished or not (opening one or skill practice is not enough)', () => {
    const partWay = stateFrom([sessionWith([{ correct: false }], { finished: false })])
    expect(lessonStatus(partWay, lesson)).toMatchObject({ practiceBest: null, practiceStarted: true })

    const opened = makeState({ sessions: [makeSession({ lessonId: 'L1' })] })
    expect(lessonStatus(opened, lesson)).toMatchObject({ practiceBest: null, practiceStarted: false })

    const skillOnly = stateFrom([sessionWith([{ correct: true }], { finished: false, scope: { kind: 'skill', id: 'S1' } })])
    expect(lessonStatus(skillOnly, lesson).practiceStarted).toBe(false)
    const otherLesson = stateFrom([sessionWith([{ correct: true }], { finished: false, lessonId: 'L2' })])
    expect(lessonStatus(otherLesson, lesson).practiceStarted).toBe(false)

    const done = stateFrom([sessionWith([{ correct: true }])])
    expect(lessonStatus(done, lesson)).toMatchObject({ practiceBest: 100, practiceStarted: true })
  })
})

describe('unit and course mastery', () => {
  const ready = makeLesson('L1', ['S1', 'S2'])
  const alsoReady = makeLesson('L2', ['S2', 'S3'])
  const soon = makeLesson('L3', ['S4'], { status: 'coming-soon' })
  const unit = makeUnit('U1', [ready, alsoReady, soon])
  const course = makeCourse([unit, makeUnit('U2', [makeLesson('L4', ['S5'])])])

  it('counts each skill of ready lessons once', () => {
    const s = makeState({ skills: levels({ S1: 'mastered', S2: 'familiar', S4: 'mastered' }) })
    const summary = unitMastery(s, unit)
    expect(summary.totalSkills).toBe(3)
    expect(summary.counts).toEqual({ 'not-started': 1, attempted: 0, familiar: 1, proficient: 0, mastered: 1 })
    // "1 of 3 skills Proficient or higher"
    expect(summary.proficientOrHigher).toBe(1)
    expect(summary.pct).toBe(33)
  })

  it('course mastery spans every unit', () => {
    const s = makeState({ skills: levels({ S1: 'mastered', S2: 'mastered', S3: 'mastered', S5: 'proficient' }) })
    expect(courseMastery(s, course)).toMatchObject({ totalSkills: 4, proficientOrHigher: 4, pct: 100 })
    const some = makeState({ skills: levels({ S1: 'mastered', S2: 'familiar', S3: 'attempted', S5: 'proficient' }) })
    expect(courseMastery(some, course)).toMatchObject({ totalSkills: 4, proficientOrHigher: 2, pct: 50 })
  })

  it('is 0 % when nothing is ready', () => {
    expect(unitMastery(makeState(), makeUnit('U', [soon]))).toMatchObject({ pct: 0, totalSkills: 0 })
  })
})

describe('mistakes', () => {
  const s = makeState({
    attempts: [
      makeAttempt({ ts: 1, correct: false, lessonId: 'L1', skillId: 'S1' }),
      makeAttempt({ ts: 2, correct: true }),
      makeAttempt({ ts: 3, correct: false, lessonId: 'L2', skillId: 'S2' }),
      makeAttempt({ ts: 4, correct: false, lessonId: 'L1', skillId: 'S3' }),
    ],
  })

  it('returns wrong attempts newest first', () => {
    expect(mistakes(s).map((a) => a.ts)).toEqual([4, 3, 1])
  })

  it('filters by lesson, skill and limit', () => {
    expect(mistakes(s, { lessonId: 'L1' }).map((a) => a.ts)).toEqual([4, 1])
    expect(mistakes(s, { skillId: 'S2' }).map((a) => a.ts)).toEqual([3])
    expect(mistakes(s, { limit: 1 }).map((a) => a.ts)).toEqual([4])
  })
})

describe('weakSkills', () => {
  it('uses the last 10 attempts for accuracy and labels misconceptions', () => {
    // 10 old wrong answers, then 10 right ones: recent accuracy 100 %, so not weak
    const recovered = sessionWith(
      Array.from({ length: 20 }, (_, i) => ({ correct: i >= 10 })),
      { start: 1_000 },
    )
    const struggling = sessionWith(
      [
        { skillId: 'S2', correct: false, misconceptionId: 'forgot-chain-rule' },
        { skillId: 'S2', correct: false, misconceptionId: 'forgot-chain-rule' },
        { skillId: 'S2', correct: false, misconceptionId: 'sign-slip' },
        { skillId: 'S2', correct: true },
      ],
      { start: 50_000, lessonId: 'L2' },
    )
    const s = stateFrom([recovered, struggling])
    const weak = weakSkills(s)
    expect(weak).toHaveLength(1)
    expect(weak[0]).toMatchObject({ skillId: 'S2', lessonId: 'L2', accuracy: 0.25, wrong: 3 })
    expect(weak[0].topMisconceptions).toEqual([
      { id: 'forgot-chain-rule', label: 'Label for forgot-chain-rule', count: 2 },
      { id: 'sign-slip', label: 'Label for sign-slip', count: 1 },
    ])
  })

  it('an open misconception keeps a skill on the list even with good accuracy', () => {
    const h = sessionWith([{ correct: false, misconceptionId: 'm1' }, ...Array.from({ length: 9 }, () => ({ correct: true }))])
    const weak = weakSkills(stateFrom([h]))
    expect(weak.map((w) => w.skillId)).toEqual(['S1'])
    expect(weak[0].accuracy).toBeCloseTo(0.9)
  })

  it('sorts worst first and respects the limit', () => {
    const h = sessionWith([
      { skillId: 'A', correct: false },
      { skillId: 'A', correct: true },
      { skillId: 'B', correct: false },
      { skillId: 'B', correct: false },
      { skillId: 'C', correct: true },
    ])
    const s = stateFrom([h])
    expect(weakSkills(s).map((w) => w.skillId)).toEqual(['B', 'A'])
    expect(weakSkills(s, 1).map((w) => w.skillId)).toEqual(['B'])
  })

  it('falls back to a readable label when none was stored', () => {
    const a = makeAttempt({ correct: false, misconceptionId: 'dropped-the-exponent' })
    a.parts[0].misconceptionLabel = undefined
    const s = makeState({ attempts: [a], skills: recomputeSkills({ attempts: [a], sessions: [] }) })
    expect(weakSkills(s)[0].topMisconceptions[0].label).toBe('Dropped the exponent')
    expect(humanizeId('a.b_c')).toBe('A b c')
  })
})

describe('sessions', () => {
  it('sessionsFor filters by lesson and mode, newest first', () => {
    const s = makeState({
      sessions: [
        makeSession({ id: 'p1', startedAt: 1, mode: 'practice' }),
        makeSession({ id: 'q1', startedAt: 2, mode: 'quiz' }),
        makeSession({ id: 'p2', startedAt: 3, mode: 'practice' }),
        makeSession({ id: 'x', startedAt: 4, mode: 'practice', lessonId: 'L2' }),
      ],
    })
    expect(sessionsFor(s, 'L1').map((x) => x.id)).toEqual(['p2', 'q1', 'p1'])
    expect(sessionsFor(s, 'L1', 'practice').map((x) => x.id)).toEqual(['p2', 'p1'])
  })

  it('finishedSessions skips unfinished ones', () => {
    const s = makeState({
      sessions: [makeSession({ id: 'a', startedAt: 1, finishedAt: 5, mode: 'quiz' }), makeSession({ id: 'b', startedAt: 2, mode: 'quiz' })],
    })
    expect(finishedSessions(s, 'quiz').map((x) => x.id)).toEqual(['a'])
  })
})

describe('continueLesson', () => {
  const l1 = makeLesson('L1', ['S1'])
  const l2 = makeLesson('L2', ['S2'])
  const l3 = makeLesson('L3', ['S3'])
  const soon = makeLesson('L0', [], { status: 'coming-soon' })
  const course = makeCourse([makeUnit('U1', [soon, l1, l2]), makeUnit('U2', [l3])])

  const complete = (lessonId: string, start: number): Partial<ProgressState> => ({
    videos: { [lessonId]: makeVideo({ lessonId, completed: true, maxWatchedSec: 100, updatedAt: start }) },
    sessions: [
      makeSession({ lessonId, mode: 'practice', startedAt: start, finishedAt: start + 1 }),
      makeSession({ lessonId, mode: 'quiz', startedAt: start + 2, finishedAt: start + 3 }),
    ],
  })

  it('starts at the first ready lesson', () => {
    expect(continueLesson(makeState(), course)?.id).toBe('L1')
  })

  it('prefers the most recently touched unfinished lesson', () => {
    const s = makeState({ videos: { L3: makeVideo({ lessonId: 'L3', maxWatchedSec: 10, updatedAt: 9_000 }) } })
    expect(continueLesson(s, course)?.id).toBe('L3')
  })

  it('moves on when the recent lesson is complete', () => {
    const c = complete('L1', 100)
    const s = makeState(c)
    expect(isLessonComplete(s, l1)).toBe(true)
    expect(continueLesson(s, course)?.id).toBe('L2')
  })

  it('returns null when every ready lesson is complete', () => {
    const parts = [complete('L1', 100), complete('L2', 200), complete('L3', 300)]
    const s = makeState({
      videos: Object.assign({}, ...parts.map((p) => p.videos)),
      sessions: parts.flatMap((p) => p.sessions ?? []),
    })
    expect(continueLesson(s, course)).toBeNull()
  })
})

describe('totals', () => {
  it('sums questions, minutes and counts the day streak', () => {
    vi.useFakeTimers()
    const today = new Date(2026, 10, 4, 15, 0, 0)
    vi.setSystemTime(today)
    const day = (offset: number, hour = 12) => new Date(2026, 10, 4 + offset, hour).getTime()
    const attempts = [
      makeAttempt({ ts: day(-5), timeSec: 60 }), // breaks the streak (gap at -4)
      makeAttempt({ ts: day(-3), timeSec: 60, correct: false }),
      makeAttempt({ ts: day(-2, 23), timeSec: 30 }),
      makeAttempt({ ts: day(-1, 0), timeSec: 30 }),
    ]
    const s = makeState({
      attempts,
      skills: recomputeSkills({ attempts, sessions: [] }),
      videos: { L1: makeVideo({ lessonId: 'L1', watchedSec: 600, updatedAt: day(0, 9) }) },
    })
    expect(totals(s)).toEqual({ questions: 4, correct: 3, minutesWatched: 10, minutesPracticed: 3, streakDays: 4 })
  })

  it('a streak can end yesterday, but not the day before', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 4, 8))
    const yesterday = makeState({ attempts: [makeAttempt({ ts: new Date(2026, 10, 3, 20).getTime() })] })
    expect(totals(yesterday).streakDays).toBe(1)
    const older = makeState({ attempts: [makeAttempt({ ts: new Date(2026, 10, 2, 20).getTime() })] })
    expect(totals(older).streakDays).toBe(0)
  })

  it('is all zeros for a new learner', () => {
    expect(totals(makeState())).toEqual({ questions: 0, correct: 0, minutesWatched: 0, minutesPracticed: 0, streakDays: 0 })
  })
})

describe('activity helpers', () => {
  it('dailyActivity groups by local day', () => {
    const t = new Date(2026, 10, 4, 10).getTime()
    const s = makeState({
      attempts: [makeAttempt({ ts: t }), makeAttempt({ ts: t + 1000 })],
      videos: { L1: makeVideo({ lessonId: 'L1', watchedSec: 30, updatedAt: t }) },
    })
    expect(dailyActivity(s).get('2026-11-04')).toEqual({ questions: 2, blank: 0, videos: 1 })
  })

  it('dailyActivity answers agree with totals: a question left blank keeps the day active but is not answered', () => {
    const t = new Date(2026, 10, 4, 10).getTime()
    const noAnswer = { partId: 'a', promptSnapshot: '', correct: false, response: null, responseLatex: '', correctLatex: '2x' }
    // "Show me how" on one question, a wrong answer on the next; the next day only a reveal
    const attempts = [
      makeAttempt({ ts: t, correct: false, parts: [{ ...noAnswer, generic: 'blank' }] }),
      makeAttempt({ ts: t + 1000, correct: false }),
      makeAttempt({ ts: t + 86_400_000, correct: false, parts: [noAnswer] }),
    ]
    const s = makeState({ attempts, skills: recomputeSkills({ attempts, sessions: [] }) })
    const days = dailyActivity(s)
    expect(days.get('2026-11-04')).toEqual({ questions: 1, blank: 1, videos: 0 })
    expect(days.get('2026-11-05')).toEqual({ questions: 0, blank: 1, videos: 0 })
    const answered = [...days.values()].reduce((n, d) => n + d.questions, 0)
    expect(answered).toBe(1)
    expect(totals(s).questions).toBe(answered)
  })

  it('courseStarted works with ids shaped like the real course', () => {
    const lesson = makeLesson('mcv4u.u2.power-rule', ['mcv4u.power-rule.basic'])
    const course = makeCourse([makeUnit('U2', [lesson])])
    const h = sessionWith([{ skillId: 'mcv4u.power-rule.basic', correct: true }], { lessonId: 'mcv4u.u2.power-rule' })
    expect(courseStarted(stateFrom([h]), course)).toBe(true)
  })

  it('hasActivity, openMisconceptionCount and courseStarted', () => {
    const empty = makeState()
    const course = makeCourse([makeUnit('U1', [makeLesson('L1', ['S1'])])])
    expect(hasActivity(empty)).toBe(false)
    expect(courseStarted(empty, course)).toBe(false)
    const h = sessionWith([{ correct: false, misconceptionId: 'm1' }])
    const s = stateFrom([h])
    expect(hasActivity(s)).toBe(true)
    expect(openMisconceptionCount(s)).toBe(1)
    expect(courseStarted(s, course)).toBe(true)
  })
})

describe('quiz marks and Ontario levels', () => {
  it('ontarioLevel uses the Growing Success bands on the shown (rounded) percentage', () => {
    const cases: [number, string][] = [
      [0, 'R'],
      [49, 'R'],
      [49.4, 'R'],
      [49.5, '1'],
      [50, '1'],
      [59, '1'],
      [60, '2'],
      [69, '2'],
      [70, '3'],
      [79, '3'],
      [79.6, '4'],
      [80, '4'],
      [100, '4'],
    ]
    for (const [pct, level] of cases) expect([pct, ontarioLevel(pct)]).toEqual([pct, level])
  })

  it('sessionScorePct scores by marks when a quiz has them', () => {
    const plain = makeSession({ mode: 'quiz', finishedAt: 9, total: 4, correct: 3 })
    expect(sessionScorePct(plain)).toBe(75)
    expect(sessionScorePct({ ...plain, marks: { earned: 13, possible: 20, byCategory: {} } })).toBe(65)
    expect(sessionScorePct({ ...plain, marks: { earned: 0, possible: 0, byCategory: {} } })).toBe(75)
    expect(sessionScorePct(makeSession({ total: 0 }))).toBeNull()
  })

  it('sessionScorePct counts a practice set redeemed by the bonus question as perfect', () => {
    const redeemed = makeSession({ mode: 'practice', finishedAt: 9, total: 9, correct: 8, bonusRedeemed: true })
    expect(sessionScorePct(redeemed)).toBe(100)
    expect(sessionScorePct({ ...redeemed, bonusRedeemed: undefined })).toBe(89)
  })

  it('quizResult gives marks, %, level and the category breakdown in K/U, App, Thinking, Comm order', () => {
    const s = makeSession({
      mode: 'quiz',
      finishedAt: 9,
      total: 8,
      correct: 6,
      marks: {
        earned: 15,
        possible: 20,
        byCategory: { COM: { earned: 2, possible: 4 }, KU: { earned: 7, possible: 7 }, APP: { earned: 4, possible: 5 }, TH: { earned: 2, possible: 4 } },
      },
    })
    expect(quizResult(s)).toEqual({
      earned: 15,
      possible: 20,
      pct: 75,
      level: '3',
      byMarks: true,
      categories: [
        { category: 'KU', earned: 7, possible: 7, pct: 100, level: '4' },
        { category: 'APP', earned: 4, possible: 5, pct: 80, level: '4' },
        { category: 'TH', earned: 2, possible: 4, pct: 50, level: '1' },
        { category: 'COM', earned: 2, possible: 4, pct: 50, level: '1' },
      ],
      parts: [],
    })
  })

  it('quizResult falls back to questions right for quizzes saved without marks', () => {
    expect(quizResult(makeSession({ mode: 'quiz', finishedAt: 9, total: 5, correct: 2 }))).toEqual({
      earned: 2,
      possible: 5,
      pct: 40,
      level: 'R',
      byMarks: false,
      categories: [],
      parts: [],
    })
    expect(quizResult(makeSession({ mode: 'quiz', finishedAt: 9 }))).toBeNull()
  })

  it('an old saved quiz is scored by marks when it has them, else by questions', () => {
    const byQuestions = sessionWith([{ correct: true }, { correct: false }], { mode: 'quiz', start: 1_000 })
    const byMarks = sessionWith([{ correct: true }, { correct: false }], {
      mode: 'quiz',
      start: 2_000,
      marks: { earned: 4, possible: 5, byCategory: {} },
    })
    expect(quizResult(byQuestions.session)?.pct).toBe(50)
    expect(quizResult(byMarks.session)?.pct).toBe(80)
  })
})

describe('spaced review selectors', () => {
  const DAY = 24 * 60 * 60 * 1000
  const sched = (id: string, stage: number, at: number): SkillProgress => ({ ...emptySkill(id), level: 'proficient', reviewStage: stage, nextReviewAt: at })

  it('dueSkills lists due skills, most overdue first, with the lesson of their latest attempt', () => {
    const s = makeState({
      attempts: [makeAttempt({ skillId: 'A', lessonId: 'mcv4u.u1.first-principles' }), makeAttempt({ skillId: 'B', lessonId: 'mcv4u.u2.power-rule' })],
      skills: { A: sched('A', 1, 5 * DAY), B: sched('B', 2, 3 * DAY), C: sched('C', 3, 9 * DAY), D: { ...emptySkill('D'), level: 'familiar' } },
    })
    expect(dueSkills(s, 6 * DAY)).toEqual([
      { skillId: 'B', lessonId: 'mcv4u.u2.power-rule', dueSince: 3 * DAY },
      { skillId: 'A', lessonId: 'mcv4u.u1.first-principles', dueSince: 5 * DAY },
    ])
    expect(dueSkills(s, 5 * DAY).map((d) => d.skillId)).toEqual(['B', 'A'])
    expect(dueSkills(s, 3 * DAY - 1)).toEqual([])
    expect(upcomingReviews(s, 6 * DAY)).toEqual([{ skillId: 'C', lessonId: null, dueAt: 9 * DAY, stage: 3 }])
  })

  it('a skill made proficient today is due tomorrow, not today', () => {
    const h = sessionWith([{ correct: true }, { correct: true }], { start: 10 * DAY })
    const s = stateFrom([h])
    const done = h.session.finishedAt as number
    expect(dueSkills(s, done + DAY - 1)).toEqual([])
    expect(dueSkills(s, done + DAY)).toEqual([{ skillId: 'S1', lessonId: 'L1', dueSince: done + DAY }])
  })
})
