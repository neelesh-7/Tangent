import type { AchievementCategory } from '../../engine/types'
import type { QuizMarks } from '../../lib/progress/types'
import { cx } from '../ui/cx'
import { CATEGORY_LABEL, CATEGORY_SHORT, marksLabel, marksPercent, ontarioLevel, SECTION_ORDER, type OntarioLevel } from './ontario'

/**
 * Bracketed marks as printed on Ontario tests: "[3]", or "[2/3]" once marked.
 * Screen readers hear "3 marks" / "2 out of 3 marks".
 */
export function MarksTag({ possible, earned, className }: { possible: number; earned?: number; className?: string }) {
  const marked = earned !== undefined
  const tone = !marked ? undefined : earned >= possible ? 'text-success' : earned > 0 ? 'text-accent-ink' : 'text-danger'
  return (
    <span className={cx('whitespace-nowrap font-mono text-[0.95em] font-semibold tabular-nums', tone, className)}>
      <span aria-hidden="true">[{marked ? `${earned}/${possible}` : possible}]</span>
      <span className="sr-only">{marked ? `${earned} out of ${marksLabel(possible)}` : marksLabel(possible)}</span>
    </span>
  )
}

const LEVEL_TONES: Record<OntarioLevel['tone'], string> = {
  success: 'border-success/30 bg-success-soft text-success',
  brand: 'border-brand-200 bg-brand-50 text-brand-ink',
  accent: 'border-accent-500/40 bg-accent-soft text-accent-ink',
  warning: 'border-warning/40 bg-warning-soft text-warning',
  danger: 'border-danger/30 bg-danger-soft text-danger',
}

/** A category's full name, allowed to wrap after the slash ("Knowledge/" "Understanding") on narrow screens. */
export function CategoryName({ category }: { category: AchievementCategory }) {
  const [first, ...rest] = CATEGORY_LABEL[category].split('/')
  if (rest.length === 0) return <>{first}</>
  return (
    <>
      {first}/<wbr />
      {rest.join('/')}
    </>
  )
}

/** "Level 3" pill in the level's colour. */
export function LevelBadge({ level, size = 'md', className }: { level: OntarioLevel; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full border font-bold leading-none',
        size === 'lg' && 'h-9 px-4 text-base',
        size === 'md' && 'h-7 px-3 text-sm',
        size === 'sm' && 'h-6 px-2.5 text-xs',
        LEVEL_TONES[level.tone],
        className,
      )}
    >
      {level.label}
    </span>
  )
}

/** Marks, percentage and Ontario level for each achievement-chart category in the quiz. */
export function CategoryMarksTable({ marks, className }: { marks: QuizMarks; className?: string }) {
  const rows = SECTION_ORDER.flatMap((c): { category: AchievementCategory; earned: number; possible: number }[] => {
    const m = marks.byCategory[c]
    return m && m.possible > 0 ? [{ category: c, ...m }] : []
  })
  if (rows.length === 0) return null
  return (
    <table className={cx('w-full border-collapse text-left text-[0.98rem]', className)}>
      <caption className="sr-only">Marks by achievement category</caption>
      <thead>
        <tr className="border-b border-line text-xs font-bold uppercase tracking-wide text-muted">
          <th scope="col" className="py-2 pr-3 font-bold">
            Category
          </th>
          <th scope="col" className="px-2 py-2 text-right font-bold">
            Marks
          </th>
          <th scope="col" className="px-2 py-2 text-right font-bold">
            %
          </th>
          <th scope="col" className="py-2 pl-2 text-right font-bold">
            Level
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((r) => {
          const pct = marksPercent(r.earned, r.possible)
          return (
            <tr key={r.category}>
              <th scope="row" className="py-3 pr-3 font-semibold text-ink">
                <span className="max-sm:hidden">{CATEGORY_LABEL[r.category]}</span>
                <abbr title={CATEGORY_LABEL[r.category]} className="no-underline sm:hidden">
                  {CATEGORY_SHORT[r.category]}
                </abbr>
              </th>
              <td className="px-2 py-3 text-right tabular-nums text-ink">
                {r.earned}/{r.possible}
              </td>
              <td className="px-2 py-3 text-right tabular-nums text-ink">{pct}%</td>
              <td className="py-3 pl-2 text-right">
                <LevelBadge level={ontarioLevel(pct)} size="sm" />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
