/**
 * Every pipeline job, newest first. A new video for a live lesson is marked Replacement. The list is
 * the shell's (useJobsSummary.ts, every 10 s on this page), so the table, the Jobs badge and the
 * bell always agree. In a panel narrower than the table (40rem: a phone, or a tablet beside the open
 * sidebar) the jobs are a stacked list instead, so each job's status, step and time are in view
 * without scrolling sideways.
 */
import { Fragment } from 'react'
import { buttonClass } from '../components/progress/styles'
import { Badge } from '../components/ui/Badge'
import { AlertIcon, Spinner } from '../components/ui/Icon'
import { useNow } from './hooks'
import { absoluteTime, isWorking, relativeTime, relativeTimePieces } from './jobs'
import { Notice, Panel, StatusBadge, linkClass, thClass, theadRowClass } from './parts'
import type { Job } from './types'
import { JOBS_POLL_MS } from './useJobsSummary'

export interface JobsListProps {
  /** null until the first answer */
  jobs: readonly Job[] | null
  /** the last call's error, or null */
  error: string | null
  /** when the last answer arrived, or null */
  checkedAt: number | null
  /** asks the server again now */
  onRefresh: () => void
}

/** What the job is called: its title, else its slug. */
const jobName = (job: Job): string => job.title || job.slug || 'Untitled'

/** The lesson the job makes or replaces, by id (the job's own id while it has neither). */
const jobRef = (job: Job): string => (job.replaces ? job.replaces.lessonId : job.unitId && job.slug ? `${job.unitId}.${job.slug}` : job.id)

/** Minutes since a working job's last heartbeat once that is over 10 (the worker may be stuck), else null. */
function quietMinutes(job: Job, now: number): number | null {
  return isWorking(job.status) && job.heartbeatAt !== null && now - job.heartbeatAt > 10 * 60_000 ? Math.round((now - job.heartbeatAt) / 60_000) : null
}

/** A working job whose worker has gone quiet: an icon and the words, not just the warning colour. */
function QuietWarning({ minutes }: { minutes: number }) {
  return (
    <div className="mt-0.5 flex items-center gap-1 text-sm text-warning">
      <AlertIcon size={14} className="shrink-0" />
      no heartbeat for {minutes} min
    </div>
  )
}

export function JobsList({ jobs, error, checkedAt, onRefresh }: JobsListProps) {
  const now = useNow()

  return (
    <Panel
      title="Jobs"
      actions={
        <>
          {checkedAt ? (
            <span className="text-sm text-muted">
              Updated {relativeTime(checkedAt, now)} · refreshes every {JOBS_POLL_MS / 1000} s
            </span>
          ) : null}
          <button type="button" className={buttonClass('secondary', 'sm')} onClick={onRefresh}>
            Refresh
          </button>
          <a href="#/new" className={buttonClass('primary', 'sm')}>
            New lesson
          </a>
        </>
      }
    >
      {error ? <Notice tone="error" className="mb-3">{error}</Notice> : null}
      {jobs === null ? (
        error ? null : (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Spinner /> Loading jobs…
          </div>
        )
      ) : jobs.length === 0 ? (
        <p className="text-body text-muted">
          No jobs yet.{' '}
          <a href="#/new" className={linkClass}>
            Upload a new lesson
          </a>{' '}
          to start one.
        </p>
      ) : (
        // the panel's width decides, not the screen's: from md up the open sidebar takes 16rem, so a
        // 768 px tablet left the table about 26rem, with Step and Updated scrolled out of view
        <div className="@container">
          {/*
            Below 40rem (the table's width): one job per item, so the status is in view at any width
            (main clips what runs past it rather than scrolling). Only one of the list and the table
            is ever displayed, so a screen reader meets each job once. Titles and ids with no spaces
            break anywhere. items-baseline: the Replacement tag's text sits on the title's line,
            not at the middle of the link's 44 px target.
          */}
          <ul className="@min-[40rem]:hidden">
            {jobs.map((job) => {
              const quiet = quietMinutes(job, now)
              return (
                <li key={job.id} className="border-t border-line py-3 last:border-b">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    {/* min-h-11 min-w-11: a target at least 44 by 44 px to tap */}
                    <a href={`#/jobs/${job.id}`} className={`inline-flex min-h-11 min-w-11 items-center text-body [overflow-wrap:anywhere] ${linkClass}`}>
                      {jobName(job)}
                    </a>
                    {job.replaces ? (
                      <Badge tone="outline" size="sm">
                        Replacement
                      </Badge>
                    ) : null}
                  </div>
                  <div className="font-mono text-xs text-muted [overflow-wrap:anywhere]">{jobRef(job)}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                    <StatusBadge status={job.status} />
                    <span className="tabular-nums" title={absoluteTime(job.updatedAt)}>
                      Updated {relativeTime(job.updatedAt, now)}
                    </span>
                  </div>
                  {job.step || quiet !== null ? (
                    <div className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">
                      {job.step ? <div>Step: {job.step}</div> : null}
                      {quiet !== null ? <QuietWarning minutes={quiet} /> : null}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
          {/* From 40rem up: the table. -mx-1 px-1: 4 px of room inside the scroll box on each side, so
              it never clips the focus outline (2 px, 2 px out) of a link flush with the column's edge */}
          <div className="-mx-1 hidden overflow-x-auto px-1 @min-[40rem]:block">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <thead>
                <tr className={theadRowClass}>
                  <th scope="col" className={`px-4 py-2 sm:pl-0 ${thClass}`}>
                    Lesson
                  </th>
                  <th scope="col" className={`px-3 py-2 ${thClass}`}>
                    Status
                  </th>
                  <th scope="col" className={`px-3 py-2 ${thClass}`}>
                    Step
                  </th>
                  <th scope="col" className={`px-3 py-2 ${thClass}`}>
                    Updated
                  </th>
                </tr>
              </thead>
              {/*
                Every cell sits on the title's baseline: the title's 44 px target centres its text, so
                cells aligned to the top would sit about 10 px above it. A cell's baseline is its first
                line's, so a two-line title keeps the status, step and time on its first line. The
                Replacement tag sits on that baseline too (items-baseline), and an older job's date
                keeps to two lines (relativeTimePieces), so it never runs below the job's id.
              */}
              <tbody>
                {jobs.map((job) => {
                  const quiet = quietMinutes(job, now)
                  return (
                    <tr key={job.id} className="border-b border-line last:border-b-0 hover:bg-surface-2">
                      <td className="px-4 py-3.5 align-baseline sm:pl-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          {/* the phone list's 44 by 44 px target: a tablet shows this table to a finger too */}
                          <a href={`#/jobs/${job.id}`} className={`inline-flex min-h-11 min-w-11 items-center text-body ${linkClass}`}>
                            {jobName(job)}
                          </a>
                          {job.replaces ? (
                            <Badge tone="outline" size="sm">
                              Replacement
                            </Badge>
                          ) : null}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-muted">{jobRef(job)}</div>
                      </td>
                      <td className="px-3 py-3.5 align-baseline">
                        <StatusBadge status={job.status} />
                      </td>
                      <td className="px-3 py-3.5 align-baseline text-muted">
                        {job.step || '-'}
                        {quiet !== null ? <QuietWarning minutes={quiet} /> : null}
                      </td>
                      <td className="px-3 py-3.5 align-baseline text-muted" title={absoluteTime(job.updatedAt)}>
                        {relativeTimePieces(job.updatedAt, now).map((piece, i) => (
                          <Fragment key={i}>
                            {i > 0 ? ' ' : null}
                            <span className="whitespace-nowrap">{piece}</span>
                          </Fragment>
                        ))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Panel>
  )
}
