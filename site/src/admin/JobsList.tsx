/** Every pipeline job, newest first, refreshed every 10 s. A new video for a live lesson is marked Replacement. */
import { useCallback, useRef, useState } from 'react'
import { buttonClass } from '../components/progress/styles'
import { Badge } from '../components/ui/Badge'
import { Spinner } from '../components/ui/Icon'
import { ApiError } from '../lib/api'
import { adminApi, errorText } from './adminApi'
import { usePolling, useNow } from './hooks'
import { absoluteTime, isWorking, relativeTime } from './jobs'
import { Notice, Panel, StatusBadge } from './parts'
import type { Job } from './types'

export const JOBS_POLL_MS = 10_000

export function JobsList({ onAuthLost }: { onAuthLost: () => void }) {
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const inFlight = useRef(false)
  const now = useNow()

  const load = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      setJobs(await adminApi.jobs())
      setError(null)
      setCheckedAt(Date.now())
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      setError(errorText(err))
    } finally {
      inFlight.current = false
    }
  }, [onAuthLost])

  usePolling(() => void load(), JOBS_POLL_MS)

  return (
    <Panel
      title="Jobs"
      actions={
        <>
          {checkedAt ? <span className="text-xs text-faint">Updated {relativeTime(checkedAt, now)} · refreshes every 10 s</span> : null}
          <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => void load()}>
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
