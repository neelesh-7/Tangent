/**
 * The dashboard home's figures (HomePage.tsx): the four stat cards, the three quick-stat rates, the
 * most opened lessons and the recent jobs. Pure and unit-tested (homeModel.test.ts).
 *
 * Every analytics figure is built with the Analytics tabs' own helpers (analytics/model.ts) over the
 * days of the tabs' "7 days" preset, and every link to a tab carries that preset, so a number here
 * is the number the tab shows when opened from it:
 *
 * - visitors today and yesterday: report.uniques (the Overview's "Today" tile);
 * - accounts and accounts made: report.accounts (the Accounts tab's "Accounts", "Made in these dates"),
 *   and the accounts made in the 7 days before, from the same report for those days;
 * - videos and practice sets: lessonStats for every lesson, through lessonGroups (the Lessons tab);
 * - unit tests: unitTestStats for every unit, through testUnitIds (the Tests tab);
 * - lesson opens: lessonStats' `views` (`lesson.view`, every open: the lesson page's "opens in all").
 */
import type { AnalyticsReport, LiveReport } from '../../lib/stats/contract'
import { fmtCount, share } from '../analytics/chartMath'
import { addDays, filtersQuery, lessonGroups, lessonTitle, outline, presetRange, testUnitIds, unitTestStats, type Counts, type Filters, type Outline } from '../analytics/model'
import { routeHash, type StatusTone } from '../jobs'
import { jobStatusInfo } from '../jobStatusText'
import { jobAttention } from '../shell'
import type { Job } from '../types'

// ---------------------------------------------------------------------------
// The days and the links
// ---------------------------------------------------------------------------

/** The home page's days: the Analytics tabs' "7 days" preset ending `today` (Eastern), every unit, everyone. */
export function weekFilters(today: string): Filters {
  return { preset: '7d', ...presetRange('7d', today), unit: null, source: 'everyone' }
}

/** A link to an Analytics tab (and a lesson of the lesson tab) showing the same 7 days. */
export function weekHref(today: string, tab: string, lessonSlug?: string): string {
  return routeHash({ view: 'analytics', tab, id: lessonSlug, query: filtersQuery(weekFilters(today)) })
}

/**
 * The 7 days before the home page's (from 13 to 7 days ago): the Accounts card compares the accounts
 * made in them with those made in the home page's 7.
 */
export function priorWeekRange(today: string): { from: string; to: string } {
  const { from, to } = weekFilters(today)
  return { from: addDays(from, -7), to: addDays(to, -7) }
}

// ---------------------------------------------------------------------------
// The stat cards
// ---------------------------------------------------------------------------

/** Which way a count went against an earlier count of the same thing. */
export type Trend = 'up' | 'down'

/** A stat card's figure: the headline number, the line under it and, where there is one, its trend. */
export interface Figure {
  value: number
  comparison: string
  /**
   * Up or down against the earlier count the line under the number names. Only where the data has a
   * like-for-like earlier count (the live count, the accounts made); left out when the two are equal
   * or there is nothing fair to compare with, so the card never shows an arrow the data can't back.
   */
  trend?: Trend
}

/** The trend from `before` to `now`, or nothing when they are equal. */
function trendOf(now: number, before: number): { trend?: Trend } {
  return now > before ? { trend: 'up' } : now < before ? { trend: 'down' } : {}
}

/**
 * Visitors today: unique browsers on this Eastern day so far, with yesterday's whole day under it
 * ("8 yesterday"), as the Overview's Today tile shows them. No change in percent and no trend: today
 * is only part of a day, and the report has no count for yesterday up to the same time, so an arrow
 * would point down for most of every day.
 */
export function visitorsFigure(uniques: AnalyticsReport['uniques']): Figure {
  return { value: uniques.today, comparison: `${fmtCount(uniques.yesterday)} yesterday` }
}

/**
 * When the server started (ms, its own clock), from a report: its time less its uptime. Only a
 * fallback for liveStartedAt, for an API that doesn't send the live report's own `startedAt`: the
 * report is fetched every few minutes, so after a restart it still names the old start until the
 * next one loads.
 */
export function serverStartedAt(report: AnalyticsReport): number {
  return report.generatedAt - report.system.uptimeSec * 1000
}

/**
 * When the server began counting the live beats (ms, the same clock as `live.at`): what the live
 * strip can be trusted back to. The server keeps the beats in memory, so before it started the strip
 * holds zeros that only mean it wasn't counting yet. The live report's own `startedAt` comes with
 * every live check, so a restart shows at once; an API older than that field sends none, and then
 * `fromReport` (serverStartedAt of the 7-day report, or null while there is none) stands in.
 */
export function liveStartedAt(live: LiveReport, fromReport: number | null = null): number | null {
  const own = live.startedAt
  if (typeof own === 'number' && Number.isFinite(own)) return own
  return fromReport !== null && Number.isFinite(fromReport) ? fromReport : null
}

/**
 * On the site now: tabs open in the last 2 minutes (the live report's window). The live strip
 * (perMinute) holds that same 2-minute count taken at each of the last minutes, oldest first, so its
 * first value is a fair earlier count: the line names it ("2 tabs 14 minutes ago") and the trend
 * compares with it, but only when the server was already counting at that minute (liveStartedAt:
 * the live report's own start, else `fromReport`). Just after a restart, while the start is unknown,
 * or without a strip, the line says what the number counts and there is no trend.
 */
export function liveFigure(live: LiveReport, fromReport: number | null = null): Figure {
  const now = live.onlineNow
  const strip = live.perMinute
  const before = strip[0]
  const minutes = strip.length - 1
  const startedAt = liveStartedAt(live, fromReport)
  // the first value counts the 2 minutes before its minute (a live report with no time gives NaN here,
  // and then no trend either)
  const firstWindow = live.at - minutes * 60_000 - live.windowSec * 1000
  if (minutes < 1 || typeof before !== 'number' || !Number.isFinite(before) || startedAt === null || !(startedAt <= firstWindow)) {
    return { value: now, comparison: `${now === 1 ? 'Tab' : 'Tabs'} open in the last 2 minutes` }
  }
  const ago = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
  return { value: now, comparison: `${fmtCount(before)} ${before === 1 ? 'tab' : 'tabs'} ${ago}`, ...trendOf(now, before) }
}

/**
 * Accounts (admins left out), and how many were made in the 7 days the report covers. Once the 7 days
 * before are known (`priorWeek`, the Accounts tab's "Made in these dates" for them), the line names
 * both and the trend compares them: two 7-day counts of the accounts that still exist, by the same
 * rule. (Today counts so far, so just after midnight this week is up to a day short of a full 7;
 * the line shows both numbers, so the arrow never says more than they do.) null leaves both out.
 */
export function accountsFigure(accounts: AnalyticsReport['accounts'], priorWeek: number | null = null): Figure {
  const made = accounts.createdInRange
  if (priorWeek === null) return { value: accounts.total, comparison: `${fmtCount(made)} new this week` }
  return { value: accounts.total, comparison: `${fmtCount(made)} new this week, ${fmtCount(priorWeek)} the week before`, ...trendOf(made, priorWeek) }
}

/**
 * Waiting for review, with the failed jobs on the line under it (counted as the shell counts the
 * Jobs badge and the bell, so the three agree). No trend: the jobs list has no earlier count.
 */
export function reviewFigure(jobs: readonly Job[]): Figure {
  const { waiting, failed } = jobAttention(jobs)
  return { value: waiting, comparison: failed > 0 ? `${fmtCount(failed)} failed` : 'No failed jobs' }
}

// ---------------------------------------------------------------------------
// Quick stats
// ---------------------------------------------------------------------------

export interface QuickStat {
  key: 'videos' | 'practice' | 'tests'
  label: string
  /** the Analytics tab with the same figures, lesson by lesson or unit by unit */
  tab: 'lessons' | 'tests'
  /** finished, or handed in */
  done: number
  /** started: what the rate is out of */
  started: number
  /** done out of started, 0 to 1; null when nothing was started */
  rate: number | null
}

const total = <T>(list: readonly T[], f: (x: T) => number): number => list.reduce((n, x) => n + f(x), 0)

/**
 * Anonymous rates over the report's days, every lesson and unit added up:
 * - videos finished: browsers that played 90 % of a lesson's video, out of those that started it;
 * - practice sets finished: browsers that finished a lesson's set, out of those that started it;
 * - unit tests handed in: timed tests handed in, out of timed tests started (both counted per test
 *   taken, retakes included). A test started before these days and handed in during them can put a
 *   unit's hand-ins above its starts, so hand-ins count only up to each unit's starts: what is left
 *   is the Tests tab's "Not handed in", unit by unit, and one unit's extra hand-ins never cover
 *   another unit's tests that weren't handed in.
 */
export function quickStats(counts: Counts, report: AnalyticsReport, o: Outline = outline()): QuickStat[] {
  const lessons = lessonGroups(counts, report, 'everyone', null, o).flatMap((g) => g.lessons)
  const tests = testUnitIds(counts, report, null, o).map((id) => unitTestStats(id, counts, report, 'everyone', o).timed)
  const videos = { started: total(lessons, (l) => l.started), done: total(lessons, (l) => l.finished) }
  const practice = { started: total(lessons, (l) => l.practiceStarted), done: total(lessons, (l) => l.practiceFinished) }
  // `abandoned` is max(0, sessions - handedIn), so this is min(handedIn, sessions) for each unit
  const timed = { started: total(tests, (t) => t.sessions ?? 0), done: total(tests, (t) => (t.sessions ?? 0) - t.abandoned) }
  return [
    { key: 'videos', label: 'Videos finished', tab: 'lessons', ...videos, rate: share(videos.done, videos.started) },
    { key: 'practice', label: 'Practice sets finished', tab: 'lessons', ...practice, rate: share(practice.done, practice.started) },
    { key: 'tests', label: 'Unit tests handed in', tab: 'tests', ...timed, rate: share(timed.done, timed.started) },
  ]
}

// ---------------------------------------------------------------------------
// Top lessons
// ---------------------------------------------------------------------------

export interface TopLesson {
  id: string
  /** null for a lesson this dashboard build doesn't know (it has no lesson page to link to) */
  slug: string | null
  /** "12. The Power Rule" */
  name: string
  opens: number
  /** opens as a share of the top lesson's, 0 to 1 */
  ofTop: number
}

export const TOP_LESSONS = 5

/**
 * The lessons opened most often in the report's days (`lesson.view`, every open), largest first.
 * Ties keep the course order, then lessons this build doesn't know (by id), as the Lessons tab lists
 * them. Lessons nobody opened are left out.
 */
export function topLessons(counts: Counts, report: AnalyticsReport, o: Outline = outline(), limit = TOP_LESSONS): TopLesson[] {
  const opened = lessonGroups(counts, report, 'everyone', null, o)
    .flatMap((g) => g.lessons)
    .map((l) => ({ l, opens: l.views ?? 0 }))
    .filter((x) => x.opens > 0)
  // Array.prototype.sort is stable, so equal counts stay in course order
  opened.sort((a, b) => b.opens - a.opens)
  const shown = opened.slice(0, Math.max(0, limit))
  const top = shown[0]?.opens ?? 0
  return shown.map(({ l, opens }) => ({
    id: l.id,
    slug: (l.known ? o.lessons.get(l.id)?.slug : undefined) ?? null,
    name: l.name,
    opens,
    ofTop: top > 0 ? opens / top : 0,
  }))
}

// ---------------------------------------------------------------------------
// Recent activity
// ---------------------------------------------------------------------------

export interface ActivityRow {
  id: string
  /** the job's title, or "Untitled lesson"; a replacement job names the lesson it replaces: "New video of 12. The Power Rule" */
  title: string
  /**
   * the job's status as the server sends it (the row's icon), whether it was a dry-run publish (its
   * own icon), its label and its tone (the icon's tint), from jobStatusInfo in jobStatusText.ts
   */
  status: string
  dryRun: boolean
  statusLabel: string
  tone: StatusTone
  /** updatedAt, else createdAt (ms), or null when the job has neither */
  at: number | null
  href: string
}

export const RECENT_JOBS = 6

/** When a job last changed: updatedAt, else createdAt. */
const changedAt = (j: Job): number | null => j.updatedAt ?? j.createdAt

/**
 * The jobs that changed most recently, newest first (a job with no time goes last; equal times keep
 * the server's order). Jobs are the only events there are: their creation and their last change.
 */
export function recentActivity(jobs: readonly Job[], o: Outline = outline(), limit = RECENT_JOBS): ActivityRow[] {
  const key = (j: Job) => changedAt(j) ?? Number.NEGATIVE_INFINITY
  return [...jobs]
    .sort((a, b) => (key(a) === key(b) ? 0 : key(a) < key(b) ? 1 : -1))
    .slice(0, Math.max(0, limit))
    .map((j) => {
      // as the job page's badge names it: a published dry run reads Dry run, not Published
      const { label, tone, dryRun } = jobStatusInfo(j)
      return {
        id: j.id,
        // the lesson by its title, never by its id (ids carry the course code), as the job page says it
        title: j.replaces ? `New video of ${lessonTitle(j.replaces.lessonId, o)}` : j.title.trim() || 'Untitled lesson',
        status: j.status,
        dryRun,
        statusLabel: label,
        tone,
        at: changedAt(j),
        href: routeHash({ view: 'job', id: j.id }),
      }
    })
}
