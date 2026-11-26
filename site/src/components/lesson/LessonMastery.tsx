import type { MasteryLevel } from '../../lib/progress/types'
import { countLevels, describeCounts } from '../progress/masteryLevels'
import { MasterySquares } from '../progress/MasterySquares'
import { cx } from '../ui/cx'

/**
 * "Lesson mastery" in the lesson's header: one square per skill, coloured by level, and the same
 * facts in words under them ("1 of 5 skills mastered (2 familiar, 2 not started)"), so the level
 * never rests on colour alone. The squares are hidden from screen readers, which read the words.
 */
export function LessonMastery({ levels, className }: { levels: MasteryLevel[]; className?: string }) {
  if (levels.length === 0) return null
  return (
    <div className={cx('min-w-0', className)}>
      <p className="text-sm font-medium uppercase tracking-[0.12em] text-muted">Lesson mastery</p>
      <span aria-hidden="true" className="mt-3 block">
        <MasterySquares levels={levels} size="md" />
      </span>
      <p className="mt-2 text-sm text-muted">{describeCounts(countLevels(levels))}</p>
    </div>
  )
}
