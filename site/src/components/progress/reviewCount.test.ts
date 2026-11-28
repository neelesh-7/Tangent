/**
 * "Review due: N questions" (the My progress row and the home page chip) counts the questions the
 * due review will really hold: the engine's own set for /review?focus=due, built the same way.
 */
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { buildReviewSet, DUE_PER_SKILL } from '../../engine/api'
import { emptySkill } from '../../lib/progress/mastery'
import { dueSkills } from '../../lib/progress/selectors'
import { createEmptyProgress } from '../../lib/progress/state'
import type { ProgressState } from '../../lib/progress/types'
import { dueQuestionCount, QUESTIONS_PER_DUE, REVIEW_SET_MAX } from './reviewCount'

const NOW = new Date(2026, 10, 28, 12).getTime()
const skillIds = [...new Set(courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.skills))))]

/** A learner with these items due for spaced review an hour ago. */
function withDue(ids: readonly string[]): ProgressState {
  const s = createEmptyProgress('device', NOW)
  for (const id of ids) s.skills[id] = { ...emptySkill(id), level: 'proficient', total: 2, correct: 2, reviewStage: 1, nextReviewAt: NOW - 3_600_000 }
  return s
}

describe('the due review count', () => {
  it('uses the engine’s numbers', () => {
    expect(QUESTIONS_PER_DUE).toBe(DUE_PER_SKILL)
    expect(REVIEW_SET_MAX).toBe(10)
  })

  it('matches the set /review?focus=due builds: two per item, ten at most, nothing for an item the course dropped', () => {
    expect(skillIds.length).toBeGreaterThan(6)
    const cases = [skillIds.slice(0, 1), skillIds.slice(0, 3), skillIds.slice(0, 7), [...skillIds.slice(0, 2), 'retired.skill']]
    for (const ids of cases) {
      const s = withDue(ids)
      const count = dueQuestionCount(dueSkills(s, NOW))
      expect(count, ids.join(', ')).toBe(buildReviewSet(s, { focus: 'due', now: NOW }).length)
    }
    expect(dueQuestionCount(dueSkills(withDue(skillIds.slice(0, 3)), NOW))).toBe(6)
    expect(dueQuestionCount(dueSkills(withDue(skillIds.slice(0, 7)), NOW))).toBe(10)
  })

  it('is 0 when nothing is due', () => {
    expect(dueQuestionCount([])).toBe(0)
    expect(dueQuestionCount([{ skillId: 'retired.skill' }])).toBe(0)
  })
})
