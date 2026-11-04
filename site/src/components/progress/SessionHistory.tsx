import { useId, useState, type ReactNode } from 'react'
import { sessionScorePct } from '../../lib/progress/selectors'
import type { SessionRecord } from '../../lib/progress/types'
import { formatClock, formatDate, formatDuration } from './format'
import { lessonTitle } from './names'
import { buttonClass, cardClass, cx } from './styles'

const INITIAL_ROWS = 10

function ScorePill({ session }: { session: SessionRecord }) {
  const pct = sessionScorePct(session)
  if (pct === null) return <span className="text-muted">—</span>
  const tone = pct >= 80 ? 'bg-success-soft text-success' : pct >= 50 ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger'
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums', tone)}>{pct}%</span>
      <span className="text-muted tabular-nums">
        {session.correct}/{session.total}
      </span>
    </span>
  )
}

function Table({ caption, head, rows, empty }: { caption: string; head: string[]; rows: ReactNode[][]; empty: string }) {
  const [all, setAll] = useState(false)
  const regionId = useId()
  if (rows.length === 0) return <p className={cx(cardClass, 'p-5 text-sm text-muted')}>{empty}</p>
  const visible = all ? rows : rows.slice(0, INITIAL_ROWS)
  return (
    <div className={cx(cardClass, 'overflow-hidden')}>
      <div id={regionId} role="region" aria-label={caption} tabIndex={0} className="overflow-x-auto focus-visible:outline-offset-[-2px]">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <tr>
              {head.map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((cells, i) => (
              <tr key={i} className="text-ink">
                {cells.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                      {c}
                    </th>
                  ) : (
                    <td key={j} className="px-4 py-3">
                      {c}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > INITIAL_ROWS ? (
        <div className="border-t border-line px-4 py-2.5">
          <button type="button" aria-controls={regionId} aria-expanded={all} onClick={() => setAll((v) => !v)} className={buttonClass('ghost', 'sm')}>
            {all ? 'Show fewer' : `Show all ${rows.length}`}
          </button>
        </div>
      ) : null}
    </div>
  )
}

function usedSec(s: SessionRecord): number {
  const used = Math.max(0, ((s.finishedAt ?? s.startedAt) - s.startedAt) / 1000)
  return s.timeLimitSec ? Math.min(used, s.timeLimitSec) : used
}

/** Finished quizzes, newest first: date, lesson, score, time used, timed out. */
export function QuizHistory({ sessions }: { sessions: SessionRecord[] }) {
  const rows = sessions.map((s) => [
    formatDate(s.startedAt),
    lessonTitle(s.lessonId),
    <ScorePill key="score" session={s} />,
    <span key="time" className="whitespace-nowrap tabular-nums">
      {formatClock(usedSec(s))}
      {s.timeLimitSec ? <span className="text-muted"> / {formatClock(s.timeLimitSec)}</span> : null}
    </span>,
    s.timedOut ? (
      <span key="to" className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
        Timed out
      </span>
    ) : (
      <span key="to" className="text-muted">
        No
      </span>
    ),
  ])
  return <Table caption="Quiz history" head={['Date', 'Lesson', 'Score', 'Time used', 'Timed out']} rows={rows} empty="No quizzes yet. Each lesson ends with a 20-minute quiz." />
}

/** Finished practice (and review) sets, newest first. `practiceSec` maps session id → seconds spent answering. */
export function PracticeHistory({ sessions, practiceSec }: { sessions: SessionRecord[]; practiceSec: Map<string, number> }) {
  const rows = sessions.map((s) => [
    formatDate(s.startedAt),
    <span key="lesson">
      {lessonTitle(s.lessonId)}
      {s.mode === 'review' ? <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-ink">Review</span> : null}
    </span>,
    <ScorePill key="score" session={s} />,
    <span key="n" className="tabular-nums">
      {s.total}
    </span>,
    <span key="t" className="whitespace-nowrap tabular-nums">
      {formatDuration(practiceSec.get(s.id) ?? usedSec(s))}
    </span>,
  ])
  return <Table caption="Practice history" head={['Date', 'Lesson', 'Score', 'Questions', 'Time']} rows={rows} empty="No practice sets finished yet." />
}
