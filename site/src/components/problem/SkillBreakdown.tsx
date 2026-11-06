import type { MasteryLevel } from '../../lib/progress/types'
import { isLevelUp } from '../../lib/progress/mastery'
import { getSkill } from '../../content/index'
import { MasterySquares } from '../progress/MasterySquares'
import { cx } from '../ui/cx'
import { ArrowRightIcon } from '../ui/Icon'
import { percent } from './format'
import { MASTERY_LABEL, type SkillRow } from './skillRows'

function LevelChange({ before, after }: { before?: MasteryLevel; after: MasteryLevel }) {
  // Not started → Attempted is no change (any answer, even a blank, earns Attempted), the same as the Activity log says
  const up = before !== undefined && isLevelUp(before, after)
  const changed = before !== undefined && (up || isLevelUp(after, before))
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      {changed ? (
        <>
          <span aria-hidden="true" className="inline-flex opacity-70">
            <MasterySquares levels={[before]} size="md" />
          </span>
          <ArrowRightIcon size={14} className={up ? 'text-success' : 'text-warning'} />
        </>
      ) : null}
      <MasterySquares levels={[after]} size="md" />
      <span className={cx('font-semibold', changed ? (up ? 'text-success' : 'text-warning') : 'text-ink')}>{MASTERY_LABEL[after]}</span>
      {changed ? <span className="sr-only">{up ? ', up from ' : ', down from '}{MASTERY_LABEL[before]}</span> : null}
    </span>
  )
}

/** Per-skill score with the mastery level after the session. */
export function SkillBreakdown({ rows, className }: { rows: SkillRow[]; className?: string }) {
  if (rows.length === 0) return null
  return (
    <ul role="list" className={cx('divide-y divide-line', className)}>
      {rows.map((row) => {
        const skill = getSkill(row.skillId)
        const pct = percent(row.correct, row.total)
        return (
          <li key={row.skillId} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:gap-5">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{skill?.title ?? row.skillId}</p>
              <p className="text-sm text-muted">
                {row.correct} of {row.total} correct
              </p>
            </div>
            <div className="flex items-center gap-3 sm:w-40" aria-hidden="true">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                <div
                  className={cx('h-full rounded-full', pct >= 70 ? 'bg-success' : pct >= 40 ? 'bg-accent-500' : 'bg-danger')}
                  style={{ width: pct === 0 ? 0 : `${Math.max(pct, 3)}%` }}
                />
              </div>
              <span className="w-10 text-right text-sm font-semibold tabular-nums text-ink">{pct}%</span>
            </div>
            {row.levelAfter ? (
              <div className="sm:w-56 sm:text-right">
                <LevelChange before={row.levelBefore} after={row.levelAfter} />
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
