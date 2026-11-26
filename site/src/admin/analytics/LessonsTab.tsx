/**
 * Lessons, grouped by unit: who opened each lesson, started and finished its video (the site's
 * 90 % rule), watch time, and its practice set started and finished. Every published lesson is
 * listed; a lesson counted but not in this dashboard build is listed last.
 */
import { cx } from '../../components/ui/cx'
import { STALE_BUILD_HINT } from '../adminApi'
import { Panel } from '../parts'
import { ChartBlock, DataTable, LineChart } from './charts'
import { EMPTY, fmtCount, fmtDay, fmtDuration, fmtPct } from './chartMath'
import { NOT_IN_BUILD, UNIT_STEPS, lessonGroups, type LessonStats, type TabContext } from './model'

export function LessonsTab({ ctx }: { ctx: TabContext }) {
  const { report, counts, filters, href, o } = ctx
  const everyone = filters.source === 'everyone'
  const groups = lessonGroups(counts, report, filters.source, filters.unit, o)
  const days = report.range.days.map((d) => fmtDay(d))
  const slugOf = (id: string) => o.lessons.get(id)?.slug

  return (
    <div className="space-y-6">
      {everyone ? (
        <Panel title="Lessons per day">
          <div className="grid gap-6 lg:grid-cols-2">
            <ChartBlock title="Lesson opens and videos started" note="Opens count every time; a video counts once per browser, on the day it was first played.">
              <LineChart
                labels={days}
                series={[
                  { label: 'Lesson opens', values: report.daily['lesson.view'] },
                  { label: 'Videos started', values: report.daily['video.reach:0'] },
                ]}
                ariaLabel="Lesson opens and videos started per day"
              />
            </ChartBlock>
            <ChartBlock title="Watch time" note="Time spent playing lesson videos, every lesson together.">
              <LineChart
                labels={days}
                series={[{ label: 'Watch time', values: report.daily['video.sec'] }]}
                format={(v) => fmtDuration(v)}
                axisFormat={(v) => fmtDuration(v)}
                ariaLabel="Watch time per day"
              />
            </ChartBlock>
          </div>
        </Panel>
      ) : (
        <Panel title="Account holders">
          <p className="text-sm text-muted">
            Exact figures from {fmtCount(report.learners.accounts)} accounts with saved progress (admins left out), over everything they have done, not only the
            dates above. Watching counts from where an account got furthest in each video.
          </p>
        </Panel>
      )}

      {groups.map((g) => (
        <Panel key={g.unitId ?? 'unknown'} title={g.title}>
          {g.unitId && everyone ? <UnitSteps unitId={g.unitId} ctx={ctx} /> : null}
          {g.unitId === null ? (
            <p className="mb-3 text-sm text-muted">
              Counted, but this dashboard was built before these lessons were published, so it doesn't have their titles. {STALE_BUILD_HINT}
            </p>
          ) : null}
          <DataTable
            head={[
              'Lesson',
              ...(everyone ? ['Opened'] : []),
              'Started video',
              'Finished (90%)',
              'Finish rate',
              'Watch time',
              'Started practice',
              'Finished practice',
            ]}
            rows={g.lessons.map((l) => [
              <LessonLink key="l" l={l} to={l.known && slugOf(l.id) ? href('lesson', slugOf(l.id)) : undefined} />,
              ...(everyone ? [fmtCount(l.opened)] : []),
              fmtCount(l.started),
              fmtCount(l.finished),
              <RateCell key="r" rate={l.finishRate} />,
              fmtDuration(l.watchSec),
              fmtCount(l.practiceStarted),
              <span key="p">
                {fmtCount(l.practiceFinished)}
                {l.practiceRate !== null ? <span className="ml-1 text-xs text-faint">{fmtPct(l.practiceRate)}</span> : null}
              </span>,
            ])}
          />
        </Panel>
      ))}
      {groups.length === 0 ? <Panel title={NOT_IN_BUILD}>{EMPTY}</Panel> : null}
    </div>
  )
}

function LessonLink({ l, to }: { l: LessonStats; to: string | undefined }) {
  return to ? (
    // inline-flex min-h-11 min-w-11: a 44 by 44 px target, however narrow the cell squeezes the name
    <a href={to} className="inline-flex min-h-11 min-w-11 items-center font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
      {l.name}
    </a>
  ) : (
    <span className="font-medium text-ink">{l.name}</span>
  )
}

/** A share with a small bar, so the column can be scanned. */
function RateCell({ rate }: { rate: number | null }) {
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset sm:inline-block" aria-hidden="true">
        {rate !== null ? (
          <span className={cx('block h-full rounded-full bg-brand-600 dark:bg-brand-400')} style={{ width: `${Math.round(rate * 100)}%` }} />
        ) : null}
      </span>
      {fmtPct(rate)}
    </span>
  )
}

/** Browsers that reached each step in the unit for the first time in these dates (`unit.reach`). */
function UnitSteps({ unitId, ctx }: { unitId: string; ctx: TabContext }) {
  const values = UNIT_STEPS.map((_, i) => ctx.counts.get('unit.reach', unitId, i))
  if (values.every((v) => v === 0)) return null
  return (
    <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-line bg-surface-2 p-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
      {UNIT_STEPS.map((label, i) => (
        <div key={label}>
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="font-medium tabular-nums text-ink">{fmtCount(values[i])}</dd>
        </div>
      ))}
    </dl>
  )
}
