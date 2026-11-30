import type { Lesson } from '../../content/types'
import { lessonStatus } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'

/** Which of the learner's facts a line says: how much of the video is watched, or the best practice score. */
export type LessonFactKind = 'video' | 'practice'

export interface LessonFact {
  kind: LessonFactKind
  text: string
}

/**
 * The lines "Your progress" shows on the lesson page: one per fact the page opened with
 * (`factsAtOpen`, taken once when it opens), each with its current text, or the text it opened
 * with while that fact is gone (progress reset in another tab, or that tab cleared the site's data).
 * So the block never appears, never gains or loses a line and never disappears in the middle of a
 * visit: the first progress report of a first play used to add it, or add "Video 2% watched" under
 * a "Practice best" line, above the playing video, moving the player and its controls (about 100 px,
 * or 26 px for one more line; on a 375 px phone under the bottom tab bar; 27 px even beside the
 * goals from 1280 px), and a reset in another tab removed it and the next report brought it back
 * (103 px up, then down). What is new shows on the next visit; a line already shown updates in
 * place ("Video 40% watched", then "Video watched"). Empty: no block.
 */
export function lessonFactsShown(facts: readonly LessonFact[], factsAtOpen: readonly LessonFact[]): string[] {
  return factsAtOpen.map((open) => facts.find((f) => f.kind === open.kind)?.text ?? open.text)
}

/**
 * What the lesson's header says about the learner's own progress, in words: how much of the video
 * is watched and the best practice score ("Video 40% watched", "Practice best 80%"). Empty until
 * they have watched some of it or finished a set.
 */
export function lessonProgressFacts(progress: ProgressState, lesson: Lesson): LessonFact[] {
  const status = lessonStatus(progress, lesson)
  const facts: LessonFact[] = []
  if (lesson.video && (status.videoCompleted || status.videoPct > 0)) {
    facts.push({ kind: 'video', text: status.videoCompleted ? 'Video watched' : `Video ${status.videoPct}% watched` })
  }
  if (status.practiceBest !== null) facts.push({ kind: 'practice', text: `Practice best ${Math.round(status.practiceBest)}%` })
  return facts
}
