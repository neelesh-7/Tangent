import type { CSSProperties } from 'react'
import type { Course, Lesson, Unit } from '../../content/types'
import { skillLevel } from '../../lib/progress/selectors'
import type { MasteryLevel, ProgressState } from '../../lib/progress/types'
import { ATTEMPTED_STRIPES, LEVEL_FILL, LEVEL_LABEL, LEVELS_HIGH_TO_LOW, countLevels } from '../progress/masteryLevels'
import { cx } from '../ui/cx'
import { hasSkillActivity, readySkillIdsOf, skillStats, skillStatsLine } from './assessmentInfo'

export interface SkillMasteryProps {
  progress: ProgressState
  scope: Course | Unit | Lesson
  /** "md": headline + bar (headers); "sm": one quiet line + thin bar (rows) */
  size?: 'sm' | 'md'
  className?: string
}

/**
 * "5 of 19 skills Proficient or higher · 26%" with a bar split by level
 * (mastered, proficient, familiar, attempted). "md" (body size, the type scale of
 * docs/REDESIGN.md) heads the unit page's skills panel.
 */
export function SkillMastery({ progress, scope, size = 'md', className }: SkillMasteryProps) {
  const stats = skillStats(progress, scope)
  const levels = readySkillIdsOf(scope).map((id) => skillLevel(progress, id))
  const counts = countLevels(levels)
  const line = skillStatsLine(stats)
  const detail = LEVELS_HIGH_TO_LOW.filter((l) => counts[l] > 0)
    .map((l) => `${counts[l]} ${LEVEL_LABEL[l].toLowerCase()}`)
    .join(', ')

  if (stats.total === 0) {
    return <p className={cx(size === 'md' ? 'text-body text-muted' : 'text-sm text-muted', className)}>Skills appear here when the first lesson is recorded.</p>
  }
  // no-nagging rule: no "0 of 19 · 0%" before the first checked answer in this scope
  if (!hasSkillActivity(progress, scope)) return null

  return (
    <div className={className}>
      <p className={cx('flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5', size === 'md' ? 'text-body' : 'text-xs')}>
        <span className={cx(size === 'md' ? 'font-medium text-ink' : 'font-medium text-muted')}>{line}</span>
        <span className={cx('tabular-nums', size === 'md' ? 'font-medium text-ink' : 'font-semibold text-muted')}>{stats.pct}%</span>
      </p>
      <LevelBar levels={levels} label={`${line} (${stats.pct}%). ${detail}.`} className={size === 'md' ? 'mt-3 h-2.5' : 'mt-1.5 h-1.5'} />
    </div>
  )
}

/** Thin bar with one segment per level, widest = most skills. */
export function LevelBar({ levels, label, className }: { levels: readonly MasteryLevel[]; label: string; className?: string }) {
  const counts = countLevels(levels)
  const total = levels.length
  const filled = LEVELS_HIGH_TO_LOW.filter((l) => l !== 'not-started' && counts[l] > 0)
  return (
    <div role="img" aria-label={label} className={cx('flex w-full gap-px overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset', className)}>
      {total > 0
        ? filled.map((level) => {
            const style: CSSProperties = { width: `${(counts[level] / total) * 100}%` }
            if (level === 'attempted') style.backgroundImage = ATTEMPTED_STRIPES
            return <span key={level} className={cx('h-full first:rounded-l-full', LEVEL_FILL[level])} style={style} />
          })
        : null}
    </div>
  )
}
