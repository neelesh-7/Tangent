/**
 * Every pipeline job, newest first. A new video for a live lesson is marked Replacement. The list is
 * the shell's (useJobsSummary.ts, every 10 s on this page), so the table, the Jobs badge and the
 * bell always agree. Below sm the jobs are a stacked list instead of the table, so a phone sees each
 * job's status without scrolling sideways.
 */
import { buttonClass } from '../components/progress/styles'
import { Badge } from '../components/ui/Badge'
import { Spinner } from '../components/ui/Icon'
import { useNow } from './hooks'
import { absoluteTime, isWorking, relativeTime } from './jobs'
import { Notice, Panel, StatusBadge } from './parts'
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

export function JobsList({ jobs, error, checkedAt, onRefresh }: JobsListProps) {
  const now = useNow()

  return (
    <Panel
      title="Jobs"
      actions={
        <>
          {checkedAt ? (
            <span className="text-xs text-faint">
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
        <p className="text-sm text-muted">
          No jobs yet. <a href="#/new" className="font-semibold text-brand-ink hover:underline">Upload a new lesson</a> to start one.
        </p>
      ) : (
        <>
          {/*
            Below sm: one job per item, so the status is in view at any width (main clips what runs
            past it rather than scrolling). Only one of the list and the table is ever displayed, so
            a screen reader meets each job once. Titles and ids with no spaces break anywhere.
          */}
          <ul className="sm:hidden">
            {jobs.map((job) => {
              const quiet = quietMinutes(job, now)
              return (
                <li key={job.id} className="border-b border-line py-3 first:pt-0 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {/* py-0.5: a 24 px tall target to tap */}
                    <a href={`#/jobs/${job.id}`} className="min-w-0 py-0.5 text-sm font-semibold text-ink [overflow-wrap:anywhere] hover:text-brand-ink hover:underline">
                      {jobName(job)}
                    </a>
                    {job.replaces ? (
                      <Badge tone="accent" size="sm">
                        Replacement
                      </Badge>
                    ) : null}
                  </div>
                  <div className="font-mono text-xs text-faint [overflow-wrap:anywhere]">{jobRef(job)}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <StatusBadge status={job.status} />
                    <span className="tabular-nums" title={absoluteTime(job.updatedAt)}>
                      Updated {relativeTime(job.updatedAt, now)}
                    </span>
                  </div>
                  {job.step || quiet !== null ? (
                    <div className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">
                      {job.step ? <div>Step: {job.step}</div> : null}
                      {quiet !== null ? <div className="text-warning">no heartbeat for {quiet} min</div> : null}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
          {/* From sm up: the table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-faint">
                  <th scope="col" className="px-4 py-2 font-semibold sm:pl-0">
                    Lesson
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Step
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const quiet = quietMinutes(job, now)
                  return (
                    <tr key={job.id} className="border-b border-line last:border-b-0 hover:bg-surface-2">
                      <td className="px-4 py-3 align-top sm:pl-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <a href={`#/jobs/${job.id}`} className="font-semibold text-ink hover:text-brand-ink hover:underline">
                            {jobName(job)}
                          </a>
                          {job.replaces ? (
                            <Badge tone="accent" size="sm">
                              Replacement
                            </Badge>
                          ) : null}
                        </div>
                        <div className="font-mono text-xs text-faint">{jobRef(job)}</div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <StatusBadge status={job.status} />
                      </td>
                      <td className="px-3 py-3 align-top text-muted">
                        {job.step || '-'}
                        {quiet !== null ? <div className="text-xs text-warning">no heartbeat for {quiet} min</div> : null}
                      </td>
                      <td className="px-3 py-3 align-top text-muted" title={absoluteTime(job.updatedAt)}>
                        {relativeTime(job.updatedAt, now)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Panel>
  )
}
