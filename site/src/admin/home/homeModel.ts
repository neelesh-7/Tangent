/**
 * The dashboard home's figures (HomePage.tsx): the four stat cards, the three quick-stat rates, the
 * most opened lessons and the recent jobs. Pure and unit-tested (homeModel.test.ts).
 *
 * Every analytics figure is built with the Analytics tabs' own helpers (analytics/model.ts) over the
 * days of the tabs' "7 days" preset, and every link to a tab carries that preset, so a number here
 * is the number the tab shows when opened from it:
 *
 * - visitors today and yesterday: report.uniques (the Overview's "Today" tile);
 * - accounts and accounts made: report.accounts (the Accounts tab's "Accounts", "Made in these dates");
 * - videos and practice sets: lessonStats for every lesson, through lessonGroups (the Lessons tab);
 * - unit tests: unitTestStats for every unit, through testUnitIds (the Tests tab);
 * - lesson opens: lessonStats' `views` (`lesson.view`, every open: the lesson page's "opens in all").
 */
import type { AnalyticsReport, LiveReport } from '../../lib/stats/contract'
import { fmtCount, share } from '../analytics/chartMath'
import { filtersQuery, lessonGroups, lessonTitle, outline, presetRange, testUnitIds, unitTestStats, type Counts, type Filters, type Outline } from '../analytics/model'
import { routeHash, statusInfo, type StatusTone } from '../jobs'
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

// ---------------------------------------------------------------------------
// The stat cards
// ---------------------------------------------------------------------------

/** A stat card's figure: the headline number and the line under it. */
export interface Figure {
  value: number
  comparison: string
}

/**
 * Visitors today: unique browsers on this Eastern day so far, with yesterday's whole day under it
 * ("8 yesterday"), as the Overview's Today tile shows them. No change in percent: today is only part
 * of a day, and the report has no count for yesterday up to the same time.
 */
export function visitorsFigure(uniques: AnalyticsReport['uniques']): Figure {
  return { value: uniques.today, comparison: `${fmtCount(uniques.yesterday)} yesterday` }
}

/** On the site now: tabs open in the last 2 minutes (the live report's window). */
export function liveFigure(live: LiveReport): Figure {
  return { value: live.onlineNow, comparison: `${live.onlineNow === 1 ? 'Tab' : 'Tabs'} open in the last 2 minutes` }
}

/** Accounts (admins left out), and how many were made in the 7 days the report covers. */
export function accountsFigure(accounts: AnalyticsReport['accounts']): Figure {
  return { value: accounts.total, comparison: `${fmtCount(accounts.createdInRange)} new this week` }
}

/**
 * Waiting for review, with the failed jobs on the line under it (counted as the shell counts the
 * Jobs badge and the bell, so the three agree).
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
 * - videos finished: browsers that reached 90 % of a lesson's video, out of those that started it;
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
      const { label, tone } = statusInfo(j.status)
      return {
        id: j.id,
        // the lesson by its title, never by its id (ids carry the course code), as the job page says it
        title: j.replaces ? `New video of ${lessonTitle(j.replaces.lessonId, o)}` : j.title.trim() || 'Untitled lesson',
        statusLabel: label,
        tone,
        at: changedAt(j),
        href: routeHash({ view: 'job', id: j.id }),
      }
    })
}
