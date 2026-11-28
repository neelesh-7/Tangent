/**
 * "Go over these" on a results screen: the lessons the missed questions come from, each with the
 * questions' numbers and their moments in the lesson video. Pure, so it can be tested.
 */
import { getLesson, getSkill } from '../../content/index'
import type { Problem } from '../../engine/types'

/** The lesson a question comes from: the lesson its question type belongs to, else its video's lesson. */
export function lessonOfProblem(problem: Problem): string {
  return getSkill(problem.skillId)?.lessonId ?? problem.video?.lessonId ?? ''
}

export interface MissedLesson {
  lessonId: string
  /** the missed questions' numbers in the set, 1-based, in order */
  questions: number[]
  /** where those questions are worked in the lesson video, one per moment, in question order */
  moments: NonNullable<Problem['video']>[]
}

/** The lessons with at least one question not fully right, in the order their first miss came. */
export function missedLessons(items: readonly { problem: Problem; correct: boolean }[]): MissedLesson[] {
  const out = new Map<string, MissedLesson>()
  items.forEach(({ problem, correct }, i) => {
    if (correct) return
    const lessonId = lessonOfProblem(problem)
    if (!lessonId || !getLesson(lessonId)) return
    const row = out.get(lessonId) ?? { lessonId, questions: [], moments: [] }
    row.questions.push(i + 1)
    const video = problem.video
    if (video && !row.moments.some((m) => m.lessonId === video.lessonId && m.t === video.t)) row.moments.push(video)
    out.set(lessonId, row)
  })
  return [...out.values()]
}

/** Past this many, the numbers make a wall of text: "8 questions missed". */
const MAX_LISTED = 6

/** "Question 3 missed", "Questions 2 and 5 missed", "Questions 1, 4 and 6 missed"; "8 questions missed" past six. */
export function missedLine(questions: readonly number[]): string {
  if (questions.length === 1) return `Question ${questions[0]} missed`
  if (questions.length > MAX_LISTED) return `${questions.length} questions missed`
  const head = questions.slice(0, -1).join(', ')
  return `Questions ${head} and ${questions[questions.length - 1]} missed`
}
