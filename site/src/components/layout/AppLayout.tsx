import { useEffect } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { FEATURES } from '../../config'
import { StageProvider } from '../stage'
import { MobileTabBar } from './MobileTabBar'
import { RouteAnnouncer } from './RouteAnnouncer'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'
import './chrome.css'

/**
 * App chrome for every route except the printable worksheet: skip link,
 * sticky header, <main id="main">, footer and (on phones) a bottom tab bar.
 * The tab bar hides on focus-mode routes (practice, tests, exam); its height is
 * exposed as the CSS variable --app-tabbar-h for sticky bottom bars.
 */
export function AppLayout() {
  const { pathname } = useLocation()
  const focusMode = FEATURES.focusModeRoutes.some((prefix) => pathname.startsWith(prefix))

  useEffect(() => {
    const root = document.documentElement
    root.dataset.tabbar = focusMode ? 'off' : 'on'
    return () => {
      delete root.dataset.tabbar
    }
  }, [focusMode])

  return (
    // StageProvider owns the one fixed 3D ring canvas behind every page (pages opt in with
    // useStagePage); it must sit inside the router because the card overlay links to lessons.
    <StageProvider>
      {/* room at the bottom for the tab bar and, on a lesson, the pinned Up-next bar (--app-pinned-h) */}
      <div className="flex min-h-dvh flex-col pb-[calc(var(--app-tabbar-h)+var(--app-pinned-h,0px))]">
        {/* a white pill with the page grey on it, like the header's; slides in on keyboard focus */}
        <a
          href="#main"
          className="fixed left-3 top-3 z-[60] inline-flex min-h-11 -translate-y-24 items-center rounded-full bg-brand-600 px-5 text-body font-medium text-on-brand shadow-pop transition-transform focus-visible:translate-y-0"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          <Outlet />
        </main>
        <SiteFooter />
        {focusMode ? null : <MobileTabBar />}
        <RouteAnnouncer />
        <ScrollRestoration getKey={(location) => (location.key === 'default' ? location.pathname : location.key)} />
      </div>
    </StageProvider>
  )
}
