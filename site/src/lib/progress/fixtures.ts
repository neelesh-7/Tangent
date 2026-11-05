/**
 * Factories for progress tests (no runtime use in the app). Keeps test files
 * focused on the rule being checked rather than on building records.
 */
import type { Lesson, Unit, Course } from '../../content/types'
import { createEmptyProgress } from './state'
import type { Attempt, AttemptPart, ProgressState, QuizMarks, SessionRecord, VideoProgress } from './types'

let counter = 0
const nextId = (prefix: string) => `${prefix}-${String(++counter).padStart(5, '0')}`

export function makeAttempt(over: Partial<Attempt> & { misconceptionId?: string; misconceptionLabel?: string } = {}): Attempt {
  const { misconceptionId, misconceptionLabel, ...rest } = over
  const correct = rest.correct ?? true
  const part: AttemptPart = {
    partId: 'a',
    promptSnapshot: 'Differentiate.',
    correct,
    response: { kind: 'expression', latex: correct ? '2x' : 'x' },
    responseLatex: correct ? '2x' : 'x',
    correctLatex: '2x',
  }
  if (!correct && misconceptionId) {
    part.misconceptionId = misconceptionId
    part.misconceptionLabel = misconceptionLabel ?? `Label for ${misconceptionId}`
  }
  return {
    id: nextId('att'),
    ts: 1_000,
    sessionId: 'sess',
    mode: 'practice',
    lessonId: 'L1',
    skillId: 'S1',
    seed: 42,
    difficulty: 1,
    correct,
    timeSec: 30,
    parts: [part],
    stemSnapshot: 'Let $f(x) = x^2$.',
    ...rest,
  }
}

export function makeSession(over: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: nextId('ses'),
    mode: 'practice',
    lessonId: 'L1',
    startedAt: 500,
    finishedAt: null,
    total: 0,
    correct: 0,
    attemptIds: [],
    ...over,
  }
}

/** A finished session plus its attempts (timestamps ascending from `start`). */
export function sessionWith(
  results: { skillId?: string; correct: boolean; misconceptionId?: string; targetMisconception?: string }[],
  opts: {
    mode?: SessionRecord['mode']
    lessonId?: string
    start?: number
    total?: number
    finished?: boolean
    timedOut?: boolean
    bonusRedeemed?: boolean
    marks?: QuizMarks
    scope?: SessionRecord['scope']
    variant?: SessionRecord['variant']
  } = {},
): { session: SessionRecord; attempts: Attempt[] } {
  const start = opts.start ?? 10_000
  const id = nextId('ses')
  const attempts = results.map((r, i) =>
    makeAttempt({
      sessionId: id,
      mode: opts.mode ?? 'practice',
      lessonId: opts.lessonId ?? 'L1',
      skillId: r.skillId ?? 'S1',
      correct: r.correct,
      ts: start + 1 + i,
      misconceptionId: r.misconceptionId,
      ...(r.targetMisconception ? { targetMisconception: r.targetMisconception } : {}),
    }),
  )
  const session: SessionRecord = {
    id,
    mode: opts.mode ?? 'practice',
    lessonId: opts.lessonId ?? 'L1',
    startedAt: start,
    finishedAt: opts.finished === false ? null : start + results.length + 1,
    total: opts.total ?? results.length,
    correct: results.filter((r) => r.correct).length,
    attemptIds: attempts.map((a) => a.id),
  }
  if (session.mode === 'quiz' || session.mode === 'unit-test' || session.mode === 'exam') session.timedOut = opts.timedOut ?? false
  if (opts.bonusRedeemed) session.bonusRedeemed = true
  if (opts.marks) session.marks = opts.marks
  if (opts.scope) session.scope = opts.scope
  if (opts.variant) session.variant = opts.variant
  return { session, attempts }
}

export function makeVideo(over: Partial<VideoProgress> & { lessonId: string }): VideoProgress {
  return { maxWatchedSec: 0, watchedSec: 0, lastPositionSec: 0, durationSec: 100, completed: false, updatedAt: 1_000, ...over }
}

export function makeState(over: Partial<ProgressState> = {}): ProgressState {
  return { ...createEmptyProgress('device-local', 0), ...over }
}

export function makeLesson(id: string, skills: string[], over: Partial<Lesson> = {}): Lesson {
  return {
    id,
    slug: id.toLowerCase(),
    title: `Lesson ${id}`,
    summary: '',
    status: 'ready',
    skills,
    video: { src: '/v.mp4', durationSec: 100, chapters: [] },
    practice: { targetMinutes: 20, items: skills.map((skillId) => ({ skillId, count: 3 })) },
    ...over,
  }
}

export function makeUnit(id: string, lessons: Lesson[]): Unit {
  return { id, slug: id.toLowerCase(), number: 1, title: `Unit ${id}`, summary: '', lessons }
}

export function makeCourse(units: Unit[]): Course {
  return {
    id: 'C',
    slug: 'c',
    code: 'C',
    title: 'Course',
    level: 'Grade 12',
    category: 'high-school',
    summary: '',
    status: 'ready',
    accent: 'indigo',
    units,
  }
}
