/** Helpers shared by the results screens (no components here, so fast refresh keeps working). */
import { getLesson, getSkill } from '../../content/index'
import type { Course } from '../../content/types'
import type { Problem } from '../../engine/types'
import { levelChanges, skillLevel } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { paths } from '../course/courseHelpers'
import { groupBySkill, type SkillRow } from '../problem/skillRows'

/**
 * Per-skill score with the level before → after the session (levelChanges);
 * skills the selector doesn't list show their level now.
 */
export function skillRowsWithChanges(progress: ProgressState, sessionId: string, checked: readonly { skillId: string; correct: boolean }[]): SkillRow[] {
  const changes = new Map(levelChanges(progress, sessionId).map((c) => [c.skillId, c]))
  return groupBySkill([...checked]).map((row) => {
    const c = changes.get(row.skillId)
    return { ...row, levelBefore: c?.before, levelAfter: c?.after ?? skillLevel(progress, row.skillId) }
  })
}

/** The course a set of problems belongs to (via the first skill's lesson). */
export function courseOfSkills(skillIds: readonly string[]): Course | undefined {
  for (const id of skillIds) {
    const lessonId = getSkill(id)?.lessonId
    const loc = lessonId ? getLesson(lessonId) : undefined
    if (loc) return loc.course
  }
  return undefined
}

export interface MissedSkill {
  skillId: string
  lessonId: string
  /** a missed problem on this skill (for its video moment) */
  problem: Problem
  missed: number
}

/** Skills with at least one question not fully right, in first-seen order. */
export function missedSkills(items: readonly { problem: Problem; correct: boolean }[]): MissedSkill[] {
  const out = new Map<string, MissedSkill>()
  for (const { problem, correct } of items) {
    if (correct) continue
    const prev = out.get(problem.skillId)
    if (prev) prev.missed += 1
    else out.set(problem.skillId, { skillId: problem.skillId, lessonId: getSkill(problem.skillId)?.lessonId ?? problem.video?.lessonId ?? '', problem, missed: 1 })
  }
  return [...out.values()]
}

/** "/review?lessonId=…" when every mistake is in one lesson, else "/review". */
export function reviewHref(lessonIds: readonly string[]): string {
  const unique = [...new Set(lessonIds.filter(Boolean))]
  return paths.review(unique.length === 1 ? unique[0] : undefined)
}
