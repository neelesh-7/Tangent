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

export function SkillRow({ skillId, level, title, subtitle, stats, action, children, className }: SkillRowProps) {
  const name = title ?? skillTitle(skillId)
  return (
    <div className={cx('flex flex-col gap-3 sm:flex-row sm:items-start', className)}>
      <div className="flex min-w-0 flex-1 gap-3">
        <MasterySquares levels={[level]} labels={[name]} size="md" className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-ink">{name}</p>
          {subtitle ? <p className="mt-0.5 text-sm text-muted">{subtitle}</p> : null}
          <p className="mt-1 text-sm text-muted">
            <span className="font-medium text-ink">{LEVEL_LABEL[level]}</span>
            {stats ? <span> · {stats}</span> : null}
          </p>
          {children ? <div className="mt-2">{children}</div> : null}
        </div>
      </div>
      {action ? <div className="shrink-0 sm:pl-2">{action}</div> : null}
    </div>
  )
}
