/**
 * Calls for the analytics page (server/adminAnalytics.ts), through the dashboard's shared
 * same-origin JSON request (adminApi.ts). Errors are ApiError, so a 401 can sign the page out.
 */
import { useEffect, useState } from 'react'
import { ApiError } from '../../lib/api'
import type { AnalyticsReport, LiveReport, SeriesReport } from '../../lib/stats/contract'
import { errorText, request } from '../adminApi'
import { isReport } from './model'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const query = (params: Record<string, string>) => new URLSearchParams(params).toString()

/** How often the Overview tab and the dashboard home ask who is on the site now (analyticsApi.live). */
export const LIVE_POLL_MS = 30_000

export const analyticsApi = {
  /**
   * The report for Eastern days `from` to `to`, inclusive (cached 60 s by the server). `fresh` asks
   * for a new build (the server allows one every 10 s; otherwise it answers from its cache).
   */
  async report(from: string, to: string, fresh = false): Promise<AnalyticsReport> {
    const data = await request('GET', `/api/admin/analytics?${query(fresh ? { from, to, fresh: '1' } : { from, to })}`)
    if (!isReport(data)) throw new ApiError(200, 'bad_response')
    return data
  },

  /** Who is on the site now (never cached). */
  async live(): Promise<LiveReport> {
    const data = await request('GET', '/api/admin/analytics/live')
    if (!isRecord(data) || typeof data.onlineNow !== 'number' || !Array.isArray(data.perMinute) || !isRecord(data.byPage)) {
      throw new ApiError(200, 'bad_response')
    }
    return data as unknown as LiveReport
  },

  /** One metric and key per day. */
  async series(metric: string, key: string, from: string, to: string): Promise<SeriesReport> {
    const data = await request('GET', `/api/admin/analytics/series?${query({ metric, key, from, to })}`)
    if (!isRecord(data) || !Array.isArray(data.days) || !isRecord(data.buckets)) throw new ApiError(200, 'bad_response')
    return data as unknown as SeriesReport
  },
}

/**
 * One metric and key per day for the chosen days, loaded when the inputs change. A 401 calls
 * `onAuthLost`; other errors come back as text.
 */
export function useSeries(metric: string, key: string, from: string, to: string, onAuthLost: () => void): { data: SeriesReport | null; error: string | null } {
  const [state, setState] = useState<{ id: string; data: SeriesReport | null; error: string | null }>({ id: '', data: null, error: null })
  const id = `${metric}|${key}|${from}|${to}`
  useEffect(() => {
    let live = true
    analyticsApi.series(metric, key, from, to).then(
      (data) => {
        if (live) setState({ id, data, error: null })
      },
      (err: unknown) => {
        if (!live) return
        if (err instanceof ApiError && err.status === 401) onAuthLost()
        else setState({ id, data: null, error: errorText(err) })
      },
    )
    return () => {
      live = false
    }
  }, [id, metric, key, from, to, onAuthLost])
  return state.id === id ? { data: state.data, error: state.error } : { data: null, error: null }
}
