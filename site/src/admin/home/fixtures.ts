/**
 * Factories for the dashboard home's tests (no runtime use in the app): an analytics report with
 * nothing counted unless rows are given, a job, and a replacement job's `replaces`. Every count in
 * the tests is made up.
 */
import { SERIES, type AnalyticsReport, type LiveReport, type StatRow } from '../../lib/stats/contract'
import type { JobReplace } from '../replaceTypes'
import type { Job } from '../types'

export const FIXTURE_DAY = '2026-11-17'

/** A one-day report holding `rows`, with the visitor and account figures in `patch`. */
export function makeReport(rows: StatRow[], patch: Partial<Pick<AnalyticsReport, 'uniques' | 'accounts'>> = {}): AnalyticsReport {
  const days = [FIXTURE_DAY]
  return {
    v: 1,
    generatedAt: 0,
    range: { from: FIXTURE_DAY, to: FIXTURE_DAY, days },
    firstDay: FIXTURE_DAY,
    rows,
    totals: rows,
    daily: Object.fromEntries(SERIES.map((s) => [s, [0]])) as AnalyticsReport['daily'],
    hours: Array<number>(24).fill(0),
    uniques: { today: 0, yesterday: 0, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 },
    accounts: { total: 0, createdInRange: 0, perDay: [0], synced: 0, active7: 0, active30: 0, signedInNow: 0, excludedAdmins: 0 },
    learners: {
      accounts: 0,
      partial: false,
      activeByDay: [0],
      lessons: {},
      units: {},
      exam: {},
      review: [0, 0],
      challenge: [0, 0],
      skills: {},
      mistakes: [],
      cohorts: [],
    },
    system: {
      uptimeSec: 1,
      rssBytes: 1,
      heapUsedBytes: 1,
      dbBytes: 1,
      statsDailyRows: 0,
      factsRows: 0,
      factsLagging: 0,
      diskFreeBytes: null,
      ingest: {
        sinceStart: { batches: 0, events: 0, dropped: 0, limited: 0, optedOut: 0, rejected: 0 },
        lastHour: { batches: 0, events: 0, dropped: 0, limited: 0, optedOut: 0, rejected: 0 },
      },
      jobs: {},
    },
    ...patch,
  }
}

/**
 * The live report, taken at 0, with `onlineNow` tabs open, the live strip (oldest first; none by
 * default) and, when given, when the server began counting (`startedAt`, ms; left out by default, as
 * an API older than that field sends it).
 */
export function makeLive(onlineNow: number, perMinute: number[] = [], startedAt?: number): LiveReport {
  return { at: 0, windowSec: 120, onlineNow, byPage: {}, perMinute, ...(startedAt === undefined ? {} : { startedAt }) }
}

/** A queued job for a new lesson, changed by `patch`. */
export function makeJob(id: string, patch: Partial<Job> = {}): Job {
  return {
    id,
    unitId: 'mcv4u.u1',
    slug: 'a-lesson',
    title: 'A lesson',
    summary: '',
    status: 'queued',
    step: '',
    createdAt: null,
    updatedAt: null,
    heartbeatAt: null,
    upload: null,
    answers: [],
    extras: { chapters: [], callouts: [] },
    outputs: [],
    report: null,
    result: null,
    lessonId: null,
    note: null,
    log: null,
    ...patch,
  }
}

/** A replacement job's `replaces` for a lesson (only the lesson id matters to the home page). */
export function replacing(lessonId: string): JobReplace {
  return { lessonId, mediaId: 'm1', mode: 'final', captions: 'keep', poster: 'keep', base: {} } as unknown as JobReplace
}
