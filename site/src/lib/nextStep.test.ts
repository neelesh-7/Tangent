import { beforeEach, describe, expect, it } from 'vitest'
import { clearAssessmentCache } from '../components/course/assessmentInfo'
import { mcv4u } from '../content/mcv4u/course'
import type { Course, Lesson, Unit } from '../content/types'
import { hasCourseActivity, isLessonDone, nextStep, practiceStepFor } from './nextStep'
import type { MasteryLevel, ProgressState, SessionRecord, SkillProgress, VideoProgress } from './progress/types'

// ---------------------------------------------------------------------------
// Builders (local, so the test doesn't depend on other packages' fixtures)
// ---------------------------------------------------------------------------

let n = 0
const id = (p: string) => `${p}-${++n}`

function lesson(lessonId: string, skills: string[], over: Partial<Lesson> = {}): Lesson {
  return {
    id: lessonId,
    slug: lessonId.toLowerCase(),
    title: `Title ${lessonId}`,
    summary: `Summary ${lessonId}`,
    status: 'ready',
    skills,
    video: { src: '/v.mp4', durationSec: 600, chapters: [] },
    practice: { targetMinutes: 20, items: skills.map((skillId) => ({ skillId, count: 3 })) },
    ...over,
  }
}

const soon = (lessonId: string): Lesson => ({ id: lessonId, slug: lessonId.toLowerCase(), title: `Soon ${lessonId}`, summary: '', status: 'coming-soon', skills: [] })

function unit(unitId: string, number: number, lessons: Lesson[]): Unit {
  return { id: unitId, slug: unitId.toLowerCase(), number, title: `Unit ${unitId}`, summary: '', lessons }
}

function course(units: Unit[]): Course {
  return { id: 'C', slug: 'c', code: 'C', title: 'Course', level: 'Grade 12', category: 'high-school', summary: '', status: 'ready', accent: 'indigo', units }
}

function state(over: Partial<ProgressState> = {}): ProgressState {
  return { schemaVersion: 1, deviceId: 'd', updatedAt: 0, videos: {}, attempts: [], sessions: [], skills: {}, ...over }
}

function video(lessonId: string, over: Partial<VideoProgress> = {}): Record<string, VideoProgress> {
  return { [lessonId]: { lessonId, maxWatchedSec: 0, watchedSec: 0, lastPositionSec: 0, durationSec: 600, completed: false, updatedAt: 1_000, ...over } }
}

function session(over: Partial<SessionRecord>): SessionRecord {
  // one answer id by default: a finished set always has answers (an answer-less session is "just opened")
  return { id: id('ses'), mode: 'practice', lessonId: null, startedAt: 1_000, finishedAt: 2_000, total: 10, correct: 10, attemptIds: [id('att')], ...over }
}

const practiced = (lessonId: string, correct = 10, at = 2_000) => session({ lessonId, correct, startedAt: at - 500, finishedAt: at })
const unitTest = (unitId: string, over: Partial<SessionRecord> = {}) => session({ mode: 'unit-test', scope: { kind: 'unit', id: unitId }, variant: 'timed', ...over })

function skill(skillId: string, level: MasteryLevel, over: Partial<SkillProgress> = {}): SkillProgress {
  return { skillId, level, correct: 1, total: 1, streak: 1, lastSeen: 1_000, misconceptions: {}, openMisconceptions: [], ...over }
}

// L1, L2 in U1 (plus one coming-soon); L3 in U2; U3 has only coming-soon lessons; U4 has none.
const L1 = lesson('L1', ['a', 'b'])
const L2 = lesson('L2', ['c'])
const L3 = lesson('L3', ['d', 'e'])
const U1 = unit('U1', 1, [L1, soon('S1'), L2])
const U2 = unit('U2', 2, [L3])
const U3 = unit('U3', 3, [soon('S2')])
const U4 = unit('U4', 4, [])
const C = course([U1, U2, U3, U4])

beforeEach(() => clearAssessmentCache())

describe('nextStep', () => {
  it('returns null for a brand-new visitor', () => {
    expect(nextStep(state(), C)).toBeNull()
    expect(nextStep(state(), C, { lessonId: 'L1' })).toBeNull()
    expect(nextStep(state(), mcv4u)).toBeNull()
    expect(hasCourseActivity(state(), C)).toBe(false)
  })

  it('returns null when the course has no ready lessons', () => {
    const empty = course([U3, U4])
    expect(nextStep(state({ videos: video('S2') }), empty)).toBeNull()
  })

  it('finishes a half-watched video first', () => {
    const s = state({ videos: video('L1', { maxWatchedSec: 360 }) })
    const step = nextStep(s, C)
    expect(step).toMatchObject({ kind: 'video', lessonId: 'L1', unitId: 'U1', href: '/course/c/u1/l1', action: 'Resume', meta: '4 min left' })
    expect(step?.label).toBe('Finish the video · Title L1')
  })

  it('goes to practice once the video is watched', () => {
    const s = state({ videos: video('L1', { maxWatchedSec: 600, completed: true }) })
    expect(nextStep(s, C)).toMatchObject({ kind: 'practice', lessonId: 'L1', href: '/practice/L1', label: 'Practice · Title L1', action: 'Start practice', meta: '6 questions · ~20 min' })
  })

  it('names the lesson page’s practice action in full: "Start practice", then "Try again"', () => {
    expect(practiceStepFor(state(), U1, L1)).toMatchObject({ kind: 'practice', short: 'Practice', href: '/practice/L1', action: 'Start practice' })
    expect(practiceStepFor(state({ sessions: [practiced('L1', 4)] }), U1, L1)).toMatchObject({ action: 'Try again', meta: 'Best 40% · aim for 70% on a new set' })
  })

  it('does not send someone back to the video once they have finished a practice set', () => {
    const s = state({ sessions: [practiced('L1', 4)] })
    const step = nextStep(s, C)
    expect(step).toMatchObject({ kind: 'practice', lessonId: 'L1', action: 'Try again' })
    expect(step?.meta).toContain('Best 40%')
  })

  it('moves on after a second set even if it is still under 70%', () => {
    const s = state({ sessions: [practiced('L1', 4), practiced('L1', 5, 3_000)] })
    expect(isLessonDone(s, L1)).toBe(true)
    expect(nextStep(s, C)).toMatchObject({ kind: 'lesson', lessonId: 'L2', label: 'Lesson 1.3 · Title L2', action: 'Go' })
  })

  it('treats a lesson as done without the video when practice is 70% or better', () => {
    const s = state({ sessions: [practiced('L1', 7)] })
    expect(isLessonDone(s, L1)).toBe(true)
    expect(nextStep(s, C)?.lessonId).toBe('L2')
  })

  it('ignores the short sets older versions saved with a narrower scope when deciding whether practice is done', () => {
    const s = state({ sessions: [session({ lessonId: 'L1', total: 4, correct: 4, scope: { kind: 'skill', id: 'a' } })] })
    expect(isLessonDone(s, L1)).toBe(false)
    expect(nextStep(s, C)).toMatchObject({ kind: 'video', lessonId: 'L1' })
  })

  it('recommends the unit test once every ready lesson in the unit is practiced', () => {
    const s = state({ sessions: [practiced('L1'), practiced('L2', 10, 3_000)] })
    const step = nextStep(s, C)
    expect(step).toMatchObject({ kind: 'unit-test', unitId: 'U1', href: '/test/U1', label: 'Unit 1 test', action: 'Start' })
    expect(step?.meta).toMatch(/questions/)
  })

  it('does not count the untimed practice version of the unit test', () => {
    const s = state({ sessions: [practiced('L1'), practiced('L2', 10, 3_000), unitTest('U1', { variant: 'untimed' })] })
    expect(nextStep(s, C)?.kind).toBe('unit-test')
  })

  it('moves to the next unit after the unit test', () => {
    const s = state({ sessions: [practiced('L1'), practiced('L2', 10, 3_000), unitTest('U1')] })
    expect(nextStep(s, C)).toMatchObject({ kind: 'lesson', lessonId: 'L3', unitId: 'U2', label: 'Lesson 2.1 · Title L3' })
  })

  it('keeps recommending the unit test (Retake) while the best timed attempt is under Level 3 (70 %)', () => {
    const marks = (pct: number) => ({ earned: pct, possible: 100, byCategory: {} })
    const base = [practiced('L1'), practiced('L2', 10, 3_000)]
    for (const pct of [20, 65, 69]) {
      const s = state({ sessions: [...base, unitTest('U1', { marks: marks(pct), finishedAt: 5_000 })] })
      const step = nextStep(s, C)
      expect(step, `${pct}%`).toMatchObject({ kind: 'unit-test', unitId: 'U1', action: 'Retake', href: '/test/U1' })
      expect(step?.meta).toContain(`Best ${pct}%`)
      expect(nextStep(s, C, { unitId: 'U1' })?.kind).toBe('unit-test')
    }
    // Level 3 → move on
    const passed = state({ sessions: [...base, unitTest('U1', { marks: marks(70), finishedAt: 5_000 })] })
    expect(nextStep(passed, C)).toMatchObject({ kind: 'lesson', lessonId: 'L3' })
    // the best attempt counts, not the latest
    const best = state({ sessions: [...base, unitTest('U1', { marks: marks(74), finishedAt: 5_000 })] })
    expect(nextStep(best, C)?.lessonId).toBe('L3')
    // two finished attempts under 70 %: move on, so one hard unit never blocks the course
    const twice = state({ sessions: [...base, unitTest('U1', { marks: marks(40), finishedAt: 5_000 }), unitTest('U1', { marks: marks(55), finishedAt: 6_000 })] })
    expect(nextStep(twice, C)).toMatchObject({ kind: 'lesson', lessonId: 'L3' })
  })

  it('after a unit test taken before any practice, starts again at the first lesson of the unit', () => {
    // the test's answers land in every lesson at once; they don't say where the learner is
    const t = unitTest('U1', { finishedAt: 5_000, attemptIds: ['t1', 't2'] })
    const attempt = (attemptId: string, lessonId: string, ts: number) => ({
      id: attemptId,
      ts,
      sessionId: t.id,
      mode: 'unit-test' as const,
      lessonId,
      skillId: lessonId === 'L1' ? 'a' : 'c',
      seed: 1,
      difficulty: 1 as const,
      correct: false,
      timeSec: 10,
      parts: [],
      stemSnapshot: '',
    })
    const s = state({ attempts: [attempt('t1', 'L1', 4_000), attempt('t2', 'L2', 4_001)], sessions: [{ ...t, marks: { earned: 0, possible: 10, byCategory: {} } }] })
    expect(nextStep(s, C, { unitId: 'U1' })).toMatchObject({ lessonId: 'L1' })
    expect(nextStep(s, C)).toMatchObject({ lessonId: 'L1' })
  })

  it('a page that was only opened, or a test whose Start was pressed, is not activity yet', () => {
    const opened = session({ lessonId: 'L1', finishedAt: null, attemptIds: [] })
    const started = unitTest('U1', { finishedAt: null, attemptIds: [], lessonId: null })
    for (const x of [opened, started]) {
      const s = state({ sessions: [x] })
      expect(hasCourseActivity(s, C)).toBe(false)
      expect(nextStep(s, C)).toBeNull()
    }
    expect(hasCourseActivity(state({ sessions: [session({ lessonId: 'L1', finishedAt: null })] }), C)).toBe(true)
  })

  it('goes back for a skipped lesson before the unit test', () => {
    // practiced L2 only: L1 (earlier in the unit) comes next, then the test
    const s = state({ sessions: [practiced('L2')] })
    expect(nextStep(s, C)).toMatchObject({ kind: 'lesson', lessonId: 'L1' })
  })

  it('recommends the course exam once every unit with ready lessons has a finished unit test', () => {
    const s = state({ sessions: [practiced('L1'), practiced('L2'), practiced('L3'), unitTest('U1'), unitTest('U2')] })
    expect(nextStep(s, C)).toMatchObject({ kind: 'exam', href: '/exam/C', label: 'Calculus Final Exam', short: 'Calculus Final Exam' })
  })

  it('skips units whose lessons are all coming soon (and units with no lessons)', () => {
    const s = state({ sessions: [practiced('L1'), practiced('L2'), practiced('L3'), unitTest('U1')] })
    expect(nextStep(s, C)).toMatchObject({ kind: 'unit-test', unitId: 'U2' })
  })

  it('returns null when everything is done, whatever the engine’s own records say', () => {
    const skills = { a: skill('a', 'familiar'), b: skill('b', 'familiar'), c: skill('c', 'proficient') }
    const s = state({ skills, sessions: [practiced('L1'), practiced('L2'), practiced('L3'), unitTest('U1'), unitTest('U2'), session({ mode: 'exam', scope: { kind: 'course', id: 'C' } })] })
    expect(nextStep(s, C)).toBeNull()
  })

  it('never offers a challenge, even with questions due for review', () => {
    const now = 100 * 86_400_000
    const skills = {
      a: skill('a', 'proficient', { reviewStage: 1, nextReviewAt: now - 1 }),
      b: skill('b', 'familiar'),
      c: skill('c', 'familiar'),
    }
    const s = state({ skills, videos: video('L3', { maxWatchedSec: 60, updatedAt: now - 5 }) })
    expect(nextStep(s, C)?.kind).toBe('video')
    // an old finished challenge counts as nothing in particular: the steps go on as before
    const old = { ...s, sessions: [session({ mode: 'challenge', lessonId: null, startedAt: now - 100, finishedAt: now - 50 })] }
    expect(nextStep(old, C)?.kind).toBe('video')
  })

  it('keeps the steps to watch, practice, the unit test and the exam: never a challenge or a skill', () => {
    const steps = [
      state({ videos: video('L1', { maxWatchedSec: 60 }) }),
      state({ videos: video('L1', { maxWatchedSec: 600, completed: true }) }),
      state({ sessions: [practiced('L1'), practiced('L2', 10, 3_000)] }),
      state({ sessions: [practiced('L1'), practiced('L2'), practiced('L3'), unitTest('U1'), unitTest('U2')] }),
    ].map((s) => nextStep(s, C))
    expect(steps.map((x) => x?.kind)).toEqual(['video', 'practice', 'unit-test', 'exam'])
    for (const x of steps) {
      expect(x?.href).not.toMatch(/challenge|skill=/)
      expect(`${x?.label} ${x?.short} ${x?.meta} ${x?.action}`).not.toMatch(/skill|mastery|challenge|proficient|familiar|mastered/i)
    }
  })

  it('starts from the most recently touched unfinished lesson', () => {
    const s = state({
      videos: { ...video('L1', { maxWatchedSec: 60, updatedAt: 1_000 }), ...video('L3', { maxWatchedSec: 60, updatedAt: 5_000 }) },
    })
    expect(nextStep(s, C)?.lessonId).toBe('L3')
  })

  it('on a lesson page, gives that lesson its own step even if it is untouched', () => {
    const s = state({ sessions: [practiced('L1')] })
    expect(nextStep(s, C, { lessonId: 'L3' })).toMatchObject({ kind: 'video', lessonId: 'L3', action: 'Watch', meta: '10:00' })
    // done lesson → the next thing after it
    expect(nextStep(s, C, { lessonId: 'L1' })).toMatchObject({ kind: 'lesson', lessonId: 'L2' })
  })

  it('on a unit page, stays in that unit first', () => {
    const s = state({ videos: video('L1', { maxWatchedSec: 60 }) })
    expect(nextStep(s, C, { unitId: 'U2' })).toMatchObject({ kind: 'lesson', lessonId: 'L3', unitId: 'U2' })
    // a coming-soon-only unit falls back to the course-wide step
    expect(nextStep(s, C, { unitId: 'U3' })?.lessonId).toBe('L1')
  })

  it('counts a lesson as done when all its skills are Proficient or higher', () => {
    const s = state({ videos: video('L2', { maxWatchedSec: 1 }), skills: { a: skill('a', 'proficient'), b: skill('b', 'mastered') } })
    expect(isLessonDone(s, L1)).toBe(true)
    expect(nextStep(s, C, { unitId: 'U1' })?.lessonId).toBe('L2')
  })

  it('works on the real MCV4U course', () => {
    const power = mcv4u.units[0].lessons.find((l) => l.slug === 'power-rule')!
    const s = state({ videos: video(power.id, { maxWatchedSec: 30, durationSec: power.video!.durationSec }) })
    const step = nextStep(s, mcv4u)
    expect(step).toMatchObject({ kind: 'video', lessonId: power.id, unitId: 'mcv4u.u1', href: '/course/calculus-and-vectors/derivatives/power-rule' })
    const after = nextStep(state({ sessions: [practiced(power.id)] }), mcv4u)
    // first principles (1.1) was skipped: the walk goes forward to the next recorded lesson first, then wraps back
    expect(after).toMatchObject({ kind: 'lesson', label: 'Lesson 1.6 · The Product Rule' })
  })
})
