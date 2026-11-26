import type { ReactNode } from 'react'
import type { MasteryLevel } from '../../lib/progress/types'
import { MasterySquares } from './MasterySquares'
import { LEVEL_LABEL } from './masteryLevels'
import { skillTitle } from './names'
import { cx } from './styles'

export interface SkillRowProps {
  skillId: string
  level: MasteryLevel
  /** defaults to the skill's title */
  title?: string
  /** e.g. the lesson it belongs to */
  subtitle?: ReactNode
  /** short stats line, e.g. "40% on your last 10 · 6 wrong" */
  stats?: ReactNode
  /** right-hand action (button/link) */
  action?: ReactNode
  /** extra content under the row (chips, notes) */
  children?: ReactNode
  className?: string
}

/**
 * One skill as an imdday row: its mastery square in the label column, the skill's name in the
 * medium size with its lesson, level and stats under it, and the action in the arrow column (under
 * the text on a phone).
 */
export function SkillRow({ skillId, level, title, subtitle, stats, action, children, className }: SkillRowProps) {
  const name = title ?? skillTitle(skillId)
  return (
    <div className={cx('grid-row-cols items-start py-row-pad max-md:grid-cols-[var(--left-col)_minmax(0,1fr)]', className)}>
      <MasterySquares levels={[level]} labels={[name]} size="md" className="mt-[0.45em]" />
      <div className="min-w-0">
        {/* an h3: the rows sit under a section's h2 */}
        <h3 className="text-medium text-ink">{name}</h3>
        {subtitle ? <p className="mt-2 text-body text-muted">{subtitle}</p> : null}
        <p className="mt-1 text-body text-muted">
          <span className="font-medium text-ink">{LEVEL_LABEL[level]}</span>
          {stats ? <span> · {stats}</span> : null}
        </p>
        {children ? <div className="mt-4">{children}</div> : null}
      </div>
      {action ? <div className="col-start-2 mt-5 md:col-start-3 md:mt-1">{action}</div> : null}
    </div>
  )
}
