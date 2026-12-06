/**
 * The mistakes still to fix: one meaning wherever My progress gives a number of mistakes (the
 * Overview's "Practice my mistakes" row, the Mistakes tab's badge, the mistakes log's status line and
 * its "To fix" tags), so the numbers always agree.
 *
 * A mistake is one entry of the mistakes log: a question answered wrong, of a kind a lesson teaches.
 * A question left blank (a timed test ran out, "Show me how" before answering) isn't one: the log
 * counts those apart and shows them on request. A mistake is still to fix while review works on it
 * (engine/session.ts buildReviewSet, which "Practice my mistakes" opens):
 * - a named mistake (a wrong part with a misconception its kind of question still has) until the
 *   review question aimed at it is answered right, which closes it (lib/progress/mastery.ts
 *   applyAttempt): while one of its named mistakes is open, it is to fix;
 * - any other wrong answer until a later question of the same kind is answered right.
 * Mistakes on a kind of question review no longer asks (held back, engine/heldBack.ts) stay in the
 * log but are never to fix.
 */
import { getSkill } from '../../content'
import { isAskableSkill } from '../../engine/heldBack'
import { isBlankAttempt, mistakes } from '../../lib/progress/selectors'
import type { Attempt, ProgressState } from '../../lib/progress/types'
import { plural } from './format'

/**
 * Every wrong answer the mistakes log can list, newest first: those on a kind of question a lesson
 * has (old answers on one that was retired stay hidden), questions left blank included.
 */
export function loggedWrongAnswers(state: ProgressState): Attempt[] {
  return mistakes(state).filter((a) => getSkill(a.skillId) !== undefined)
}

/** The ids of the mistakes still to fix (see the top of this file). */
export function mistakesToFix(state: ProgressState): Set<string> {
  const lastRight = new Map<string, number>()
  for (const a of state.attempts) if (a.correct && a.ts > (lastRight.get(a.skillId) ?? Number.NEGATIVE_INFINITY)) lastRight.set(a.skillId, a.ts)
  const named = new Map<string, ReadonlySet<string>>()
  const namedOf = (skillId: string): ReadonlySet<string> => {
    let ids = named.get(skillId)
    if (!ids) {
      ids = new Set(getSkill(skillId)?.misconceptionIds ?? [])
      named.set(skillId, ids)
    }
    return ids
  }

  const out = new Set<string>()
  for (const a of loggedWrongAnswers(state)) {
    if (isBlankAttempt(a) || !isAskableSkill(a.skillId)) continue
    // a misconception its kind of question no longer has is one review can't aim at: read as unnamed
    const valid = namedOf(a.skillId)
    const made = a.parts.flatMap((p) => (!p.correct && p.misconceptionId && valid.has(p.misconceptionId) ? [p.misconceptionId] : []))
    const open = state.skills[a.skillId]?.openMisconceptions ?? []
    const toFix = made.length > 0 ? made.some((id) => open.includes(id)) : (lastRight.get(a.skillId) ?? Number.NEGATIVE_INFINITY) <= a.ts
    if (toFix) out.add(a.id)
  }
  return out
}

/**
 * The mistakes log's status line: how many entries show, of how many mistakes (and questions left
 * blank, once asked for), then how many of them are still to fix.
 */
export function mistakesLogStatus(c: { shown: number; mistakes: number; blank: number; toFix: number }): string {
  const of =
    c.blank === 0
      ? plural(c.mistakes, 'mistake')
      : c.mistakes === 0
        ? `${plural(c.blank, 'question')} left blank`
        : `${c.mistakes + c.blank}: ${plural(c.mistakes, 'mistake')} and ${plural(c.blank, 'question')} left blank`
  return `Showing ${c.shown} of ${of}.${c.toFix > 0 ? ` ${c.toFix} still to fix.` : ''}`
}
