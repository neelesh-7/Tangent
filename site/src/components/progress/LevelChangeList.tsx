// "Skills" before → after list for a finished session (unit test, exam, challenge, practice).
import type { MasteryLevel } from '../../lib/progress/types'
import { changeDirection } from '../../lib/progress/selectors'
import { LEVEL_LABEL, LEVEL_SWATCH } from './masteryLevels'
import { skillTitle } from './names'
import { cx } from './styles'

export interface LevelChange {
  skillId: string
  before: MasteryLevel
  after: MasteryLevel
}

function Swatch({ level }: { level: MasteryLevel }) {
  return <span aria-hidden="true" className={cx('inline-block size-3.5 shrink-0 rounded-[3px]', LEVEL_SWATCH[level])} />
}

const TAG = {
  up: { text: 'Up', className: 'bg-success-soft text-success' },
  down: { text: 'Down', className: 'bg-warning-soft text-warning' },
  same: { text: 'Same', className: 'bg-surface-2 text-muted' },
} as const

/**
 * One row per skill: name, "Familiar → Proficient" with the level colours,
 * and an Up / Down / Same tag. Empty list → nothing.
 */
export function LevelChangeList({ changes, className, title = 'Skills' }: { changes: readonly LevelChange[]; className?: string; title?: string | null }) {
  if (changes.length === 0) return null
  return (
    <div className={className}>
      {title ? <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{title}</p> : null}
      <ul className="divide-y divide-line">
        {changes.map((c) => {
          const tag = TAG[changeDirection(c.before, c.after)]
          const moved = c.before !== c.after
          return (
            <li key={c.skillId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="w-full min-w-0 font-medium text-ink sm:w-auto sm:flex-1">{skillTitle(c.skillId)}</span>
              <span className="inline-flex flex-1 items-center gap-1.5 text-muted sm:flex-none">
                <Swatch level={c.before} />
                <span className="sr-only">from </span>
                {LEVEL_LABEL[c.before]}
                {moved ? (
                  <>
                    <span aria-hidden="true">→</span>
                    <span className="sr-only"> to </span>
                    <Swatch level={c.after} />
                    <span className="font-semibold text-ink">{LEVEL_LABEL[c.after]}</span>
                  </>
                ) : null}
              </span>
              <span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold', tag.className)}>{tag.text}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
