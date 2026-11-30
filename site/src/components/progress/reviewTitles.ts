// The review page's titles for each kind of set (pages/ReviewPage.tsx): its h1 (also read out once
// the set has started) and the browser tab's. Worded as questions (owner, Nov 28: no skills), and a
// set with no mistakes in it is never titled as mistakes.
import type { ReviewReason } from '../../engine/api'

/**
 * What a set is, for its titles: built from mistakes (maybe with questions due after them), only
 * questions due for review, or, with nothing wrong and nothing due, another look at questions the
 * learner has practiced (the engine's fallback, reason `weak`).
 */
export type ReviewSetKind = 'mistakes' | 'due' | 'practice'

/** The kind of set from how many of its questions were built for each reason. */
export function reviewSetKind(counts: Record<ReviewReason, number>): ReviewSetKind {
  if (counts.mistake > 0) return 'mistakes'
  if (counts.due > 0 && counts.weak === 0) return 'due'
  return 'practice'
}

/** The page's title and the browser tab's for this kind of set, overall or for one lesson. */
export function reviewTitles(kind: ReviewSetKind, lessonTitle?: string): { heading: string; tab: string } {
  const tab = (overall: string) => (lessonTitle ? `Review: ${lessonTitle}` : overall)
  if (kind === 'mistakes') return { heading: lessonTitle ? `Your mistakes in ${lessonTitle}` : 'Practice your mistakes', tab: tab('Review your mistakes') }
  if (kind === 'due') return { heading: lessonTitle ? `Time to review ${lessonTitle}` : 'Time for a quick review', tab: tab('Review due') }
  return { heading: lessonTitle ? `Another look at ${lessonTitle}` : 'Another look at your practice', tab: tab('Review') }
}
