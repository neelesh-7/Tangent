import { Outlet, ScrollRestoration } from 'react-router-dom'
import { RouteAnnouncer } from './RouteAnnouncer'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/**
 * App chrome for every route except the printables: skip link, sticky header
 * (logo, Lessons, My progress), <main id="main"> and a one-line footer.
 */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="fixed left-3 top-3 z-[60] -translate-y-24 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-on-brand shadow-pop transition-transform focus-visible:translate-y-0"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <SiteFooter />
      <RouteAnnouncer />
      <ScrollRestoration getKey={(location) => (location.key === 'default' ? location.pathname : location.key)} />
    </div>
  )
}
