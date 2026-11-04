/**
 * Pure read-only helpers over ProgressState (contract). Owned by the progress builder.
 */
import type { Course, Lesson, Unit } from '../../content/types'
import type { Attempt, MasteryLevel, ProgressState, SessionRecord } from './types'

const todo = (name: string): never => {
  throw new Error(`selectors.${name} not implemented yet`)
}

export interface LessonStatus {
  videoPct: number // 0..100
  videoCompleted: boolean
  practiceBest: number | null // best % on a finished practice set
  quizBest: number | null // best % on a finished quiz
  quizAttempts: number
  level: MasteryLevel // lowest level across the lesson's skills (Khan-style)
  points: number // 0..100 average mastery points across the lesson's skills
}

export interface MasterySummary {
  pct: number // 0..100
  counts: Record<MasteryLevel, number>
  totalSkills: number
}

export interface WeakSkill {
  skillId: string
  lessonId: string
  accuracy: number // 0..1 over recent attempts
  wrong: number
  topMisconceptions: { id: string; label: string; count: number }[]
}

export function lessonStatus(_s: ProgressState, _lesson: Lesson): LessonStatus { return todo('lessonStatus') }
export function skillLevel(_s: ProgressState, _skillId: string): MasteryLevel { return todo('skillLevel') }
export function unitMastery(_s: ProgressState, _unit: Unit): MasterySummary { return todo('unitMastery') }
export function courseMastery(_s: ProgressState, _course: Course): MasterySummary { return todo('courseMastery') }
/** Wrong attempts, newest first. */
export function mistakes(_s: ProgressState, _filter?: { lessonId?: string; skillId?: string; limit?: number }): Attempt[] { return todo('mistakes') }
export function weakSkills(_s: ProgressState, _limit?: number): WeakSkill[] { return todo('weakSkills') }
export function sessionsFor(_s: ProgressState, _lessonId: string, _mode?: SessionRecord['mode']): SessionRecord[] { return todo('sessionsFor') }
/** The lesson to suggest on "Continue learning". */
export function continueLesson(_s: ProgressState, _course: Course): Lesson | null { return todo('continueLesson') }
export function totals(_s: ProgressState): { questions: number; correct: number; minutesWatched: number; minutesPracticed: number; streakDays: number } { return todo('totals') }
