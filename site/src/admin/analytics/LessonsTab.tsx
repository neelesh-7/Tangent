/**
 * Lessons, grouped by unit: who opened each lesson, started and finished its video (the site's
 * 90 % rule), watch time, and its practice set started and finished. Every published lesson is
 * listed; a lesson counted but not in this dashboard build is listed last. Then the answers (first
 * tries per day and by mode), the most common mistakes with the lesson each came from, and Review
 * (practice your mistakes, plus check-ins on questions answered right a while ago).
 */
import { cx } from '../../components/ui/cx'
import { STALE_BUILD_HINT } from '../adminApi'
import { Panel } from '../parts'
import { Bars, ChartBlock, DataTable, Empty, LineChart, ReachCurve, StatGrid, StatTile } from './charts'
import { EMPTY, fmtCount, fmtCountOf, fmtDay, fmtDuration, fmtPct, reachLabel, share } from './chartMath'
import { MistakeLabel, ScoreSpread } from './LessonDetail'
import {
  MODES,
  MODE_LABELS,
  NOT_IN_BUILD,
  UNIT_STEPS,
  accuracy,
  answerTotals,
  lessonGroups,
  lessonOfGenerator,
  mistakeAccounts,
  mistakeRows,
  PRACTICE_START_NOTE,
  reviewStats,
  WATCH_BEFORE_NOTE,
  type LessonStats,
  type TabContext,
} from './model'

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
          {/* the unit tables below count practice starts */}
          <p className="mt-4 text-xs text-faint">{PRACTICE_START_NOTE}</p>
        </Panel>
      ) : (
        <Panel title="Account holders">
          <p className="text-sm text-muted">
            Exact figures from {fmtCountOf(report.learners.accounts, 'account')} with saved progress (admins left out), over everything they have done, not
            only the dates above. Watching counts how much of each video accounts have played. {WATCH_BEFORE_NOTE} {PRACTICE_START_NOTE}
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

      {everyone ? <Answers ctx={ctx} /> : null}
      <Mistakes ctx={ctx} />
      <Review ctx={ctx} />
    </div>
  )
}

/** Keeps the lessons of the chosen unit (with no unit chosen, every lesson, those this build doesn't know included). */
function lessonInUnit(ctx: TabContext): (lessonId: string | null) => boolean {
  const { filters, o } = ctx
  return (lessonId) => !filters.unit || (lessonId !== null && o.lessons.get(lessonId)?.unitId === filters.unit)
}

/** First tries per day, and by mode (Everyone only: account figures have no answers). */
function Answers({ ctx }: { ctx: TabContext }) {
  const { report, counts, filters, o } = ctx
  const inUnit = lessonInUnit(ctx)
  const answers = answerTotals(counts, (id) => inUnit(lessonOfGenerator(id, o)))
  const modes = MODES.map((mode) => ({
    mode,
    t: answers.byMode[mode] ?? { n: 0, correct: 0 },
    sec: answers.secByMode[mode] ?? 0,
    blanks: answers.blanksByMode[mode] ?? 0,
  })).filter((m) => m.t.n > 0 || m.blanks > 0)
  return (
    <Panel title="Answers">
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartBlock title="First tries per day" note="Every question answered for the first time, in any mode, across the site.">
          <LineChart
            labels={report.range.days.map((d) => fmtDay(d))}
            series={[{ label: 'First tries', values: report.daily.answer }]}
            ariaLabel="First tries per day"
          />
        </ChartBlock>
        <ChartBlock title="By mode" note={filters.unit ? 'Questions from this unit’s lessons.' : undefined}>
          {modes.length === 0 ? (
            <Empty>No answers counted in these dates.</Empty>
          ) : (
            <DataTable
              head={['Mode', 'First tries', 'Right first time', 'Time per question', 'Blank or “Show me how”']}
              rows={modes.map((m) => [
                MODE_LABELS[m.mode],
                fmtCount(m.t.n),
                fmtPct(accuracy(m.t)),
                m.t.n > 0 ? fmtDuration(m.sec / m.t.n) : EMPTY,
                fmtCount(m.blanks),
              ])}
            />
          )}
          {answers.retired > 0 ? (
            <p className="mt-2 text-xs text-faint">
              Practice includes {fmtCountOf(answers.retired, 'first try', 'first tries')} from practice pages the site no longer has.
            </p>
          ) : null}
        </ChartBlock>
      </div>
    </Panel>
  )
}

/** The most common mistakes, with the lesson each came from. */
function Mistakes({ ctx }: { ctx: TabContext }) {
  const { report, counts, filters, o } = ctx
  const everyone = filters.source === 'everyone'
  const mistakes = mistakeRows(counts, report, filters.source, { o, limit: 20, keep: lessonInUnit(ctx) })
  return (
    <Panel title="Most common mistakes">
      <p className="mb-3 text-sm text-muted">
        {everyone
          ? 'Wrong answers that matched a known mistake, in these dates.'
          : 'Times made, summed over every account’s history, with how many accounts made it.'}
      </p>
      <Bars
        items={mistakes.map((m) => ({ key: m.key, label: <MistakeLabel mistake={m} withLesson />, value: m.times, note: mistakeAccounts(m) }))}
        valueHead="Times"
        empty={everyone ? 'No mistakes counted.' : 'No mistakes saved by accounts.'}
      />
    </Panel>
  )
}

/** Review: practice your mistakes, plus check-ins on questions answered right a while ago. */
function Review({ ctx }: { ctx: TabContext }) {
  const { report, counts, filters } = ctx
  const r = reviewStats(counts, report)
  const intro = 'Practice your mistakes, plus check-ins on questions answered right a while ago.'
  if (filters.source === 'accounts') {
    return (
      <Panel title="Review">
        <p className="mb-3 text-sm text-muted">{intro}</p>
        <StatGrid>
          <StatTile label="Accounts that started one" value={fmtCount(r.accounts[0])} hint={`${fmtCount(r.accounts[1])} finished one`} />
        </StatGrid>
      </Panel>
    )
  }
  return (
    <Panel title="Review">
      <p className="mb-3 text-sm text-muted">{intro}</p>
      <StatGrid>
        <StatTile label="Sets started" value={fmtCount(r.sets)} hint={`${fmtCount(r.done)} finished`} />
        <StatTile label="Browsers that started one" value={fmtCount(r.started)} hint={`${fmtCount(r.finished)} finished one (${fmtPct(share(r.finished, r.started))})`} />
      </StatGrid>
      <p className="mt-2 text-xs text-faint">
        {filters.unit ? 'These cover every unit, not only the one chosen. ' : ''}A browser counts once for each lesson’s review and once for a mixed one, the first time it starts or finishes it in
        these dates.
      </p>
      {r.started > 0 || r.done > 0 ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <ChartBlock
            title="Question by question"
            note="Share of browsers who started a review and answered at least this many questions, every review together (they differ in length)."
          >
            <ReachCurve
              labels={r.reach.map((p) => reachLabel(p.bucket))}
              values={r.reach.map((p) => p.value)}
              ariaLabel={`Review, question by question: ${fmtCount(r.finished)} of ${fmtCount(r.started)} finished`}
            />
          </ChartBlock>
          <ChartBlock title="Scores" note="Every finished review.">
            <ScoreSpread scores={r.scores} />
          </ChartBlock>
        </div>
      ) : null}
    </Panel>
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
