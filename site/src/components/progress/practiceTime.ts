import { answerSecondsBySession } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'

/**
 * Seconds spent answering in each session, by session id, counted as the activity log counts them:
 * lib/progress/selectors.ts answerSecondsBySession (the session's own answers, plus a practice set's
 * bonus question, saved with its session id but not as one of its answers). A session with no answer
 * time (its answers were folded away with old history) is left out, so its row falls back to the
 * clock time, as the activity log does.
 */
export function practiceSecondsBySession(state: Pick<ProgressState, 'attempts' | 'sessions'>): Map<string, number> {
  const out = new Map<string, number>()
  for (const [id, sec] of answerSecondsBySession(state)) if (sec > 0) out.set(id, sec)
  return out
}
