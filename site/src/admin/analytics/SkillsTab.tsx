/**
 * Skills and answers: first-try accuracy per skill by difficulty and by mode, time per question,
 * hints and blank answers, mastery reached, the most common mistakes (labelled from the bundled
 * skills), and the other practice modes (skill practice, review, challenge): started, how far,
 * finished and the scores.
 */
import { Fragment } from 'react'
import { Panel } from '../parts'
import { Bars, ChartBlock, DataTable, Empty, HIDDEN, LineChart, MasterySpread, ReachCurve, StatGrid, StatTile } from './charts'
import { EMPTY, fmtCount, fmtDay, fmtDuration, fmtPct, reachLabel, share } from './chartMath'
import { ScoreSpread } from './LessonDetail'
import {
  MODES,
  MODE_LABELS,
  NOT_IN_BUILD,
  OTHER_AREAS,
  accuracy,
  areaStats,
  mistakeRows,
  skillStats,
  type SkillStats,
  type TabContext,
  type Tally,
} from './model'

/** A familiar, proficient or mastered count; null when the skill's mastery spread is hidden. */
const masteryCell = (n: number | null): string => (n === null ? HIDDEN : fmtCount(n))

export function SkillsTab({ ctx }: { ctx: TabContext }) {
  const { report, counts, filters, o } = ctx
  const inUnit = (s: SkillStats) => !filters.unit || (s.lessonId !== null && o.lessons.get(s.lessonId)?.unitId === filters.unit)
  const skills = skillStats(counts, report, o).filter(inUnit)
  const byLesson = new Map<string, SkillStats[]>()
  for (const s of skills) {
    const key = s.known ? s.lessonName : NOT_IN_BUILD
    byLesson.set(key, [...(byLesson.get(key) ?? []), s])
  }
  const modes = MODES.map((mode) => {
    const t: Tally = { n: 0, correct: 0 }
    for (const s of skills) {
      t.n += s.byMode[mode]?.n ?? 0
      t.correct += s.byMode[mode]?.correct ?? 0
    }
    const sec = skills.reduce((a, s) => a + counts.get('answer.sec', s.id, mode), 0)
    const blanks = skills.reduce((a, s) => a + counts.get('blank', s.id, mode), 0)
    return { mode, t, sec, blanks }
  }).filter((m) => m.t.n > 0 || m.blanks > 0)
  const skillIds = new Set(skills.map((s) => s.id))
  // only the rows shown are labelled (a label can take a few generated problems)
  const keep = filters.unit ? (id: string) => skillIds.has(id) : undefined
  const mistakesE = mistakeRows(counts, report, 'everyone', { o, limit: 20, keep })
  const mistakesF = mistakeRows(counts, report, 'accounts', { o, limit: 20, keep })

  return (
    <div className="space-y-4">
      <Panel title="Answers">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartBlock title="First tries per day" note="Every question answered for the first time, in any mode.">
            <LineChart
              labels={report.range.days.map((d) => fmtDay(d))}
              series={[{ label: 'First tries', values: report.daily.answer }]}
              ariaLabel="First tries per day"
            />
          </ChartBlock>
          <ChartBlock title="By mode">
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
          </ChartBlock>
        </div>
      </Panel>

      <Panel title="Skills">
        <p className="mb-3 text-sm text-muted">
          Everyone: first tries in these dates; browsers that first reached familiar, proficient or mastered in these dates. Account holders: every account’s
          level now.
        </p>
        <DataTable
          head={[
            'Skill',
            'First tries',
            'Right first time',
            'Easier',
            'Standard',
            'Harder',
            'Time per question',
            'Hints',
            'Blank',
            'Familiar',
            'Proficient',
            'Mastered',
            'Accounts by level',
          ]}
          rows={[...byLesson.entries()].flatMap(([lesson, list]) => [
            { group: lesson },
            ...list.map((s) => [
              <Fragment key="n">{s.name}</Fragment>,
              fmtCount(s.all.n),
              fmtPct(accuracy(s.all)),
              fmtPct(accuracy(s.byDifficulty[0])),
              fmtPct(accuracy(s.byDifficulty[1])),
              fmtPct(accuracy(s.byDifficulty[2])),
              fmtDuration(s.secPerAnswer),
              fmtCount(s.hints),
              fmtCount(s.blanks),
              ...s.mastery.map(masteryCell),
              s.accounts ? <MasterySpread key="m" cells={s.accounts} /> : EMPTY,
            ]),
          ])}
        />
      </Panel>

      <Panel title="Most common mistakes">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartBlock title="Everyone" note="Wrong answers that matched a known mistake, in these dates.">
            <Bars
              items={mistakesE.map((m) => ({ key: m.key, label: `${m.label} (${m.skillName})`, value: m.times }))}
              valueHead="Times"
              empty="No mistakes counted."
            />
          </ChartBlock>
          <ChartBlock title="Account holders" note="Times made, summed over accounts, with how many accounts made it.">
            <Bars
              items={mistakesF.map((m) => ({ key: m.key, label: `${m.label} (${m.skillName})`, value: m.times, note: `${fmtCount(m.accounts)} accounts` }))}
              valueHead="Times"
              empty="No mistakes saved by accounts."
            />
          </ChartBlock>
        </div>
      </Panel>

      <OtherModes ctx={ctx} />
    </div>
  )
}

function OtherModes({ ctx }: { ctx: TabContext }) {
  const rows = OTHER_AREAS.map(({ area }) => areaStats(ctx.counts, ctx.report, area))
  return (
    <Panel title="Other practice modes">
      <StatGrid className="mb-4">
        {rows.map((r) => (
          <StatTile key={r.area} label={r.label} value={fmtCount(r.sets)} hint={`sets started, ${fmtCount(r.done)} finished`} />
        ))}
      </StatGrid>
      <DataTable
        head={['Mode', 'Browsers started', 'Browsers finished', 'Finish rate', 'Accounts started', 'Accounts finished']}
        rows={rows.map((r) => [
          r.label,
          fmtCount(r.started),
          fmtCount(r.finished),
          fmtPct(share(r.finished, r.started)),
          r.accounts ? fmtCount(r.accounts[0]) : EMPTY,
          r.accounts ? fmtCount(r.accounts[1]) : EMPTY,
        ])}
      />
      <p className="mt-2 text-xs text-faint">
        A browser counts once per skill, lesson or course, the first time it starts or finishes in these dates. Accounts: every account that ever started or
        finished one; skill practice isn’t in the account figures.
      </p>
      {rows.map((r) =>
        r.started > 0 || r.done > 0 ? (
          <div key={r.area} className="mt-6 border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-ink">{r.label}</h3>
            <div className="mt-3 grid gap-6 lg:grid-cols-2">
              <ChartBlock
                title="Question by question"
                note="Share of browsers who started and answered at least this many questions, every set together (sets differ in length)."
              >
                <ReachCurve
                  labels={r.reach.map((p) => reachLabel(p.bucket))}
                  values={r.reach.map((p) => p.value)}
                  ariaLabel={`${r.label}, question by question: ${fmtCount(r.finished)} of ${fmtCount(r.started)} finished`}
                />
              </ChartBlock>
              <ChartBlock title="Scores" note="Every finished set.">
                <ScoreSpread scores={r.scores} />
              </ChartBlock>
            </div>
          </div>
        ) : null,
      )}
    </Panel>
  )
}
