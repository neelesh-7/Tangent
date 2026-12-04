import { useEffect, useRef, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigationType } from 'react-router-dom'
import { FEATURES } from '../../config'
import { routeFadePath, useFadeIn } from '../../lib/motion'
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
 *
 * Moving to another page fades the new page in over 0.4 s (useFadeIn on <main>, keyed on the
 * path; docs/REDESIGN.md section 4), while the header, the footer and the ring behind stay. The
 * page a visit lands on shows at once (useFadeIn skips it), a redirect (an old link replaced by
 * its new address) does not fade again, and with motion reduced nothing fades.
 */
export function AppLayout() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const focusMode = FEATURES.focusModeRoutes.some((prefix) => pathname.startsWith(prefix))
  const mainRef = useRef<HTMLElement>(null)
  // the path the fade follows: a link or the back button moves it, a redirect does not
  const [fadePath, setFadePath] = useState(pathname)
  const nextFadePath = routeFadePath(fadePath, pathname, navigationType)
  if (nextFadePath !== fadePath) setFadePath(nextFadePath)
  useFadeIn(mainRef, [fadePath])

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
        <main ref={mainRef} id="main" tabIndex={-1} className="flex-1 outline-none">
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
