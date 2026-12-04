/**
 * "Review due: N questions" (the My progress row and the home page chip) counts the questions the
 * due review will really hold, and the row names the lessons it will draw on: the engine's own set
 * for /review?focus=due, built the same way, with its lessons in course order as the page lists them.
 */
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { buildReviewSet, DUE_PER_SKILL } from '../../engine/api'
import { heldBackSkillIds } from '../../engine/heldBack'
import { emptySkill } from '../../lib/progress/mastery'
import { dueSkills } from '../../lib/progress/selectors'
import { createEmptyProgress } from '../../lib/progress/state'
import type { ProgressState } from '../../lib/progress/types'
import { dueQuestionCount, dueReviewLessons, inCourseOrder, QUESTIONS_PER_DUE, REVIEW_SET_MAX, reviewSetLessons, upcomingAskableReviews } from './reviewCount'

const NOW = new Date(2026, 10, 28, 12).getTime()
const skillIds = [...new Set(courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.skills))))]

/** A learner with these items due for spaced review an hour ago (or, with `staggered`, the first one longest overdue). */
function withDue(ids: readonly string[], staggered = false): ProgressState {
  const s = createEmptyProgress('device', NOW)
  ids.forEach((id, i) => {
    const nextReviewAt = NOW - 3_600_000 - (staggered ? (ids.length - i) * 60_000 : 0)
    s.skills[id] = { ...emptySkill(id), level: 'proficient', total: 2, correct: 2, reviewStage: 1, nextReviewAt }
  })
  return s
}
const lessonIds = courses.flatMap((c) => c.units.flatMap((u) => u.lessons.map((l) => l.id)))
const lessonOfSkill = new Map(courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.skills.map((id) => [id, l.id] as const)))))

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

  it('leaves out held-back skills, which review never asks, so the count still matches the set', () => {
    const held = [...heldBackSkillIds()]
    expect(held.length).toBeGreaterThan(0)
    for (const ids of [held.slice(0, 1), held, [...held, skillIds[0]], [held[0], ...skillIds.slice(0, 2)]]) {
      const s = withDue(ids)
      const count = dueQuestionCount(dueSkills(s, NOW))
      expect(count, ids.join(', ')).toBe(ids.filter((id) => !held.includes(id)).length * QUESTIONS_PER_DUE)
      if (count > 0) expect(count, ids.join(', ')).toBe(buildReviewSet(s, { focus: 'due', now: NOW }).length)
    }
    expect(dueQuestionCount(dueSkills(withDue(held), NOW))).toBe(0)
    expect(dueReviewLessons(dueSkills(withDue([held[0], skillIds[0]]), NOW))).toEqual([lessonOfSkill.get(skillIds[0])])
  })

  it('names no next review date for a held-back skill', () => {
    const held = [...heldBackSkillIds()]
    const later = NOW - 2 * 86_400_000 // the learner checked two days ago, so every review is still to come
    expect(upcomingAskableReviews(withDue(held), later)).toEqual([])
    expect(upcomingAskableReviews(withDue([held[0], skillIds[0]]), later).map((r) => r.skillId)).toEqual([skillIds[0]])
  })

  it('is 0 when nothing is due', () => {
    expect(dueQuestionCount([])).toBe(0)
    expect(dueQuestionCount([{ skillId: 'retired.skill' }])).toBe(0)
  })
})

describe('the lessons a due review draws on', () => {
  it('puts lessons in course order, each once, and leaves out unknown ones', () => {
    const [a, b, c] = lessonIds
    expect(inCourseOrder([c, a, 'retired.lesson', b, a, null])).toEqual([a, b, c])
  })

  it('names the same lessons in the same order on My progress as /review?focus=due lists, even when a later lesson is most overdue', () => {
    // one item from each of the first lessons, the last lesson's longest overdue
    const perLesson = lessonIds.map((id) => [...lessonOfSkill].find(([, l]) => l === id)?.[0]).filter((x): x is string => x !== undefined)
    expect(perLesson.length).toBeGreaterThan(4)
    const cases = [perLesson.slice(0, 5).reverse(), perLesson.slice(0, 12).reverse(), [...perLesson.slice(0, 3).reverse(), 'retired.skill'], skillIds.slice(0, 14).reverse()]
    for (const ids of cases) {
      const s = withDue(ids, true)
      const due = dueSkills(s, NOW)
      // most overdue first: not course order
      expect(due[0].skillId).toBe(ids[0])
      const row = dueReviewLessons(due)
      expect(row, ids.join(', ')).toEqual(reviewSetLessons(buildReviewSet(s, { focus: 'due', now: NOW })))
      expect(row).toEqual([...row].sort((x, y) => lessonIds.indexOf(x) - lessonIds.indexOf(y)))
    }
    // twelve items from twelve lessons: the set holds ten questions, one for each of the ten most overdue
    expect(dueReviewLessons(dueSkills(withDue(perLesson.slice(0, 12).reverse(), true), NOW))).toHaveLength(Math.min(10, perLesson.slice(0, 12).length))
  })
})
