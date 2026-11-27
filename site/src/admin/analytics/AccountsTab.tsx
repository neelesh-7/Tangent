/**
 * Accounts: how many there are (admins left out), made per day, synced, active, signed in now,
 * sign-ups and sign-ins per day, the account form from opened to signed up, signed-in browsers per
 * day, and account holders' activity with sign-up cohorts. Counts only; never a username.
 */
import { Notice, Panel } from '../parts'
import { useSeries } from './analyticsApi'
import { ChartBlock, DataTable, Empty, Funnel, LineChart, StatGrid, StatTile } from './charts'
import { fmtCount, fmtDay, fmtPct, funnel, share } from './chartMath'
import type { TabContext } from './model'

export function AccountsTab({ ctx }: { ctx: TabContext }) {
  const { report, counts } = ctx
  const a = report.accounts
  const L = report.learners
  const days = report.range.days.map((d) => fmtDay(d))
  const sum = (v: readonly number[]) => v.reduce((x, y) => x + y, 0)
  const form = funnel([
    { label: 'Opened the account form', value: counts.get('account.form', '', 0) },
    { label: 'Signed up', value: counts.get('account.form', '', 1) },
  ])

  return (
    <div className="space-y-6">
      <Panel title="Accounts">
        <StatGrid>
          <StatTile
            label="Accounts"
            value={fmtCount(a.total)}
            hint={a.excludedAdmins > 0 ? `${fmtCount(a.excludedAdmins)} admin ${a.excludedAdmins === 1 ? 'account' : 'accounts'} left out` : 'all time'}
          />
          <StatTile label="Made in these dates" value={fmtCount(a.createdInRange)} />
          <StatTile label="Saved progress" value={fmtCount(a.synced)} hint={`${fmtPct(share(a.synced, a.total))} of accounts`} />
          <StatTile label="Signed in now" value={fmtCount(a.signedInNow)} hint="with a session that hasn't ended" />
          <StatTile label="Active in 7 days" value={fmtCount(a.active7)} hint="saved progress" />
          <StatTile label="Active in 30 days" value={fmtCount(a.active30)} hint="saved progress" />
          <StatTile label="Sign-ins" value={fmtCount(sum(report.daily['auth.login']))} hint="in these dates" />
          <StatTile label="Failed sign-ins" value={fmtCount(sum(report.daily['auth.login_fail']))} hint="in these dates" />
        </StatGrid>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <ChartBlock title="Accounts made per day">
            <LineChart
              labels={days}
              series={[{ label: 'Accounts made', values: a.perDay }]}
              ariaLabel={`Accounts made per day: ${fmtCount(a.createdInRange)} in these dates`}
            />
          </ChartBlock>
          <ChartBlock title="Sign-ups and sign-ins per day" note="Counted by the server as they happen.">
            <LineChart
              labels={days}
              series={[
                { label: 'Sign-ups', values: report.daily['auth.signup'] },
                { label: 'Sign-ins', values: report.daily['auth.login'] },
              ]}
              ariaLabel="Sign-ups and sign-ins per day"
            />
          </ChartBlock>
        </div>
      </Panel>

      <Panel title="Getting an account">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartBlock title="The account form" note={`Signed in with the form: ${fmtCount(counts.get('account.form', '', 2))}.`}>
            <Funnel steps={form} pct={fmtPct} />
          </ChartBlock>
          <SignedInBrowsers ctx={ctx} />
        </div>
      </Panel>

      <Panel title="Account holders">
        {L.partial ? <Notice className="mb-3">Some accounts saved progress since their figures were last built. They catch up within the hour.</Notice> : null}
        <StatGrid>
          <StatTile label="Accounts with progress" value={fmtCount(L.accounts)} hint="admins left out" />
          <StatTile label="Started a review" value={fmtCount(L.review[0])} hint={`${fmtCount(L.review[1])} finished one`} />
          <StatTile label="Started a challenge" value={fmtCount(L.challenge[0])} hint={`${fmtCount(L.challenge[1])} finished one`} />
        </StatGrid>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <ChartBlock
            title="Active accounts per day"
            note="Accounts that answered, watched or practiced that day (each account keeps its last 120 active days)."
          >
            <LineChart labels={days} series={[{ label: 'Active accounts', values: L.activeByDay }]} ariaLabel="Active accounts per day" />
          </ChartBlock>
          <ChartBlock title="Sign-up weeks" note="Accounts made each week, and how many were active in that week and each week after.">
            <Cohorts cohorts={L.cohorts} />
          </ChartBlock>
        </div>
      </Panel>
    </div>
  )
}

function Cohorts({ cohorts }: { cohorts: { week: string; signups: number; active: number[] }[] }) {
  const shown = cohorts.filter((c) => c.signups > 0)
  if (shown.length === 0) return <Empty>No accounts made in the last 12 weeks.</Empty>
  const width = Math.max(...shown.map((c) => c.active.length))
  return (
    <DataTable
      head={['Week', 'Made', ...Array.from({ length: width }, (_, w) => (w === 0 ? 'Same week' : `+${w}`))]}
      rows={shown.map((c) => [
        c.week.replace(/^\d{4}-W/, 'Week '),
        fmtCount(c.signups),
        ...Array.from({ length: width }, (_, w) => (w < c.active.length ? `${fmtCount(c.active[w])} (${fmtPct(share(c.active[w], c.signups))})` : '')),
      ])}
    />
  )
}

function SignedInBrowsers({ ctx }: { ctx: TabContext }) {
  const { data, error } = useSeries('visit.acct', '', ctx.filters.from, ctx.filters.to, ctx.onAuthLost)
  return (
    <ChartBlock title="Signed-in browsers per day" note="Browsers that visited while signed in to an account.">
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : !data ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <LineChart
          labels={data.days.map((d) => fmtDay(d))}
          series={[{ label: 'Signed-in browsers', values: data.buckets[0] ?? data.days.map(() => 0) }]}
          ariaLabel="Signed-in browsers per day"
        />
      )}
    </ChartBlock>
  )
}
