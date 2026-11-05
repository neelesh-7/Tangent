import { timeLimitMinutes } from '../../engine/assessments'
import type { AchievementCategory, Problem, ProblemResult } from '../../engine/types'
import type { CategoryMarks, QuizMarks } from '../../lib/progress/types'
import { awardedMarks, computeQuizMarks, itemMarks, sectionOf } from '../problem/ontario'
import { estimatedSeconds, type ProblemEntry } from '../problem/problemSet'
import type { AssessmentRef } from './storage'

type MarkedProblem = Pick<Problem, 'marks' | 'parts' | 'category'>

export interface AssessmentSection {
  /** unique within the assessment, e.g. "mcv4u.u1:KU" */
  key: string
  partId?: string
  category: AchievementCategory
  /** "A", "B", … across the whole assessment */
  letter: string
  /** question indices, in order */
  indices: number[]
  marks: number
}

export interface AssessmentPart {
  id: string
  title: string
  /** 1-based position ("Part 1") */
  number: number
  indices: number[]
  marks: number
  sections: AssessmentSection[]
}

export interface AssessmentLayout {
  sections: AssessmentSection[]
  /** exam parts in order; empty for a single-part assessment (unit test) */
  parts: AssessmentPart[]
}

const letter = (i: number) => String.fromCharCode(65 + (i % 26))

/**
 * Groups the questions (already in test order: part by part, each K/U → APP →
 * TH → COM) into lettered sections, and into parts when the questions carry a
 * `partId` (the exam).
 */
export function assessmentLayout(items: readonly { ref: AssessmentRef; problem: MarkedProblem }[], partTitles: Readonly<Record<string, string>> = {}): AssessmentLayout {
  const sections: AssessmentSection[] = []
  const parts: AssessmentPart[] = []
  items.forEach(({ ref, problem }, i) => {
    const category = sectionOf(problem)
    const partId = ref.partId
    const marks = itemMarks(problem)
    let part = partId ? parts.find((p) => p.id === partId) : undefined
    if (partId && !part) {
      part = { id: partId, title: partTitles[partId] ?? partId, number: parts.length + 1, indices: [], marks: 0, sections: [] }
      parts.push(part)
    }
    let section = sections.at(-1)
    if (!section || section.category !== category || section.partId !== partId) {
      section = { key: `${partId ?? ''}:${category}:${sections.length}`, partId, category, letter: letter(sections.length), indices: [], marks: 0 }
      sections.push(section)
      part?.sections.push(section)
    }
    section.indices.push(i)
    section.marks += marks
    if (part) {
      part.indices.push(i)
      part.marks += marks
    }
  })
  return { sections, parts }
}

/** Marks overall, per achievement category and (exam) per part. */
export function assessmentMarks(problems: readonly MarkedProblem[], results: readonly (ProblemResult | null | undefined)[], partIds: readonly (string | undefined)[]): QuizMarks {
  const marks = computeQuizMarks(problems, results)
  if (!partIds.some(Boolean)) return marks
  const byPart: Record<string, CategoryMarks> = {}
  problems.forEach((p, i) => {
    const id = partIds[i]
    if (!id) return
    const row = byPart[id] ?? { earned: 0, possible: 0 }
    row.earned += awardedMarks(p, results[i])
    row.possible += itemMarks(p)
    byPart[id] = row
  })
  return { ...marks, byPart }
}

/** The time limit for a set of questions: their estimated total, rounded up to 5 minutes. */
export function limitMinutesFor(entries: readonly ProblemEntry[]): number {
  return timeLimitMinutes(estimatedSeconds([...entries]))
}
