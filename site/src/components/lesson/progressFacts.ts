import type { Lesson } from '../../content/types'
import { lessonStatus } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'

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
