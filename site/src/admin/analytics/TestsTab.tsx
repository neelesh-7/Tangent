/**
 * Unit tests and the exam: started, how far in while the clock ran, handed in, ran out of time,
 * never handed in, the answered share at hand-in, levels R to 4, the achievement-chart categories,
 * the untimed version question by question, and the exam by part.
 */
import { CATEGORIES } from '../../lib/stats/contract'
import { Panel } from '../parts'
import { Bars, ChartBlock, DataTable, Empty, Histogram, LineChart, ReachCurve, StatGrid, StatTile } from './charts'
import { LEVEL_LABELS, fmtCount, fmtCountOf, fmtDay, fmtPct, reachLabel, share } from './chartMath'
import { ScoreSpread } from './LessonDetail'
import { examStats, testUnitIds, unitTestStats, type ExamStats, type Spread, type TabContext, type TimedStats } from './model'

const CATEGORY_NAMES: Record<string, string> = { KU: 'Knowledge', APP: 'Application', TH: 'Thinking', COM: 'Communication' }

export function TestsTab({ ctx }: { ctx: TabContext }) {
  const { report, counts, filters, o } = ctx
  const everyone = filters.source === 'everyone'
  const units = testUnitIds(counts, report, filters.unit, o).map((id) => unitTestStats(id, counts, report, filters.source, o))
  const courses = filters.unit ? o.courses.filter((c) => o.unitById.get(filters.unit ?? '')?.courseId === c.id) : o.courses
  const exams = courses.map((c) => examStats(c.id, counts, report, filters.source, o))
  const days = report.range.days.map((d) => fmtDay(d))
  const who = everyone ? 'browsers' : 'accounts'

  return (
    <div className="space-y-6">
      {everyone ? (
        <Panel title="Tests per day">
          <LineChart
            labels={days}
            series={[
              { label: 'Unit tests started', values: report.daily['test.start'] },
              { label: 'Unit tests handed in', values: report.daily['test.done'] },
            ]}
            ariaLabel="Timed unit tests started and handed in per day"
          />
          <p className="mt-2 text-xs text-faint">Exams handed in during these dates: {fmtCount(report.daily['exam.done'].reduce((a, b) => a + b, 0))}.</p>
        </Panel>
      ) : (
        <Panel title="Account holders">
          <p className="text-sm text-muted">
            Exact figures from {fmtCountOf(report.learners.accounts, 'account')} with saved progress (admins left out), over everything they have done. Each
            account counts once per test; its score is its best hand-in.
          </p>
        </Panel>
      )}

      {units.map((u) => (
        <Panel key={u.id} title={`${u.name} · unit test`}>
          {!u.known ? <p className="mb-3 text-sm text-muted">Counted, but not in this dashboard build.</p> : null}
          <Timed t={u.timed} who={who} />
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {u.categories ? <Categories cats={u.categories} /> : null}
            <ChartBlock title="Untimed version" note="The practice version, with no clock.">
              <StatGrid className="lg:grid-cols-2">
                <StatTile label="Started" value={fmtCount(u.untimed.started)} hint={who} />
                <StatTile
                  label="Finished"
                  value={fmtCount(u.untimed.finished)}
                  hint={`${fmtPct(share(u.untimed.finished, u.untimed.started))} of those who started`}
                />
              </StatGrid>
              {u.untimed.reach && u.untimed.started > 0 ? (
                <div className="mt-4">
                  <ReachCurve
                    labels={u.untimed.reach.map((p) => reachLabel(p.bucket))}
                    values={u.untimed.reach.map((p) => p.value)}
                    ariaLabel="Untimed unit test, question by question"
                  />
                </div>
              ) : null}
            </ChartBlock>
          </div>
        </Panel>
      ))}

      {exams.map((e) => (
        <Exam key={e.id} e={e} who={who} />
      ))}
    </div>
  )
}

function Timed({ t, who }: { t: TimedStats; who: string }) {
  const everyone = who === 'browsers'
  if (t.started === 0 && t.handedIn === 0 && (t.sessions ?? 0) === 0) {
    // account figures cover all time, not the dates chosen
    return <Empty>{everyone ? 'No timed test started in these dates.' : 'No account has started it yet.'}</Empty>
  }
  const levels = t.scores.levels
  return (
    <div>
      <StatGrid>
        <StatTile label="Started" value={fmtCount(t.started)} hint={everyone ? `browsers; ${fmtCountOf(t.sessions, 'test')} in all` : who} />
        <StatTile
          label="Handed in"
          value={fmtCount(t.handedIn)}
          hint={everyone ? 'tests, retakes included' : `${fmtPct(share(t.handedIn, t.started))} of those who started`}
        />
        <StatTile label="Ran out of time" value={fmtCount(t.timedOut)} hint={everyone ? 'tests' : who} />
        {everyone ? (
          <StatTile label="Not handed in" value={fmtCount(t.abandoned)} hint={`of the ${fmtCountOf(t.sessions, 'test')} started`} />
        ) : (
          <StatTile label="Never handed in" value={fmtCount(t.abandoned)} hint="accounts that started it" />
        )}
      </StatGrid>
      <div className="mt-5 grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {t.running ? (
          <ChartBlock title="How far in while the clock ran" note="Browsers that started and answered at least this share of the questions.">
            <Bars
              items={[0, 1, 2, 3].map((i) => ({
                key: String(i),
                label: `${(i + 1) * 25}% answered`,
                value: t.running?.[i] ?? 0,
                note: fmtPct(share(t.running?.[i] ?? 0, t.started)),
              }))}
              max={Math.max(1, t.started)}
            />
          </ChartBlock>
        ) : null}
        {t.answered ? (
          <ChartBlock title="Answered at hand-in" note="Share of the questions answered, per hand-in.">
            <Histogram bins={[0, 25, 50, 75, 100].map((b, i) => ({ label: b === 0 ? 'Under 25%' : `${b}%`, value: t.answered?.[i] ?? 0 }))} height={90} />
          </ChartBlock>
        ) : null}
        <ChartBlock title="Levels" note={who === 'browsers' ? 'Every hand-in.' : 'Each account’s best hand-in.'}>
          <Histogram
            bins={LEVEL_LABELS.map((label, i) => ({ label: label.replace('Level ', ''), value: levels[i] }))}
            height={90}
            empty="Nothing handed in yet."
          />
        </ChartBlock>
      </div>
    </div>
  )
}

function Categories({ cats }: { cats: Record<string, Spread> }) {
  const rows = CATEGORIES.map((cat) => {
    const levels = cats[cat]?.levels ?? [0, 0, 0, 0, 0]
    return { cat, levels, empty: levels.every((v) => v === 0) }
  })
  return (
    <ChartBlock title="By category" note="Levels per achievement-chart category, every hand-in.">
      {rows.every((r) => r.empty) ? (
        <Empty>Nothing handed in yet.</Empty>
      ) : (
        <DataTable
          head={['Category', ...LEVEL_LABELS.map((l) => l.replace('Level ', 'L'))]}
          rows={rows.map((r) => [CATEGORY_NAMES[r.cat] ?? r.cat, ...r.levels.map((v) => (v === null ? 'Hidden' : fmtCount(v)))])}
        />
      )}
    </ChartBlock>
  )
}

function Exam({ e, who }: { e: ExamStats; who: string }) {
  return (
    <Panel title={`${e.name} · exam`}>
      <Timed t={e.timed} who={who} />
      {e.parts || e.categories ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {e.parts ? (
            <ChartBlock title="By part" note="One part per unit: levels on that part, every hand-in.">
              {e.parts.every((p) => p.scores.levels.every((b) => b === 0)) ? (
                <Empty>Nothing handed in yet.</Empty>
              ) : (
                <DataTable
                  head={['Part', ...LEVEL_LABELS.map((l) => l.replace('Level ', 'L'))]}
                  rows={e.parts.map((p) => [p.name, ...p.scores.levels.map((v) => (v === null ? 'Hidden' : fmtCount(v)))])}
                />
              )}
            </ChartBlock>
          ) : null}
          {e.categories ? <Categories cats={e.categories} /> : null}
        </div>
      ) : null}
      {e.timed.handedIn > 0 ? (
        <div className="mt-6">
          <ChartBlock title="Scores">
            <ScoreSpread scores={e.timed.scores} />
          </ChartBlock>
        </div>
      ) : null}
    </Panel>
  )
}
