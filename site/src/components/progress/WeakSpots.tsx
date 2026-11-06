import { Link } from 'react-router-dom'
import { WEAK_ACCURACY, skillLevel, type WeakSkill } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { MathText } from '../math/MathText'
import { plural } from './format'
import { lessonTitle, reviewHref, skillLessonId } from './names'
import { SkillRow } from './SkillRow'
import { buttonClass, cardClass, cx } from './styles'

/** The learner's weakest skills, what keeps going wrong, and a way to practise each. */
export function WeakSpots({ state, weak }: { state: ProgressState; weak: WeakSkill[] }) {
  if (weak.length === 0) {
    return (
      <p className={cx(cardClass, 'p-5 text-sm text-muted')}>
        No weak spots right now — your recent answers are mostly right. Keep it up.
      </p>
    )
  }
  return (
    <ul className={cx(cardClass, 'divide-y divide-line')}>
      {weak.map((w) => {
        const open = new Set(state.skills[w.skillId]?.openMisconceptions ?? [])
        const pct = Math.round(w.accuracy * 100)
        const lessonId = skillLessonId(w.skillId, w.lessonId)
        const stats =
          w.accuracy >= WEAK_ACCURACY && open.size > 0
            ? `${pct}% right recently, but ${plural(open.size, 'mistake')} still to fix`
            : `${pct}% right recently · ${plural(w.wrong, 'wrong answer')}`
        return (
          <li key={w.skillId} className="p-4 sm:p-5">
            <SkillRow
              skillId={w.skillId}
              level={skillLevel(state, w.skillId)}
              subtitle={lessonTitle(lessonId)}
              stats={stats}
              action={
                <Link to={reviewHref(lessonId)} className={buttonClass('secondary', 'sm', 'w-full sm:w-auto')}>
                  Practise this
                </Link>
              }
            >
              {w.topMisconceptions.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5" aria-label="Most common mistakes">
                  {w.topMisconceptions.map((m) => {
                    const fixed = !open.has(m.id)
                    return (
                      <li
                        key={m.id}
                        className={cx(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                          fixed ? 'bg-surface-2 text-muted' : 'bg-danger-soft text-danger',
                        )}
                      >
                        <MathText source={m.label} />
                        <span aria-hidden="true" className="tabular-nums opacity-80">
                          ×{m.count}
                        </span>
                        <span className="sr-only">{` (${plural(m.count, 'time')}${fixed ? ', fixed since' : ', not fixed yet'})`}</span>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </SkillRow>
          </li>
        )
      })}
    </ul>
  )
}
