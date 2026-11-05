/**
 * CONTRACT (WP1): unit tests, the course exam, skill practice and mastery
 * challenges. Coverage beats the clock: every skill of every READY lesson in
 * scope appears at least once; the time limit is derived from the items'
 * estimated times and stays close to the target (30 min unit test, 90 min exam).
 */
import type { Course, Unit } from '../content/types'
import type { ProgressState } from '../lib/progress/types'
import type { ProblemRef } from './api'

export interface Blueprint {
  questions: number
  /** time limit in minutes (derived, near the target) */
  minutes: number
  marks: number
  lessonIds: string[]
  /** true when only some of the unit's/course's lessons are ready */
  partial: boolean
}

const todo = (name: string): never => {
  throw new Error(`assessments.${name} not implemented yet`)
}

export function unitTestBlueprint(_unit: Unit): Blueprint { return todo('unitTestBlueprint') }
export function buildUnitTest(_unit: Unit, _opts?: { progress?: ProgressState }): ProblemRef[] { return todo('buildUnitTest') }
export function examBlueprint(_course: Course): Blueprint & { parts: { id: string; title: string; marks: number }[] } { return todo('examBlueprint') }
export function buildExam(_course: Course): (ProblemRef & { partId: string })[] { return todo('buildExam') }
/** 4 questions on one skill */
export function buildSkillPractice(_skillId: string): ProblemRef[] { return todo('buildSkillPractice') }
/** 6 questions on 3 skills (2 each), or [] when not unlocked */
export function buildMasteryChallenge(_progress: ProgressState, _course: Course): ProblemRef[] { return todo('buildMasteryChallenge') }
