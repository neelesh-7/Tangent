import type { MasteryLevel } from '../../lib/progress/types'
import { isLevelUp } from '../../lib/progress/mastery'
import { getLesson, getSkill } from '../../content/index'
import { MasterySquares } from '../progress/MasterySquares'
import { numberedLessonTitle } from '../progress/names'
import { cx } from '../ui/cx'
import { ArrowRightIcon } from '../ui/Icon'
import { percent } from './format'
import { MASTERY_LABEL, type SkillRow } from './skillRows'

function LevelChange({ before, after }: { before?: MasteryLevel; after: MasteryLevel }) {
  // Not started → Attempted is no change (any answer, even a blank, earns Attempted), the same as the Activity log says
  const up = before !== undefined && isLevelUp(before, after)
  const changed = before !== undefined && (up || isLevelUp(after, before))
  return (
    <span className="inline-flex items-center gap-2 text-body">
      {changed ? (
        <>
          <span aria-hidden="true" className="inline-flex opacity-70">
            <MasterySquares levels={[before]} size="md" />
          </span>
          <ArrowRightIcon size={14} className={up ? 'text-success' : 'text-warning'} />
        </>
      ) : null}
      <MasterySquares levels={[after]} size="md" />
      <span className={cx('font-medium', changed ? (up ? 'text-success' : 'text-warning') : 'text-ink')}>{MASTERY_LABEL[after]}</span>
      {changed ? <span className="sr-only">{up ? ', up from ' : ', down from '}{MASTERY_LABEL[before]}</span> : null}
    </span>
  )
}

/**
 * The bar's fill by score: the mark colours (3:1 or more against the line-strong track, the page and
 * the panels in both themes; assessColours.test.ts), with the percentage beside it in words, so the
 * bar never speaks by colour alone.
 */
function barTone(pct: number): string {
  return pct >= 70 ? 'bg-success-mark' : pct >= 40 ? 'bg-warning-mark' : 'bg-danger-mark'
}

/**
 * The lesson ("1.4 The Chain Rule") of each row whose skill title another row shares (several lessons
 * have a "Find the mistake" skill), by skill id. Rows with a title of their own are left out.
 */
function lessonsForSharedTitles(rows: readonly SkillRow[]): Map<string, string> {
  const title = (id: string) => getSkill(id)?.title ?? id
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(title(row.skillId), (counts.get(title(row.skillId)) ?? 0) + 1)
  const out = new Map<string, string>()
  for (const row of rows) {
    if ((counts.get(title(row.skillId)) ?? 0) < 2) continue
    const lessonId = getSkill(row.skillId)?.lessonId
    if (lessonId && getLesson(lessonId)) out.set(row.skillId, numberedLessonTitle(lessonId))
  }
  return out
}

/** Per-skill score with the mastery level after the session, one row per skill with 1 px lines. */
export function SkillBreakdown({ rows, className }: { rows: SkillRow[]; className?: string }) {
  if (rows.length === 0) return null
  const lessons = lessonsForSharedTitles(rows)
  return (
    <ul role="list" className={cx('divide-y divide-line border-y border-line', className)}>
      {rows.map((row) => {
        const skill = getSkill(row.skillId)
        const pct = percent(row.correct, row.total)
        const lesson = lessons.get(row.skillId)
        return (
          // one line from 1280 px (the skill, its bar, its level); below that the skill on top, the bar and level under it
          <li key={row.skillId} className="flex flex-col gap-2.5 py-4 xl:flex-row xl:items-center xl:gap-6">
            <div className="min-w-0 flex-1">
              <p className="text-body font-medium text-ink">
                {skill?.title ?? row.skillId}
                {/* the lesson tells apart skills of the same name ("Find the mistake" in several lessons) */}
                {lesson ? <span className="font-normal text-muted"> · {lesson}</span> : null}
              </p>
              <p className="text-body text-muted">
                {row.correct} of {row.total} correct
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 xl:contents">
              <div className="flex w-full max-w-64 items-center gap-3 xl:w-44" aria-hidden="true">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-line-strong">
                  <div className={cx('h-full rounded-full', barTone(pct))} style={{ width: pct === 0 ? 0 : `${Math.max(pct, 3)}%` }} />
                </div>
                <span className="w-12 text-right text-body font-medium tabular-nums text-ink">{pct}%</span>
              </div>
              {row.levelAfter ? (
                <div className="xl:w-56 xl:text-right">
                  <LevelChange before={row.levelBefore} after={row.levelAfter} />
                </div>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
