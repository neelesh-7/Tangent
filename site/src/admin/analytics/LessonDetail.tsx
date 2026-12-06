/**
 * One lesson: how much of the video people played (a curve by tenths), who studied it each day,
 * Rewatch and shared-link jumps, load errors, its practice set question by question with the score
 * spread, and how its questions go: first tries right, by difficulty, time, hints, blanks (every
 * mode added up) and the most common mistakes.
 */
import { MathText } from '../../components/math/MathText'
import { BANDS } from '../../lib/stats/contract'
import { mathTextToPlain } from '../mathPlain'
import { Notice, Panel } from '../parts'
import { useSeries } from './analyticsApi'
import { Bars, ChartBlock, Histogram, LineChart, ReachCurve, StatGrid, StatTile } from './charts'
import { BAND_LABELS, LEVEL_LABELS, fmtCount, fmtCountOf, fmtDay, fmtDuration, fmtPct, reachLabel } from './chartMath'
import type { BarItem } from './charts'
import {
  accuracy,
  answerTotals,
  blankAnswers,
  lessonFromRoute,
  lessonOfGenerator,
  lessonStats,
  mistakeAccounts,
  mistakeRows,
  PRACTICE_START_NOTE,
  secPerAnswer,
  unitTitle,
  WATCH_BEFORE_NOTE,
  type MistakeRow,
  type Spread,
  type TabContext,
} from './model'

export function LessonDetail({ ctx, lessonKey }: { ctx: TabContext; lessonKey: string | undefined }) {
  const { filters, href, o } = ctx
  const id = lessonFromRoute(lessonKey, o)
  if (!id) {
    return (
      <Panel title="Lesson not found">
        <Notice tone="warning">
          This dashboard doesn't know that lesson. It may have been published after the dashboard was built.{' '}
          <a href={href('lessons')} className="font-medium underline">
            See every lesson
          </a>
        </Notice>
      </Panel>
    )
  }
  return <LessonView key={`${id}|${filters.source}`} ctx={ctx} lessonId={id} />
}

function LessonView({ ctx: c, lessonId }: { ctx: TabContext; lessonId: string }) {
  const { report, counts, href, o } = c
  const everyone = c.filters.source === 'everyone'
  const l = lessonStats(lessonId, counts, report, c.filters.source, o)
  const lesson = o.lessons.get(lessonId)
  const answers = answerTotals(counts, (id) => lessonOfGenerator(id, o) === lessonId)
  const mistakes = mistakeRows(counts, report, c.filters.source, { o, limit: 10, keep: (id) => id === lessonId })
  const unit = lesson ? unitTitle(lesson.unitId, o) : ''
  const who = everyone ? 'browsers' : 'accounts'
  // account figures cover all time, not the dates chosen
  const nobody = everyone ? 'Nobody started in these dates.' : 'No account has started yet.'

  return (
    <div className="space-y-6">
      <div>
        <a href={href('lessons')} className="inline-flex min-h-11 items-center text-body font-medium text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
          ← Every lesson
        </a>
        <h2 className="mt-3 text-medium text-ink [overflow-wrap:anywhere]">{l.name}</h2>
        {unit ? <p className="mt-3 text-body text-muted">{unit}</p> : null}
        {everyone ? null : (
          <p className="mt-1 text-xs text-faint">
            Account holders: exact figures over everything they have done, not only the dates above. Admins are left out.
          </p>
        )}
      </div>

      <Panel title="Video">
        <StatGrid>
          {everyone ? <StatTile label="Opened the lesson" value={fmtCount(l.opened)} hint={`${fmtCountOf(l.views, 'open')} in all`} /> : null}
          <StatTile
            label="Started the video"
            value={fmtCount(l.started)}
            hint={everyone ? `${fmtCount(l.neverPlayed)} opened it but never played it` : 'accounts'}
          />
          <StatTile label="Finished it (90%)" value={fmtCount(l.finished)} hint={`${fmtPct(l.finishRate)} of those who started`} />
          <StatTile label="Watch time" value={fmtDuration(l.watchSec)} />
          {everyone ? <StatTile label="Rewatch and link jumps" value={fmtCount(l.jumps)} hint="opened at a set time (?t=)" /> : null}
          {everyone ? <StatTile label="Video load errors" value={fmtCount(l.errors)} /> : null}
        </StatGrid>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <ChartBlock title="How far into the video" note={`Share of ${who} who started the video and played at least this much of it. ${WATCH_BEFORE_NOTE}`}>
            <ReachCurve
              labels={l.reach.map((_, k) => `${k * 10}%`)}
              values={l.reach}
              ariaLabel={`How far into the video: ${fmtPct(l.finishRate)} played 90%`}
              unitWord={who}
              empty={nobody}
            />
          </ChartBlock>
          {everyone ? <StudyingPerDay ctx={c} lessonId={lessonId} /> : null}
        </div>
      </Panel>

      <Panel title="Practice set">
        <StatGrid>
          <StatTile label="Started" value={fmtCount(l.practiceStarted)} hint={who} />
          <StatTile label="Finished" value={fmtCount(l.practiceFinished)} hint={`${fmtPct(l.practiceRate)} of those who started`} />
          {l.bonus !== null ? (
            <StatTile label="Saved by the bonus question" value={fmtCount(l.bonus)} hint="finished sets where it made up for the one miss" />
          ) : null}
        </StatGrid>
        <p className="mt-2 text-xs text-faint">{PRACTICE_START_NOTE}</p>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <ChartBlock title="Question by question" note={`Share of ${who} who started the set and answered at least this many questions.`}>
            <ReachCurve
              labels={l.practiceReach.map((p) =>
                everyone ? reachLabel(p.bucket) : p.bucket === 100 ? 'Finished' : p.bucket === 0 ? 'Started' : `Answered ${p.bucket}`,
              )}
              values={l.practiceReach.map((p) => p.value)}
              ariaLabel={`Practice set progress: ${fmtCount(l.practiceFinished)} of ${fmtCount(l.practiceStarted)} finished`}
              unitWord={who}
              empty={nobody}
            />
          </ChartBlock>
          <ChartBlock title="Scores" note={everyone ? 'Every finished set.' : 'Each account’s best finished set.'}>
            <ScoreSpread scores={l.scores} />
          </ChartBlock>
        </div>
      </Panel>

      <Panel title={everyone ? 'Questions' : 'Mistakes'}>
        {everyone ? (
          <>
            <StatGrid>
              <StatTile label="First tries" value={fmtCount(answers.all.n)} hint="in practice, review and tests" />
              <StatTile
                label="Right first time"
                value={fmtPct(accuracy(answers.all))}
                hint={`Easier ${fmtPct(accuracy(answers.byDifficulty[0]))} · Standard ${fmtPct(accuracy(answers.byDifficulty[1]))} · Harder ${fmtPct(accuracy(answers.byDifficulty[2]))}`}
              />
              <StatTile label="Time per question" value={fmtDuration(secPerAnswer(answers))} />
              <StatTile label="Hints used" value={fmtCount(answers.hints)} hint={`${fmtCount(blankAnswers(answers))} left blank or “Show me how”`} />
            </StatGrid>
            <p className="mt-2 text-xs text-faint">Every question from this lesson answered for the first time in these dates, in any mode.</p>
          </>
        ) : null}
        <div className={everyone ? 'mt-5' : undefined}>
          <ChartBlock
            title="Most common mistakes"
            note={everyone ? 'Wrong answers that matched a known mistake.' : 'Times made, summed over accounts, with how many accounts made it.'}
          >
            <Bars
              items={mistakes.map((m): BarItem => ({ key: m.key, label: <MistakeLabel mistake={m} />, value: m.times, note: mistakeAccounts(m) }))}
              valueHead="Times"
              empty="No mistakes counted."
            />
          </ChartBlock>
        </div>
      </Panel>
    </div>
  )
}

/**
 * A mistake's label in a bar list. It is the generator's own words in content markdown ("Wrote
 * $h(x)$ instead of $h'(x)$"), so its maths is drawn the way students see it (it showed the dollar
 * signs and LaTeX), with the label in plain text as its tooltip ("Wrote h(x) instead of h′(x)"),
 * since the bar cuts a long one short. It is spoken: in "Show as table" it is the row's header,
 * whose name the browser builds from its content, and Chrome leaves KaTeX's MathML out of that name
 * ("Wrote as"), so screen readers get the words instead. Those words sit in an sr-only span placed
 * at the end of the whole label; `relative` keeps it inside the bar's cut-short cell, which clips
 * it, rather than placed on the page, where it ran past a phone's edge and widened the page.
 * `withLesson` adds the lesson it came from.
 */
export function MistakeLabel({ mistake, withLesson = false }: { mistake: MistakeRow; withLesson?: boolean }) {
  const lesson = withLesson ? ` (${mistake.lessonName})` : ''
  return (
    <span title={`${mathTextToPlain(mistake.label)}${lesson}`} className="relative">
      <MathText source={mistake.label} spoken />
      {lesson}
    </span>
  )
}

/** Score bands and Ontario levels, small cells hidden. */
export function ScoreSpread({ scores }: { scores: Spread }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="mb-1 text-sm font-medium text-muted">Score (%)</p>
        <Histogram bins={BANDS.map((_, i) => ({ label: BAND_LABELS[i], value: scores.bands[i] ?? null }))} height={90} empty="Nothing finished yet." />
      </div>
      <div>
        <p className="mb-1 text-sm font-medium text-muted">Level</p>
        <Histogram
          bins={LEVEL_LABELS.map((label, i) => ({ label: label.replace('Level ', ''), value: scores.levels[i] ?? null }))}
          height={90}
          empty="Nothing finished yet."
        />
      </div>
    </div>
  )
}

function StudyingPerDay({ ctx, lessonId }: { ctx: TabContext; lessonId: string }) {
  const { data, error } = useSeries('lesson.day', lessonId, ctx.filters.from, ctx.filters.to, ctx.onAuthLost)
  return (
    <ChartBlock title="Studying it each day" note="Browsers that opened this lesson each day.">
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : !data ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <LineChart
          labels={data.days.map((d) => fmtDay(d))}
          series={[{ label: 'Browsers', values: data.buckets[0] ?? data.days.map(() => 0) }]}
          ariaLabel="Browsers studying this lesson each day"
        />
      )}
    </ChartBlock>
  )
}
