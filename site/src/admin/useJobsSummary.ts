/**
 * The dashboard's one view of the jobs (AdminShell.tsx): the list from GET /api/admin/jobs while the
 * tab is visible, every 10 s on the Jobs pages and every 30 s elsewhere. It feeds the Jobs item's
 * badge, the header's bell, the home page's figures and recent activity, and the Jobs table
 * (JobsList.tsx), so they all show the same answer. Moving to another page checks again at once, and
 * a job page calls `refresh` after a change (approve, reject, a save).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '../lib/api'
import { adminApi, errorText } from './adminApi'
import { usePolling } from './hooks'
import type { Route } from './jobs'
import { jobAttention, pageKey, routeSection } from './shell'
import type { Job } from './types'

/** On the Jobs pages: the table shows "refreshes every 10 s". */
export const JOBS_POLL_MS = 10_000
/** Everywhere else, for the badge, the bell and the home page. */
export const JOBS_SUMMARY_POLL_MS = 30_000

export interface JobsSummary {
  /** null until the first answer */
  jobs: readonly Job[] | null
  /** the last call's error text, or null once one succeeds */
  error: string | null
  /** when the last answer arrived (Date.now()), or null before the first */
  checkedAt: number | null
  /** asks again now, or once more after a call already on its way, so the answer comes after this */
  refresh: () => void
  /** jobs ready for review */
  waiting: number
  /** jobs ready for review or failed */
  attention: number
}

/** Polls the jobs list for the page `route` shows; a 401 calls `onAuthLost`. Stops when the shell unmounts. */
export function useJobsSummary(route: Route, onAuthLost: () => void): JobsSummary {
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const inFlight = useRef(false)
  const again = useRef(false)
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  /** `queue`: when a call is already on its way, ask once more after it (its answer may predate a change). */
  const load = useCallback(async (queue: boolean) => {
    if (inFlight.current) {
      if (queue) again.current = true
      return
    }
    inFlight.current = true
    try {
      do {
        again.current = false
        try {
          const list = await adminApi.jobs()
          if (!mounted.current) return
          setJobs(list)
          setError(null)
          setCheckedAt(Date.now())
        } catch (err) {
          if (!mounted.current) return
          if (err instanceof ApiError && err.status === 401) return onAuthLost()
          setError(errorText(err))
        }
      } while (again.current)
    } finally {
      inFlight.current = false
    }
  }, [onAuthLost])

  // a new interval starts with a call, so crossing into or out of the Jobs pages checks at once
  usePolling(() => void load(false), routeSection(route) === 'jobs' ? JOBS_POLL_MS : JOBS_SUMMARY_POLL_MS)

  // and so does any other move to a new page (a job's page back to the list, the home to a tab);
  // after a new interval's own call this one finds it on its way and adds nothing
  const page = pageKey(route)
  const lastPage = useRef(page)
  useEffect(() => {
    if (lastPage.current === page) return
    lastPage.current = page
    void load(false)
  }, [page, load])

  const refresh = useCallback(() => void load(true), [load])
  const { waiting, attention } = useMemo(() => jobAttention(jobs ?? []), [jobs])
  return { jobs, error, checkedAt, refresh, waiting, attention }
}
