/**
 * Every pipeline job, newest first. A new video for a live lesson is marked Replacement. The list is
 * the shell's (useJobsSummary.ts, every 10 s on this page), so the table, the Jobs badge and the
 * bell always agree.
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
        <div className="-mx-4 overflow-x-auto sm:mx-0">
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
              {jobs.map((job) => (
                <tr key={job.id} className="border-b border-line last:border-b-0 hover:bg-surface-2">
                  <td className="px-4 py-3 align-top sm:pl-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={`#/jobs/${job.id}`} className="font-semibold text-ink hover:text-brand-ink hover:underline">
                        {job.title || job.slug || 'Untitled'}
                      </a>
                      {job.replaces ? (
                        <Badge tone="accent" size="sm">
                          Replacement
                        </Badge>
                      ) : null}
                    </div>
                    <div className="font-mono text-xs text-faint">
                      {job.replaces ? job.replaces.lessonId : job.unitId && job.slug ? `${job.unitId}.${job.slug}` : job.id}
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <StatusBadge status={job.status} />
                  </td>
                  <td className="px-3 py-3 align-top text-muted">
                    {job.step || '-'}
                    {isWorking(job.status) && job.heartbeatAt !== null && now - job.heartbeatAt > 10 * 60_000 ? (
                      <div className="text-xs text-warning">no heartbeat for {Math.round((now - job.heartbeatAt) / 60_000)} min</div>
                    ) : null}
                  </td>
                  <td className="px-3 py-3 align-top text-muted" title={absoluteTime(job.updatedAt)}>
                    {relativeTime(job.updatedAt, now)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
