/**
 * The site: page views by kind and per day, activity by hour (Eastern time), devices, how people
 * arrive, prints, crashes, missing pages and video errors, and the server's own health (memory,
 * database, disk, the count ingest and the pipeline jobs).
 */
import { formatBytes } from '../jobs'
import { Panel } from '../parts'
import { Bars, ChartBlock, DataTable, Histogram, LineChart, StatGrid, StatTile } from './charts'
import { EMPTY, fmtCount, fmtCountOf, fmtDay, fmtDuration, fmtHour, fmtPct, share } from './chartMath'
import { DEVICE_LABELS, SOURCE_LABELS, keyed, lessonTitle, pageLabel, unitTitle, type TabContext } from './model'

const PRINT_KINDS = ['Worksheet', 'Notes', 'Unit pack'] as const

export function SiteTab({ ctx }: { ctx: TabContext }) {
  const { report, counts, o } = ctx
  const views = counts.sum('page')
  const pages = keyed(counts, 'page', pageLabel).map((p) => ({ ...p, note: fmtPct(share(p.value, views)) }))
  const devices = keyed(counts, 'visit.device', (k) => DEVICE_LABELS[k] ?? k)
  const sources = keyed(counts, 'visit.from', (k) => SOURCE_LABELS[k] ?? k)
  const errors = keyed(counts, 'error', pageLabel)
  const videoErrors = keyed(counts, 'video.error', (k) => lessonTitle(k, o))
  const printKeys = counts.keys('print').filter((k) => counts.sum('print', k) > 0)
  const printName = (k: string) => (o.lessons.has(k) ? lessonTitle(k, o) : o.unitById.has(k) ? unitTitle(k, o) : lessonTitle(k, o))
  const hourTotal = report.hours.reduce((a, b) => a + b, 0)
  const s = report.system
  const ingest = [
    ['Since the server started', s.ingest.sinceStart],
    ['Last hour', s.ingest.lastHour],
  ] as const

  return (
    <div className="space-y-6">
      <Panel title="Pages">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartBlock title="Page views per day">
            <LineChart
              labels={report.range.days.map((d) => fmtDay(d))}
              series={[{ label: 'Page views', values: report.daily.page }]}
              ariaLabel={`Page views per day: ${fmtCount(views)} in these dates`}
            />
          </ChartBlock>
          <ChartBlock title="Page views by kind" note={`${fmtCount(views)} in these dates.`}>
            <Bars items={pages} valueHead="Views" />
          </ChartBlock>
        </div>
        <div className="mt-6">
          <ChartBlock title="Activity by hour (Eastern time)" note="Page views by the hour they happened, every day in these dates added together.">
            <Histogram
              bins={report.hours.map((n, h) => ({ label: fmtHour(h), value: n }))}
              height={110}
              labelEvery={3}
              valueHead="Page views"
              empty="No page views in these dates."
            />
            {hourTotal > 0 ? (
              <p className="mt-1 text-xs text-faint">
                Busiest: {fmtHour(report.hours.indexOf(Math.max(...report.hours)))} ({fmtPct(share(Math.max(...report.hours), hourTotal))} of page views).
              </p>
            ) : null}
          </ChartBlock>
        </div>
      </Panel>

      <Panel title="Visitors">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartBlock title="Devices" note="Browser-days, by screen size.">
            <Bars items={devices} />
          </ChartBlock>
          <ChartBlock title="How they arrived" note="Per tab opened, from the kind of site it came from (never the address).">
            <Bars items={sources} />
          </ChartBlock>
        </div>
      </Panel>

      <Panel title="Prints">
        {printKeys.length === 0 ? (
          <p className="text-sm text-muted">Nothing printed in these dates.</p>
        ) : (
          <DataTable
            head={['Lesson or unit', ...PRINT_KINDS]}
            rows={printKeys
              .map((k) => ({ k, total: counts.sum('print', k) }))
              .sort((a, b) => b.total - a.total)
              .map(({ k }) => [printName(k), ...PRINT_KINDS.map((_, b) => fmtCount(counts.get('print', k, b)))])}
          />
        )}
      </Panel>

      <Panel title="Problems">
        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <ChartBlock title="Pages that crashed" note="The error page was shown.">
            <Bars items={errors} empty="No crashes counted." />
          </ChartBlock>
          <ChartBlock title="Page not found">
            <p className="text-large text-ink tabular-nums">{fmtCount(counts.get('page', 'not-found'))}</p>
            <p className="mt-2 text-sm text-muted">views of the not-found page</p>
          </ChartBlock>
          <ChartBlock title="Videos that didn't load">
            <Bars items={videoErrors} empty="No video errors counted." />
          </ChartBlock>
        </div>
      </Panel>

      <Panel title="Server">
        <StatGrid>
          <StatTile label="Running for" value={fmtDuration(s.uptimeSec)} />
          <StatTile label="Memory" value={formatBytes(s.rssBytes)} hint={`${formatBytes(s.heapUsedBytes)} in use by scripts`} />
          <StatTile label="Database" value={formatBytes(s.dbBytes)} hint={fmtCountOf(s.statsDailyRows, 'daily count row')} />
          <StatTile label="Free disk" value={s.diskFreeBytes === null ? EMPTY : formatBytes(s.diskFreeBytes)} />
          <StatTile
            label="Account summaries"
            value={fmtCount(s.factsRows)}
            hint={s.factsLagging > 0 ? `${fmtCount(s.factsLagging)} waiting to be rebuilt` : 'all up to date'}
          />
        </StatGrid>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <ChartBlock title="Counts received" note="Requests to the count endpoint. Opted out: the browser asked not to be tracked, so nothing was read.">
            <DataTable
              head={['', 'Requests', 'Counts', 'Dropped', 'Rate-limited', 'Opted out', 'Refused']}
              rows={ingest.map(([label, c]) => [
                label,
                fmtCount(c.batches),
                fmtCount(c.events),
                fmtCount(c.dropped),
                fmtCount(c.limited),
                fmtCount(c.optedOut),
                fmtCount(c.rejected),
              ])}
            />
          </ChartBlock>
          <ChartBlock title="Pipeline jobs" note="Lesson and replacement jobs by status.">
            {Object.keys(s.jobs).length === 0 ? (
              <p className="text-sm text-muted">No jobs.</p>
            ) : (
              <DataTable head={['Status', 'Jobs']} rows={Object.entries(s.jobs).map(([status, n]) => [status.replace(/_/g, ' '), fmtCount(n)])} />
            )}
          </ChartBlock>
        </div>
      </Panel>
    </div>
  )
}
