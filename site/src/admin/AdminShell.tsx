/**
 * The admin dashboard's frame (owner request, Nov 17: a dashboard with a collapsible sidebar, in the
 * site's own colours, fonts, mark and icons), shared by both hosts: the site's /admin page
 * (src/pages/AdminPage.tsx) and the API host's own build (AdminApp.tsx). It is router-free (that
 * build has no react-router): plain links, and the hash route, the admin and the sign-out as props.
 *
 * - The sidebar (AdminSidebar.tsx), with the white Tangent mark at its top. From md (768 px) up it
 *   pushes the content and remembers its state (STORAGE_KEYS.adminSidebar); at phone width it is an
 *   icon rail that opens over the content, with a scrim, and the content can't be reached (inert)
 *   until it closes.
 * - The header bar beside the mark: a bell while a job needs attention, the light/dark switch and
 *   the account menu (View site, Sign out), like the site header's right end.
 * - Under it, in <main id="main">: the section's title (the page's only h1, at the site's page-title
 *   size, AdminTitle) and subtitle, the upload strip (UploadViews.tsx) and the page (AdminView).
 *   Like the rest of the admin it has no ring and no scroll effects: the title does not reveal.
 * - After <main>, in the same column: the host's `card` (the session-ended card), inert with it.
 * - The jobs list (useJobsSummary.ts), one poll for the badge, the bell, the home and the Jobs table.
 * - A new page (pageKey) starts at the top: the links are hash links, which never scroll by themselves.
 *
 * AdminGateFrame holds what the hosts show instead (checking, signing in, not an admin, errors),
 * now that /admin has no site header around it. The pure rules are in shell.ts.
 */
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { setThemePreference, useResolvedTheme } from '../components/layout/theme'
import { Badge } from '../components/ui/Badge'
import { cx } from '../components/ui/cx'
import { BellIcon, ChevronDownIcon, ExternalLinkIcon, LogOutIcon, MoonIcon, SunIcon } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { PageHeader } from '../components/ui/PageHeader'
import { readStorage, writeStorage } from '../components/ui/storage'
import { Tooltip } from '../components/ui/Tooltip'
import { useMediaQuery } from '../components/ui/useMediaQuery'
import { SITE_NAME, STORAGE_KEYS } from '../config'
import { AdminSidebar } from './AdminSidebar'
import { readyToSignOut } from './currentUpload'
import { AdminView } from './Dashboard'
import type { Route } from './jobs'
import { WIDE_QUERY, attentionLabel, countText, pageKey, sectionHeading, sidebarCollapsed, siteLinkClick, themeSwitch, type SidebarPref } from './shell'
import { UploadStrip } from './UploadViews'
import { useJobsSummary } from './useJobsSummary'

export interface AdminShellProps {
  route: Route
  /** the signed-in admin */
  username: string
  /** the host's own sign-out; the shell asks first while an upload runs, and pauses it (readyToSignOut) */
  onSignOut: () => Promise<void> | void
  /** an admin call answered 401 */
  onAuthLost: () => void
  /** the site's home page, for View site; null on a host that isn't the site (no View site then) */
  siteHref: string | null
  /**
   * The site's own move to another of its pages, for View site: the page isn't loaded again, so an
   * upload carries on. Left out, View site is a plain link.
   */
  navigate?: (href: string) => void
  /**
   * A card fixed at the bottom of the screen (SessionEndedCard, while the session-ended dialog is
   * closed), drawn at the end of the content column so the open phone overlay makes it inert with
   * the rest of the content. Never a dialog: an inert ancestor would leave it unusable.
   */
  card?: ReactNode
}

/** The signed-in dashboard: sidebar, header, upload strip and the page for `route`. */
export function AdminShell({ route, username, onSignOut, onAuthLost, siteHref, navigate, card }: AdminShellProps) {
  const summary = useJobsSummary(route, onAuthLost)
  const sidebarId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const sidebar = useSidebar(toggleRef)
  useTopOnNewPage(route)

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <SkipLink />
      <div className="flex min-h-dvh">
        <AdminSidebar
          id={sidebarId}
          route={route}
          username={username}
          siteHref={siteHref}
          navigate={navigate}
          waiting={summary.waiting}
          collapsed={sidebar.collapsed}
          overlay={sidebar.overlay}
          onToggle={sidebar.toggle}
          onNavigate={sidebar.overlay ? () => sidebar.close(true) : undefined}
          toggleRef={toggleRef}
        />
        {sidebar.overlay ? (
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-scrim motion-safe:animate-fade-in md:hidden" onClick={() => sidebar.close(true)} />
        ) : null}
        {/* below md the rail is fixed, so the column keeps its width free; under the open overlay it
            is inert, the host's card with it, so Tab and a screen reader stay in the sidebar */}
        <div className="flex min-w-0 flex-1 flex-col max-md:pl-16" inert={sidebar.overlay}>
          <AdminHeader username={username} siteHref={siteHref} navigate={navigate} attention={summary.attention} onSignOut={onSignOut} />
          {/* overflow-x-clip: nothing in a page can make the whole page scroll sideways (sticky still works).
              outline-none: <main> only takes focus from the skip link and after signing out (a jump, not a
              control), as on the site's own layout */}
          <main id="main" tabIndex={-1} className="min-w-0 flex-1 overflow-x-clip outline-none">
            <div className={cx(ADMIN_GUTTER, 'pb-16')}>
              <AdminTitle route={route} />
              <div className="mb-6 empty:hidden">
                <UploadStrip route={route} />
              </div>
              <AdminView route={route} onAuthLost={onAuthLost} summary={summary} />
            </div>
          </main>
          {card}
        </div>
      </div>
    </div>
  )
}

/**
 * Back to the top when the route shows another page (pageKey: a filter change stays put). The links
 * are hash links to no element, which never scroll, and nothing else on either host scrolls for
 * them (/admin is outside the site layout's ScrollRestoration; the API host's build has no router).
 */
function useTopOnNewPage(route: Route) {
  const page = pageKey(route)
  const shown = useRef(page)
  useEffect(() => {
    if (shown.current === page) return
    shown.current = page
    window.scrollTo(0, 0)
  }, [page])
}

/**
 * The sidebar's state. From md up: the stored choice (expanded by default), saved on every toggle.
 * At phone width: always the icon rail at first; Show opens it over the content, and Hide, a link,
 * the scrim or Escape close it (focus goes back to the toggle). Crossing the breakpoint closes it.
 */
function useSidebar(toggleRef: RefObject<HTMLButtonElement | null>) {
  const wide = useMediaQuery(WIDE_QUERY, true)
  const [stored, setStored] = useState(() => readStorage(STORAGE_KEYS.adminSidebar))
  const [phoneOpen, setPhoneOpen] = useState(false)
  const [wasWide, setWasWide] = useState(wide)
  if (wasWide !== wide) {
    setWasWide(wide)
    setPhoneOpen(false)
  }
  const collapsed = sidebarCollapsed(wide, stored, phoneOpen)
  const overlay = !wide && phoneOpen

  const close = useCallback(
    (refocus: boolean) => {
      setPhoneOpen(false)
      if (refocus) toggleRef.current?.focus()
    },
    [toggleRef],
  )

  const toggle = () => {
    if (!wide) {
      setPhoneOpen((open) => !open)
      return
    }
    const next: SidebarPref = collapsed ? 'expanded' : 'collapsed'
    writeStorage(STORAGE_KEYS.adminSidebar, next)
    setStored(next)
  }

  useEffect(() => {
    if (!overlay) return
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') close(true)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [overlay, close])

  return { collapsed, overlay, toggle, close }
}

/** Skips the sidebar and header, without touching the hash (it holds the route). */
function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault()
        document.getElementById('main')?.focus()
      }}
      className="fixed top-3 left-3 z-[60] inline-flex min-h-11 -translate-y-24 items-center rounded-full bg-brand-600 px-5 text-body font-medium text-on-brand transition-transform focus-visible:translate-y-0 motion-reduce:transition-none"
    >
      Skip to content
    </a>
  )
}

/**
 * The content column's side padding, shared by the header bar and <main> so the title, the pages
 * and the header's controls keep one edge. Left-aligned (not centred), like the site's Container,
 * and capped so a table never stretches across a very wide screen.
 */
const ADMIN_GUTTER = 'w-full max-w-[96rem] px-4 sm:px-6 lg:px-8 xl:px-10'

// ---------------------------------------------------------------------------
// The section's title
// ---------------------------------------------------------------------------

/**
 * The section's title (the page's only h1) and the line under it, as the site's PageHeader sets a
 * page's: the large size, left-aligned at the content edge. Never revealed (the admin has no scroll effects).
 * Exported for its render test (shell.test.ts).
 */
export function AdminTitle({ route }: { route: Route }) {
  const { title, subtitle } = sectionHeading(route)
  return <PageHeader title={title} description={subtitle ?? undefined} reveal={false} />
}

// ---------------------------------------------------------------------------
// The header
// ---------------------------------------------------------------------------

/** The header's round icon buttons: 44 px, white icons, a tint under the pointer (like the site header's). */
const iconButtonClass = 'inline-flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10'

export interface AdminHeaderProps {
  username: string
  siteHref: string | null
  navigate?: (href: string) => void
  /** jobs ready for review or failed */
  attention: number
  onSignOut: () => Promise<void> | void
}

/**
 * The bar beside the sidebar's mark: the controls at its right end, like the site header's. The
 * page's title is under it, in <main> (AdminTitle). Exported for its render test (shell.test.ts).
 */
export function AdminHeader({ username, siteHref, navigate, attention, onSignOut }: AdminHeaderProps) {
  const ref = useRef<HTMLElement>(null)
  useHeaderHeight(ref)
  return (
    // min-h-16 with its border, like the sidebar's logo block, so the two bottom borders line up
    <header ref={ref} className="sticky top-0 z-30 flex min-h-16 items-center border-b border-line bg-canvas/85 backdrop-blur-lg">
      {/* the gutter without its cap: the controls stay at the screen's right edge, as on the site */}
      <div className="flex w-full items-center justify-end gap-1 px-4 py-2 sm:gap-2 sm:px-6 lg:px-8 xl:px-10">
        {attention > 0 ? <AttentionBell count={attention} /> : null}
        <ThemeToggle />
        <AdminAccountMenu username={username} siteHref={siteHref} navigate={navigate} onSignOut={onSignOut} />
      </div>
    </header>
  )
}

/**
 * Keeps --app-header-h (index.css: the page's scroll-padding-top, and sticky offsets under the
 * header) at the header's real height while it is shown (one row of 44 px controls, a little more
 * when the browser's text is set larger), and gives the site header its own height back afterwards.
 */
function useHeaderHeight(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const root = document.documentElement
    const observer = new ResizeObserver(() => root.style.setProperty('--app-header-h', `${el.offsetHeight}px`))
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--app-header-h')
    }
  }, [ref])
}

/** Shown only while a job is ready for review or failed; opens the jobs. */
function AttentionBell({ count }: { count: number }) {
  const label = attentionLabel(count)
  return (
    <Tooltip content={label} side="bottom" align="end">
      <a href="#/jobs" aria-label={label} className={cx(iconButtonClass, 'relative')}>
        <BellIcon />
        <Badge tone="accent" size="sm" aria-hidden="true" className="absolute top-0.5 right-0.5 tabular-nums ring-2 ring-canvas">
          {countText(count)}
        </Badge>
      </a>
    </Tooltip>
  )
}

/** Switches the theme on screen to the other one (saved like the Settings page's choice). */
function ThemeToggle() {
  const shown = useResolvedTheme()
  const { next, label } = themeSwitch(shown)
  return (
    <Tooltip content={label} side="bottom" align="end">
      <button type="button" aria-label={label} onClick={() => setThemePreference(next)} className={iconButtonClass}>
        {shown === 'dark' ? <SunIcon /> : <MoonIcon />}
      </button>
    </Tooltip>
  )
}

/** A menu item: the site account menu's (a pill row, underlined under the pointer). */
const menuItemClass =
  'flex min-h-11 items-center gap-3 rounded-full px-3 text-left text-[0.95rem] font-medium text-ink underline-offset-4 hover:bg-surface-2 hover:underline focus-visible:bg-surface-2 disabled:opacity-50'

interface AdminAccountMenuProps {
  username: string
  siteHref: string | null
  navigate?: (href: string) => void
  onSignOut: () => Promise<void> | void
}

/**
 * The admin's menu (View site when there is a site to view, Sign out), with the site's account
 * menu's keys: the arrows, Home and End move, Escape closes it and goes back to the button, Tab or a
 * click outside closes it.
 */
function AdminAccountMenu({ username, siteHref, navigate, onSignOut }: AdminAccountMenuProps) {
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]

  useEffect(() => {
    if (!open) return
    items()[0]?.focus()
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function close(refocus: boolean) {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const list = items()
    const i = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      list[(i + 1) % list.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      list[(i - 1 + list.length) % list.length]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      list[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      list[list.length - 1]?.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  async function signOut() {
    if (!readyToSignOut()) return close(true)
    setSigningOut(true)
    try {
      await onSignOut()
    } finally {
      setSigningOut(false)
      setOpen(false)
    }
    // the host now shows its sign-in in AdminGateFrame, whose <main id="main"> takes the focus
    requestAnimationFrame(() => document.getElementById('main')?.focus())
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Account: ${username}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
        // the site header's account chip: the initial on a white disc, the name, a chevron (the name
        // gives way on a phone, where the button's label still says it)
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-ink/35 py-1 pr-1 pl-1 text-body font-medium text-ink transition-colors hover:border-ink/70 hover:bg-ink/10 sm:pr-3"
      >
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-medium text-on-brand">
          {username.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-[10rem] truncate sm:inline">{username}</span>
        <ChevronDownIcon size={16} className={cx('hidden text-ink transition-transform motion-reduce:transition-none sm:block', open && 'rotate-180')} />
      </button>

      {/* max-w: below md the fixed 64 px rail (z-50) sits over the column's left edge, so the panel
          keeps inside the header's gutters, 100vw less the rail and 16 px on each side (224 px at
          320 px, the full 256 px from 352 px up); wider, it would slide under the rail */}
      {open ? (
        <div className="absolute top-full right-0 z-40 mt-2 w-64 max-w-[calc(100vw-6rem)] origin-top-right rounded-[1.25rem] border border-line-strong bg-surface p-2 shadow-pop motion-safe:animate-pop-in">
          <div className="px-3 pt-2 pb-2.5">
            <p className="text-sm text-muted">Signed in as</p>
            <p className="truncate text-body font-medium text-ink">{username}</p>
          </div>
          <div aria-hidden="true" className="my-1 h-px bg-line" />
          <div ref={menuRef} id={menuId} role="menu" aria-label={`Account: ${username}`} onKeyDown={onMenuKeyDown}>
            {siteHref === null ? null : (
              <a role="menuitem" href={siteHref} onClick={siteLinkClick(siteHref, navigate, () => setOpen(false))} className={menuItemClass}>
                <ExternalLinkIcon className="text-muted" />
                View site
              </a>
            )}
            <button role="menuitem" type="button" onClick={() => void signOut()} disabled={signingOut} className={cx(menuItemClass, 'w-full')}>
              <LogOutIcon className="text-muted" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// The gates' frame
// ---------------------------------------------------------------------------

/**
 * What the hosts show instead of the dashboard (checking, signing in, not an admin, errors), full
 * screen: the site's mark and name over the gate's card, a link to the site when there is one
 * (`siteHref`, with the host's `navigate` as in View site).
 */
export function AdminGateFrame({ siteHref, navigate, children }: { siteHref: string | null; navigate?: (href: string) => void; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <header className="flex min-h-16 items-center border-b border-line px-4 sm:px-6 lg:px-10">
        {siteHref === null ? (
          <span className="inline-flex min-h-11 items-center">
            <Logo size={30} />
          </span>
        ) : (
          <a
            href={siteHref}
            aria-label={`${SITE_NAME} home`}
            onClick={siteLinkClick(siteHref, navigate)}
            className="-ml-1 inline-flex min-h-11 items-center rounded-lg px-1 transition-opacity hover:opacity-80"
          >
            <Logo size={30} />
          </a>
        )}
      </header>
      <main id="main" tabIndex={-1} className="flex flex-1 items-center justify-center px-4 pt-10 pb-16 outline-none sm:px-6">
        <div className="w-full max-w-lg">{children}</div>
      </main>
    </div>
  )
}
