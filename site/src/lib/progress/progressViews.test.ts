// WP4 selectors: the weekly streak and the activity log (no skills or challenges shown).
import { describe, expect, it } from 'vitest'
import { makeSession, makeState, makeVideo, sessionWith } from './fixtures'
import { recomputeSkills, replayProgress } from './mastery'
import { activityLog, activityTotals, assessmentHistory, changeDirection, practiceHistory, sessionTitle, shiftWeeks, weekStart, weeklyStreak } from './selectors'
import type { ProgressState, SessionRecord } from './types'

function stateFrom(history: ReturnType<typeof sessionWith>[], over: Partial<ProgressState> = {}): ProgressState {
  const attempts = history.flatMap((h) => h.attempts).sort((a, b) => a.ts - b.ts)
  const sessions = history.map((h) => h.session)
  return makeState({ attempts, sessions, skills: recomputeSkills({ attempts, sessions }), ...over })
}

const local = (y: number, m: number, d: number, h = 12, min = 0, sec = 0, ms = 0) => new Date(y, m - 1, d, h, min, sec, ms).getTime()

// ---------------------------------------------------------------------------

describe('the replay’s level changes (the engine’s own record, behind the weekly streak)', () => {
  const changes = (s: ProgressState, id: string) => replayProgress(s).changes.get(id) ?? []

  it('gives before → after for a finished session and nothing otherwise', () => {
    const practice = sessionWith([{ correct: true }, { correct: true }], { start: 1_000 })
    const test = sessionWith(
      [
        { skillId: 'S1', correct: true },
        { skillId: 'S2', correct: false },
      ],
      { mode: 'unit-test', variant: 'timed', scope: { kind: 'unit', id: 'U1' }, start: 2_000 },
    )
    const open = sessionWith([{ correct: true }], { start: 3_000, finished: false })
    const s = stateFrom([practice, test, open])
    expect(changes(s, test.session.id)).toEqual([
      { skillId: 'S1', before: 'proficient', after: 'mastered' },
      { skillId: 'S2', before: 'not-started', after: 'attempted' },
    ])
    expect(changes(s, open.session.id)).toEqual([])
    expect(changes(s, 'nope')).toEqual([])
    // not started → attempted (a wrong first answer) is not progress
    expect(changeDirection('not-started', 'attempted')).toBe('same')
    expect(changeDirection('not-started', 'familiar')).toBe('up')
    expect(changeDirection('familiar', 'attempted')).toBe('down')
  })

  it('reflects the latest state after a new session is added (an old saved challenge set still counts)', () => {
    const a = sessionWith([{ correct: true }, { correct: true }], { start: 1_000 })
    const s1 = stateFrom([a])
    expect(changes(s1, a.session.id)).toEqual([{ skillId: 'S1', before: 'not-started', after: 'proficient' }])
    const b = sessionWith([{ correct: false }, { correct: false }], { mode: 'challenge', start: 2_000 })
    const s2 = stateFrom([a, b])
    expect(changes(s2, b.session.id)).toEqual([{ skillId: 'S1', before: 'proficient', after: 'familiar' }])
  })
})

// ---------------------------------------------------------------------------
// Weekly streak
// ---------------------------------------------------------------------------

/** A practice set of two answers finished at `t` (right, or both wrong). */
function setAt(t: number, skillId: string, correct = true) {
  return sessionWith(
    [
      { skillId, correct },
      { skillId, correct },
    ],
    { start: t - 3 },
  )
}

describe('weekStart / shiftWeeks', () => {
  it('weeks start Monday 00:00 local time', () => {
    expect(weekStart(local(2026, 11, 4, 18))).toBe(local(2026, 11, 2, 0)) // Wednesday → Monday
    expect(weekStart(local(2026, 11, 2, 0))).toBe(local(2026, 11, 2, 0))
    expect(weekStart(local(2026, 11, 8, 23, 59, 59, 999))).toBe(local(2026, 11, 2, 0)) // Sunday night
    expect(weekStart(local(2026, 11, 9, 0))).toBe(local(2026, 11, 9, 0))
  })

  it('handles the DST change (Sunday Nov 1, 2026) by calendar days', () => {
    expect(weekStart(local(2026, 11, 1, 23, 30))).toBe(local(2026, 10, 26, 0))
    expect(shiftWeeks(local(2026, 10, 26, 0), 1)).toBe(local(2026, 11, 2, 0))
    expect(shiftWeeks(local(2026, 11, 2, 0), -1)).toBe(local(2026, 10, 26, 0))
  })
})

describe('weeklyStreak', () => {
  const now = local(2026, 11, 4, 18) // Wednesday

  it('is quiet (all zero) for a new learner', () => {
    expect(weeklyStreak(makeState(), now)).toEqual({ weeks: 0, best: 0, thisWeekDone: false, weekEndsAt: local(2026, 11, 8, 23, 59, 59, 999) })
  })

  it('counts this week once a practice set is finished', () => {
    expect(weeklyStreak(stateFrom([setAt(local(2026, 11, 3), 'A')]), now)).toMatchObject({ weeks: 1, best: 1, thisWeekDone: true })
  })

  it('a finished set counts whatever the score, even all wrong', () => {
    const wrong = setAt(local(2026, 11, 3), 'A', false)
    expect(weeklyStreak(stateFrom([wrong]), now)).toMatchObject({ weeks: 1, best: 1, thisWeekDone: true })
  })

  it('a review set, a unit test (timed or untimed) and the exam each count', () => {
    const t = local(2026, 11, 3)
    const review = sessionWith([{ correct: true }], { mode: 'review', start: t })
    const timed = sessionWith([{ correct: false }], { mode: 'unit-test', variant: 'timed', scope: { kind: 'unit', id: 'U1' }, start: t })
    const untimed = sessionWith([{ correct: true }], { mode: 'unit-test', variant: 'untimed', scope: { kind: 'unit', id: 'U1' }, start: t })
    const exam = sessionWith([{ correct: true }], { mode: 'exam', scope: { kind: 'course', id: 'C1' }, start: t })
    for (const done of [review, timed, untimed, exam]) expect(weeklyStreak(stateFrom([done]), now), done.session.mode).toMatchObject({ weeks: 1, thisWeekDone: true })
  })

  it('a set left part-way, a page only opened and a video do not count', () => {
    const t = local(2026, 11, 3)
    const partWay = sessionWith([{ correct: true }], { start: t, finished: false })
    const opened = makeSession({ startedAt: t, finishedAt: null })
    const video = makeVideo({ lessonId: 'L1', maxWatchedSec: 100, watchedSec: 100, completed: true, updatedAt: t })
    const s = stateFrom([partWay], { sessions: [partWay.session, opened], videos: { L1: video } })
    expect(weeklyStreak(s, now)).toMatchObject({ weeks: 0, best: 0, thisWeekDone: false })
  })

  it('the current, not-yet-done week does not break the streak', () => {
    const s = stateFrom([setAt(local(2026, 10, 20), 'A'), setAt(local(2026, 10, 28), 'B')])
    expect(weeklyStreak(s, now)).toMatchObject({ weeks: 2, best: 2, thisWeekDone: false })
  })

  it('Sunday 23:59:59 and Monday 00:00 across the DST change are consecutive weeks', () => {
    const s = stateFrom([setAt(local(2026, 11, 1, 23, 59, 59), 'A'), setAt(local(2026, 11, 2, 0, 0, 0, 10), 'B')])
    expect(weeklyStreak(s, now)).toMatchObject({ weeks: 2, best: 2, thisWeekDone: true })
  })

  it('a missed week resets it quietly; best is kept', () => {
    const s = stateFrom([setAt(local(2026, 10, 7), 'A'), setAt(local(2026, 10, 14), 'B'), setAt(local(2026, 10, 21), 'C')])
    expect(weeklyStreak(s, now)).toMatchObject({ weeks: 0, best: 3, thisWeekDone: false })
  })

  it('practicing the same lesson again counts again: it is the finishing that counts, not a level', () => {
    const first = setAt(local(2026, 10, 28), 'A')
    const again = setAt(local(2026, 11, 3), 'A')
    expect(weeklyStreak(stateFrom([first, again]), now)).toMatchObject({ weeks: 2, thisWeekDone: true })
  })

  it('keeps the weeks of folded-away history (baseline.ups)', () => {
    const s = makeState({ baseline: { at: local(2026, 11, 2, 10), skills: {}, ups: [local(2026, 10, 27, 9), local(2026, 11, 2, 9)] } })
    expect(weeklyStreak(s, now)).toMatchObject({ weeks: 2, best: 2, thisWeekDone: true })
  })
})

// ---------------------------------------------------------------------------
// Activity log
// ---------------------------------------------------------------------------

describe('activityLog', () => {
  const practice = sessionWith([{ correct: true }, { correct: true }, { correct: false }], { start: local(2026, 11, 2, 9) })
  const unitTest = sessionWith(
    [
      { skillId: 'S1', correct: true },
      { skillId: 'S2', correct: true },
    ],
    {
      mode: 'unit-test',
      variant: 'timed',
      scope: { kind: 'unit', id: 'mcv4u.u1' },
      start: local(2026, 11, 3, 16),
      marks: { earned: 16, possible: 20, byCategory: {} },
    },
  )
  const halfway = sessionWith([{ skillId: 'S3', correct: false }], { start: local(2026, 11, 4, 8), finished: false, total: 10 })
  const empty = makeSession({ startedAt: local(2026, 11, 4, 9), finishedAt: local(2026, 11, 4, 9, 1) })
  const oldQuiz = sessionWith([{ correct: true }], { mode: 'quiz', start: local(2026, 9, 1) })
  // saved by the removed mastery challenge: its answers count, but it has no row
  const challenge = sessionWith([{ skillId: 'S1', correct: true }], { mode: 'challenge', start: local(2026, 11, 3, 10) })
  const s = stateFrom([practice, unitTest, halfway, oldQuiz, challenge], {
    sessions: [practice.session, unitTest.session, halfway.session, empty, oldQuiz.session, challenge.session],
    videos: {
      L1: makeVideo({ lessonId: 'L1', watchedSec: 380, maxWatchedSec: 90, durationSec: 100, completed: true, updatedAt: local(2026, 11, 1, 20) }),
      L2: makeVideo({ lessonId: 'L2', watchedSec: 30, updatedAt: local(2026, 11, 1, 21) }),
    },
  })
  const names = {
    lesson: (id: string) => `Lesson ${id}`,
    unit: (id: string) => (id === 'mcv4u.u1' ? 'Derivatives' : id),
    href: (row: { type: string }) => (row.type === 'unit-test' ? '/test/mcv4u.u1' : undefined),
  }

  it('lists real activity newest first; opening a page (no answers) adds nothing, nor does an old mastery challenge', () => {
    const rows = activityLog(s, {}, names)
    expect(rows.map((r) => r.type)).toEqual(['practice', 'unit-test', 'practice', 'video', 'quiz'])
    expect(rows.some((r) => r.sessionId === challenge.session.id)).toBe(false)
    expect(rows.some((r) => r.sessionId === empty.id)).toBe(false)
    expect(rows.some((r) => r.lessonId === 'L2')).toBe(false) // under a minute of video
  })

  it('describes a finished unit test with its marks and Ontario level, never skill levels', () => {
    const row = activityLog(s, { types: ['unit-test'] }, names)[0]
    expect(row).toMatchObject({
      title: 'Unit test · Derivatives',
      href: '/test/mcv4u.u1',
      finished: true,
      score: { correct: 2, total: 2, pct: 80, marks: { earned: 16, possible: 20 }, level: '4' },
    })
    expect(row).not.toHaveProperty('levels')
    expect(row.detail).toBe('16/20 marks · Level 4 · 1 min')
  })

  it('labels practice, unfinished practice, videos and old lesson quizzes', () => {
    const rows = activityLog(s, {}, names)
    expect(rows[0]).toMatchObject({ title: 'Practice · Lesson L1', finished: false })
    // scored on what was answered (1 of the planned 10)
    expect(rows[0].score).toMatchObject({ correct: 0, total: 1, pct: 0 })
    // under a minute in seconds, as Practice history says it (formatDuration), not "1 min"
    expect(rows[0].detail).toBe('Not finished · 0/1 · 30 s')
    expect(rows[2]).toMatchObject({ title: 'Practice · Lesson L1', finished: true })
    expect(rows[2].detail).toBe('2/3 · 2 min')
    expect(rows[3]).toMatchObject({ title: 'Watched 6 min of Lesson L1', detail: 'Video finished', seconds: 380 })
    expect(rows[4].title).toBe('Lesson quiz (old) · Lesson L1')
  })

  it('filters by type and date range', () => {
    expect(activityLog(s, { types: ['video'] }).map((r) => r.type)).toEqual(['video'])
    const thisWeek = activityLog(s, { from: local(2026, 11, 2, 0), to: local(2026, 11, 8, 23, 59, 59) })
    expect(thisWeek.map((r) => r.type)).toEqual(['practice', 'unit-test', 'practice'])
    expect(activityLog(s, { from: local(2026, 12, 1) })).toEqual([])
  })

  it('totals answering time and learning time', () => {
    const rows = activityLog(s, {})
    expect(activityTotals(rows)).toEqual({ practiceSec: 30 * 7, totalSec: 30 * 7 + 380 })
  })

  it('falls back to readable ids without a name resolver', () => {
    const row = activityLog(s, { types: ['unit-test'] })[0]
    expect(row.title).toBe('Unit test · U1')
    expect(row.href).toBeUndefined()
  })
})

describe('activityLog: a video played on several days', () => {
  const day = (d: number, h: number) => local(2026, 11, d, h)
  const s = makeState({
    videos: {
      L1: makeVideo({
        lessonId: 'L1',
        watchedSec: 900,
        maxWatchedSec: 600,
        durationSec: 600,
        completed: true,
        updatedAt: day(5, 18),
        days: { '2026-11-02': { at: day(2, 20), sec: 600 }, '2026-11-04': { at: day(4, 7), sec: 20 }, '2026-11-05': { at: day(5, 18), sec: 280 } },
      }),
    },
  })
  const names = { lesson: (id: string) => `Lesson ${id}` }

  it('gives one row per day it was played, each with that day’s time; only the latest says how far it got', () => {
    const rows = activityLog(s, {}, names)
    expect(rows.map((r) => ({ id: r.id, ts: r.ts, title: r.title, detail: r.detail, seconds: r.seconds, finished: r.finished }))).toEqual([
      { id: 'video:L1:2026-11-05', ts: day(5, 18), title: 'Watched 5 min of Lesson L1', detail: 'Video finished', seconds: 280, finished: true },
      { id: 'video:L1:2026-11-04', ts: day(4, 7), title: 'Watched < 1 min of Lesson L1', detail: '', seconds: 20, finished: false },
      { id: 'video:L1:2026-11-02', ts: day(2, 20), title: 'Watched 10 min of Lesson L1', detail: '', seconds: 600, finished: false },
    ])
    // the minutes add up to the time watched, never counted twice
    expect(activityTotals(rows)).toEqual({ practiceSec: 0, totalSec: 900 })
  })

  it('filters each day by its own time', () => {
    expect(activityLog(s, { from: day(3, 0), to: day(4, 23) }).map((r) => r.id)).toEqual(['video:L1:2026-11-04'])
  })

  it('a video under a minute in all is still left out, whatever its days', () => {
    const short = makeState({ videos: { L2: makeVideo({ lessonId: 'L2', watchedSec: 50, updatedAt: day(5, 9), days: { '2026-11-04': { at: day(4, 9), sec: 25 }, '2026-11-05': { at: day(5, 9), sec: 25 } } }) } })
    expect(activityLog(short)).toEqual([])
  })
})

describe('session titles and history lists', () => {
  const t = (over: Partial<SessionRecord>) => sessionTitle(makeSession(over), { lesson: () => 'The Power Rule', course: () => 'Calculus & Vectors' })
  it('names each kind of session, without skills or challenges', () => {
    expect(t({})).toBe('Practice · The Power Rule')
    // a short set saved by the removed per-topic practice reads as its lesson's practice
    expect(t({ scope: { kind: 'skill', id: 'x' } })).toBe('Practice · The Power Rule')
    expect(t({ mode: 'review', lessonId: null })).toBe('Review · Mixed')
    expect(t({ mode: 'unit-test', variant: 'untimed', lessonId: null, scope: { kind: 'unit', id: 'mcv4u.u1' } })).toBe('Unit test (untimed) · U1')
    // the exam by its own name when the UI gives one (owner, Nov 28), else by the course it covered
    const exam = makeSession({ mode: 'exam', lessonId: null, scope: { kind: 'course', id: 'mcv4u' } })
    const examNames: Parameters<typeof sessionTitle>[1] = { course: () => 'Calculus & Vectors', exam: (id) => (id === 'mcv4u' ? 'Calculus Final Exam' : 'Wrong course') }
    expect(sessionTitle(exam, examNames)).toBe('Calculus Final Exam')
    expect(t({ mode: 'exam', lessonId: null, scope: { kind: 'course', id: 'mcv4u' } })).toBe('Final exam · Calculus & Vectors')
    expect(t({ mode: 'challenge', lessonId: null })).toBe('Mixed practice')
    expect(t({ mode: 'quiz' })).toBe('Lesson quiz (old) · The Power Rule')
  })

  it('splits finished sessions into tests & exams and practice, leaving out old mastery challenges', () => {
    const sessions = [
      makeSession({ id: 'p', finishedAt: 5 }),
      makeSession({ id: 'r', mode: 'review', finishedAt: 6 }),
      makeSession({ id: 'u', mode: 'unit-test', finishedAt: 7, startedAt: 600 }),
      makeSession({ id: 'e', mode: 'exam', finishedAt: 8, startedAt: 700 }),
      makeSession({ id: 'c', mode: 'challenge', finishedAt: 9, startedAt: 800 }),
      makeSession({ id: 'q', mode: 'quiz', finishedAt: 4, startedAt: 400 }),
      makeSession({ id: 'open', mode: 'unit-test' }),
    ]
    const s = makeState({ sessions })
    expect(assessmentHistory(s).map((x) => x.id)).toEqual(['e', 'u', 'q'])
    expect(practiceHistory(s).map((x) => x.id).sort()).toEqual(['p', 'r'])
  })
})
