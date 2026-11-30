import type { Lesson } from '../../content/types'
import { lessonStatus } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'

/**
 * Whether the lesson page shows "Your progress": only when the page opened with something to say.
 * One that starts empty stays hidden for the rest of the visit, so the first progress report of a
 * first play never adds the block above the playing video and moves the player and its controls
 * (about 100 px stacked; on a 375 px phone under the bottom tab bar; 27 px even beside the goals
 * from 1280 px). It shows on the next visit. Once shown, its facts still update in place.
 */
export function showsLessonProgress({ facts, factsAtOpen }: { facts: number; factsAtOpen: boolean }): boolean {
  return facts > 0 && factsAtOpen
}

/**
 * What the lesson's header says about the learner's own progress, in words: how much of the video
 * is watched and the best practice score ("Video 40% watched", "Practice best 80%"). Empty until
 * they have watched some of it or finished a set.
 */
export function lessonProgressFacts(progress: ProgressState, lesson: Lesson): string[] {
  const status = lessonStatus(progress, lesson)
  const facts: string[] = []
  if (lesson.video && (status.videoCompleted || status.videoPct > 0)) facts.push(status.videoCompleted ? 'Video watched' : `Video ${status.videoPct}% watched`)
  if (status.practiceBest !== null) facts.push(`Practice best ${Math.round(status.practiceBest)}%`)
  return facts
}
