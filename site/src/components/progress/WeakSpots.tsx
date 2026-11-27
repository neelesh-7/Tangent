import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useStaggerIn } from '../../lib/motion'
import { WEAK_ACCURACY, skillLevel, type WeakSkill } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { MathText } from '../math/MathText'
import { RowList } from '../ui/Rows'
import { plural } from './format'
import { AlertIcon, CheckIcon } from './icons'
import { lessonTitle, reviewHref, skillLessonId } from './names'
import { SkillRow } from './SkillRow'
import { buttonClass, cx } from './styles'

/** The learner's weakest skills as rows: what keeps going wrong, and a way to practice each. */
export function WeakSpots({ state, weak }: { state: ProgressState; weak: WeakSkill[] }) {
  const listRef = useRef<HTMLElement>(null)
  useStaggerIn(listRef, { deps: [weak.length] })
  if (weak.length === 0) {
    return <p className="border-y border-line py-row-pad text-body text-muted">No weak spots right now. Your recent answers are mostly correct.</p>
  }
  return (
    <RowList ref={listRef} as="ul">
      {weak.map((w) => {
        const open = new Set(state.skills[w.skillId]?.openMisconceptions ?? [])
        const pct = Math.round(w.accuracy * 100)
        const lessonId = skillLessonId(w.skillId, w.lessonId)
        const stats =
          w.accuracy >= WEAK_ACCURACY && open.size > 0
            ? `${pct}% right recently, but ${plural(open.size, 'mistake')} still to fix`
            : `${pct}% right recently · ${plural(w.wrong, 'wrong answer')}`
        return (
          <li key={w.skillId} className="border-b border-line">
            <SkillRow
              skillId={w.skillId}
              level={skillLevel(state, w.skillId)}
              subtitle={lessonTitle(lessonId)}
              stats={stats}
              action={
                <Link to={reviewHref(lessonId)} className={buttonClass('secondary', 'md', 'whitespace-nowrap')}>
                  Practice this
                </Link>
              }
            >
              {w.topMisconceptions.length > 0 ? (
                <ul className="flex flex-wrap gap-2" aria-label="Most common mistakes">
                  {w.topMisconceptions.map((m) => {
                    const fixed = !open.has(m.id)
                    return (
                      <li
                        key={m.id}
                        className={cx(
                          'inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium',
                          fixed ? 'border-line-strong text-muted' : 'border-danger-mark/70 bg-danger-soft text-danger',
                        )}
                      >
                        {/* fixed or not shows as an icon too, not by colour alone */}
                        {fixed ? (
                          <CheckIcon size={14} aria-hidden="true" className="shrink-0 text-ink" />
                        ) : (
                          <AlertIcon size={14} aria-hidden="true" className="shrink-0 text-danger-mark" />
                        )}
                        <MathText source={m.label} />
                        {/* the chip's own text colour at full strength: at 80% it fell under 4.5:1 */}
                        <span aria-hidden="true" className="tabular-nums">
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
    </RowList>
  )
}
