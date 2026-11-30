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
 * The lines "Your progress" shows on the lesson page: only the kinds of fact the page opened with
 * (`kindsAtOpen`, taken once when it opens), each with its current text. So the block never appears,
 * and never gains a line, in the middle of a visit: the first progress report of a first play used
 * to add it, or add "Video 2% watched" under a "Practice best" line, above the playing video, moving
 * the player and its controls (about 100 px, or 26 px for one more line; on a 375 px phone under the
 * bottom tab bar; 27 px even beside the goals from 1280 px). What is new shows on the next visit; a
 * line already shown updates in place ("Video 40% watched", then "Video watched"). Empty: no block.
 */
export function lessonFactsShown(facts: readonly LessonFact[], kindsAtOpen: ReadonlySet<LessonFactKind>): string[] {
  return facts.filter((f) => kindsAtOpen.has(f.kind)).map((f) => f.text)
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
