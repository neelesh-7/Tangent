/**
 * Analytics: anonymous counts and account-holder figures for the site, in tabs (overview,
 * lessons, one lesson, tests, skills, accounts, site). Loaded lazily by AdminApp
 * (#/analytics/<tab>[/<id>][?from=&to=&unit=&source=]).
 *
 * Part D of the build fills this page in; for now it says so.
 */
import { Notice, Panel } from '../parts'

export interface AnalyticsPageProps {
  /** 'overview', 'lessons', 'lesson', 'tests', 'skills', 'accounts' or 'site' (anything else: the page decides) */
  tab: string
  /** the lesson of the 'lesson' tab */
  id?: string
  /** the hash's query string without '?', e.g. 'from=2026-11-01&to=2026-11-17' */
  query: string
  /** an admin call answered 401 */
  onAuthLost: () => void
}

export function AnalyticsPage(_props: AnalyticsPageProps) {
  return (
    <div className="mx-auto max-w-2xl">
      <Panel title="Analytics">
        <Notice>This page is being built. Visitors, lessons, tests and accounts will be shown here.</Notice>
      </Panel>
    </div>
  )
}
