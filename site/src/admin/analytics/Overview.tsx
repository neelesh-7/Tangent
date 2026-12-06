/**
 * Overview: who is on the site now (polled every 30 s), visitors today, this week and this month,
 * visitors per day, how often they come back, the journey from a first visit to an account, and
 * the lessons that most need a look.
 */
import { useCallback, useRef, useState } from 'react'
import { ApiError } from '../../lib/api'
import type { LiveReport } from '../../lib/stats/contract'
import { errorText } from '../adminApi'
import { usePolling } from '../hooks'
import { Notice, Panel } from '../parts'
import { LIVE_POLL_MS, analyticsApi } from './analyticsApi'
import { Bars, ChartBlock, Funnel, Histogram, LineChart, StatGrid, StatTile } from './charts'
import { fmtCount, fmtCountOf, fmtDay, fmtPct, funnel, share } from './chartMath'
import { PRACTICE_START_NOTE, RANK_MIN, RETURN_GAPS, byLabel, journey, pageLabel, ranked, visitorMix, type Ranked, type TabContext } from './model'

/** The fewest a lesson needs before it is ranked, as ranked() in model.ts filters them. */
const RANKED_MIN = {
  dropOff: RANK_MIN,
  lowAccuracy: 4 * RANK_MIN,
  abandoned: RANK_MIN,
} as const

const compare = (before: number, period: string): string => `${fmtCount(before)} ${period}`

export function Overview({ ctx }: { ctx: TabContext }) {
  const { report, counts, totals, href } = ctx
  const u = report.uniques
  const mix = visitorMix(counts)
  const days = report.range.days.map((d) => fmtDay(d))
  const top = ranked(counts, report, 'everyone', ctx.o)
  const lessonSlug = (id: string) => ctx.o.lessons.get(id)?.slug

  return (
    <div className="space-y-6">
      <LiveTile onAuthLost={ctx.onAuthLost} />

      <Panel title="Visitors">
        <StatGrid>
          <StatTile label="Today" value={fmtCount(u.today)} hint={compare(u.yesterday, 'yesterday')} />
          <StatTile label="This week" value={fmtCount(u.thisWeek)} hint={compare(u.lastWeek, 'last week')} />
          <StatTile label="This month" value={fmtCount(u.thisMonth)} hint={compare(u.lastMonth, 'last month')} />
          <StatTile label="All time" value={fmtCount(totals.get('visit.day', '', 0))} hint="browsers since counting began" />
        </StatGrid>
        <p className="mt-2 text-xs text-faint">Unique browsers in each period (Eastern time). The figures below follow the dates chosen above.</p>

        <div className="mt-5 grid gap-6 lg:grid-cols-[2fr_1fr]">
          <ChartBlock title="Visitors per day" note="Browsers that opened the site each day, and how many of them were there for the first time.">
            <LineChart
              labels={days}
              series={[
                { label: 'Browsers', values: report.daily['visit.day'] },
                { label: 'First visits', values: report.daily['visit.day:0'] },
              ]}
              ariaLabel={`Visitors per day: ${fmtCountOf(report.daily['visit.day'].reduce((a, b) => a + b, 0), 'browser-day')} in these dates`}
            />
          </ChartBlock>
          <div className="space-y-6">
            <ChartBlock title="New and returning" note="Browser-days in these dates.">
              <Bars
                items={[
                  { key: 'new', label: 'First visit', value: mix.firstVisits, note: fmtPct(share(mix.firstVisits, mix.firstVisits + mix.returning)) },
                  { key: 'back', label: 'Came back', value: mix.returning, note: fmtPct(share(mix.returning, mix.firstVisits + mix.returning)) },
                ]}
              />
            </ChartBlock>
            <ChartBlock title="Time since the last visit" note="For browsers that came back.">
              <Histogram bins={RETURN_GAPS.map((label, i) => ({ label, value: mix.gaps[i] }))} height={80} />
            </ChartBlock>
          </div>
        </div>
      </Panel>

      <Panel title="From a first visit to an account">
        <p className="mb-3 text-sm text-muted">
          Browsers that reached each step for the first time in these dates. Steps don't have to happen in this order. {PRACTICE_START_NOTE}
        </p>
        <Funnel steps={funnel(journey(counts))} pct={fmtPct} />
      </Panel>

      <Panel title="Needs a look">
        {/* three columns from lg: at md the expanded sidebar leaves the page too narrow for them */}
        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <RankedList
            title="Biggest video drop-off"
            note="Share of browsers who started the video and didn't reach 90%."
            items={top.dropOff}
            base="started"
            need={{ thing: 'video', min: RANKED_MIN.dropOff, per: 'starts' }}
            link={(r) => (lessonSlug(r.id) ? href('lesson', lessonSlug(r.id)) : undefined)}
          />
          <RankedList
            title="Lowest first-try accuracy"
            note={`Lessons whose questions had at least ${RANKED_MIN.lowAccuracy} first tries, in any mode.`}
            items={top.lowAccuracy}
            base="first tries"
            need={{ thing: 'lesson', min: RANKED_MIN.lowAccuracy, per: 'first tries' }}
            link={(r) => (lessonSlug(r.id) ? href('lesson', lessonSlug(r.id)) : undefined)}
          />
          <RankedList
            title="Most practice sets left unfinished"
            note="Share of browsers who started the set and didn't finish it."
            items={top.abandoned}
            base="started"
            need={{ thing: 'set', min: RANKED_MIN.abandoned, per: 'starts' }}
            link={(r) => (lessonSlug(r.id) ? href('lesson', lessonSlug(r.id)) : undefined)}
          />
        </div>
      </Panel>
    </div>
  )
}

/** What a lesson needs before it is ranked, for the empty state. */
interface RankNeed {
  thing: string
  min: number
  per: string
}

/** A top-five list, or what it still needs. */
function RankedList({
  title,
  note,
  items,
  base,
  need,
  link,
}: {
  title: string
  note: string
  items: Ranked[]
  base: string
  need: RankNeed
  link: (r: Ranked) => string | undefined
}) {
  return (
    <ChartBlock title={title} note={note}>
      {items.length === 0 ? (
        <p className="text-sm text-muted">
          Not enough counted yet: a {need.thing} needs at least {need.min} {need.per}.
        </p>
      ) : (
        <ol className="border-t border-line text-sm">
          {items.map((r) => {
            const to = link(r)
            return (
              <li key={r.id} className="flex items-baseline justify-between gap-3 border-b border-line">
                {to ? (
                  <a href={to} className="min-w-0 truncate py-3 text-ink underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
                    {r.name}
                  </a>
                ) : (
                  <span className="min-w-0 truncate py-3 text-ink">{r.name}</span>
                )}
                <span className="shrink-0 tabular-nums text-muted">
                  <span className="font-medium text-ink">{fmtPct(r.rate)}</span>{' '}
                  <span className="text-xs">
                    of {fmtCount(r.base)} {base}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </ChartBlock>
  )
}

/** On the site now: tabs open in the last 2 minutes by page, and a 15-minute strip. */
function LiveTile({ onAuthLost }: { onAuthLost: () => void }) {
  const [live, setLive] = useState<LiveReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)

  const tick = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      setLive(await analyticsApi.live())
      setError(null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onAuthLost()
      setError(errorText(err))
    } finally {
      inFlight.current = false
    }
  }, [onAuthLost])
  usePolling(() => void tick(), LIVE_POLL_MS)

  // kinds that share a name (two kinds of practice page) are one row
  const pages = live ? byLabel(Object.entries(live.byPage).map(([kind, n]) => ({ key: kind, label: pageLabel(kind), value: n }))) : []
  const minutes = live?.perMinute ?? []

  return (
    <Panel title="On the site now" actions={<span className="text-sm text-muted">Refreshes every 30 s</span>}>
      {error ? (
        <Notice tone="error" className="mb-3">
          {error}
        </Notice>
      ) : null}
      {live === null ? (
        error ? null : (
          <p className="text-sm text-muted">Checking…</p>
        )
      ) : (
        <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <div>
            <p className="text-large text-ink tabular-nums">{fmtCount(live.onlineNow)}</p>
            <p className="mt-2 text-sm text-muted">{live.onlineNow === 1 ? 'tab open' : 'tabs open'} in the last 2 minutes</p>
          </div>
          <ChartBlock title="Where they are">
            <Bars items={pages} empty="Nobody right now." />
          </ChartBlock>
          <ChartBlock title="Last 15 minutes" note="Tabs open each minute, oldest first.">
            <Histogram
              bins={minutes.map((n, i) => ({ label: i === minutes.length - 1 ? 'now' : `${minutes.length - 1 - i} min ago`, value: n }))}
              height={60}
              labelEvery={7}
              valueHead="Tabs open"
              empty="Nobody in the last 15 minutes."
            />
          </ChartBlock>
        </div>
      )}
    </Panel>
  )
}
