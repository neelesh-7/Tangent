/**
 * The admin dashboard shell's rules (AdminShell.tsx): which section a route belongs to, which page
 * it shows, its heading and tab title, the sidebar's items, whether the sidebar is collapsed, and
 * the counts on the Jobs item and the header's bell. Pure (no DOM), unit-tested in shell.test.ts.
 */
import type { ResolvedTheme } from '../components/layout/theme'
import { routeHash, type Route } from './jobs'
import type { Job } from './types'

/** The sidebar's sections. */
export type Section = 'home' | 'jobs' | 'new' | 'replace' | 'analytics'

/** The section a route belongs to: a job's own page is under Jobs, every analytics tab under Analytics. */
export function routeSection(route: Route): Section {
  return route.view === 'job' ? 'jobs' : route.view
}

/**
 * Which page a route shows: its hash without the analytics filters, so changing a filter stays on
 * the page while another tab, job or lesson is a new one (the shell scrolls back to the top and
 * checks the jobs again).
 */
export function pageKey(route: Route): string {
  return routeHash(route.view === 'analytics' ? { ...route, query: '' } : route)
}

/** What siteLinkClick reads of a click (a React mouse event has it all). */
export interface LinkClick {
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  preventDefault(): void
}

/**
 * A View site link's click handler. With the host's `navigate` (the site's router), a plain left
 * click moves to `siteHref` within the site instead of loading it again, so an upload carries on; a
 * click meant for a new tab or window (a middle click, or with Ctrl, Cmd, Shift or Alt held) is left
 * to the browser. `after` (closing a menu or the overlay) runs either way.
 */
export function siteLinkClick(siteHref: string, navigate: ((href: string) => void) | undefined, after?: () => void): (e: LinkClick) => void {
  return (e) => {
    after?.()
    if (navigate && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault()
      navigate(siteHref)
    }
  }
}

export interface NavItem {
  section: Section
  label: string
  href: string
}

/** The sidebar's sections, top to bottom. */
export const NAV_ITEMS: readonly NavItem[] = [
  { section: 'home', label: 'Dashboard', href: '#/' },
  { section: 'jobs', label: 'Jobs', href: '#/jobs' },
  { section: 'new', label: 'New lesson', href: '#/new' },
  { section: 'replace', label: 'Replace a video', href: '#/replace' },
  { section: 'analytics', label: 'Analytics', href: '#/analytics' },
]

const HEADINGS: Record<Section, { title: string; subtitle: string }> = {
  home: { title: 'Dashboard', subtitle: 'This week on the site' },
  jobs: { title: 'Jobs', subtitle: 'Uploads and lessons waiting for review' },
  new: { title: 'New lesson', subtitle: 'Upload a recording to make a lesson' },
  replace: { title: 'Replace a video', subtitle: 'Swap the video of a live lesson' },
  analytics: { title: 'Analytics', subtitle: 'Anonymous counts for the whole site' },
}

export interface Heading {
  title: string
  /** null on a job's page, which says which job itself */
  subtitle: string | null
}

/** The header's title (the page's only h1) and the line under it. */
export function sectionHeading(route: Route): Heading {
  const { title, subtitle } = HEADINGS[routeSection(route)]
  return { title, subtitle: route.view === 'job' ? null : subtitle }
}

export const ADMIN_TITLE = 'Admin dashboard'

/** The tab's title before the site's name (useDocumentTitle adds it): "Jobs · Admin dashboard". */
export function documentTitle(route: Route): string {
  const section = routeSection(route)
  return section === 'home' ? ADMIN_TITLE : `${HEADINGS[section].title} · ${ADMIN_TITLE}`
}

// ---------------------------------------------------------------------------
// The sidebar
// ---------------------------------------------------------------------------

/**
 * From Tailwind's md breakpoint (48rem, 768 px) up the sidebar pushes the content and remembers its
 * state; the shell's md: and max-md: classes switch at the same width.
 */
export const WIDE_QUERY = '(min-width: 48rem)'

/** What STORAGE_KEYS.adminSidebar holds. */
export type SidebarPref = 'collapsed' | 'expanded'

/** The stored choice; anything else (nothing stored, storage blocked) is the default, expanded. */
export function parseSidebarPref(stored: string | null): SidebarPref {
  return stored === 'collapsed' ? 'collapsed' : 'expanded'
}

/**
 * Whether the sidebar shows icons only. At phone width (`wide` false) it is the icon rail, open over
 * the content only while `phoneOpen`; from md up it follows the stored choice.
 */
export function sidebarCollapsed(wide: boolean, stored: string | null, phoneOpen: boolean): boolean {
  return wide ? parseSidebarPref(stored) === 'collapsed' : !phoneOpen
}

// ---------------------------------------------------------------------------
// Counts and labels
// ---------------------------------------------------------------------------

export interface JobAttention {
  /** ready for review: the Jobs item's badge */
  waiting: number
  failed: number
  /** waiting plus failed: the jobs that need a person (the bell) */
  attention: number
}

/** The jobs that need a person: for the Jobs badge, the bell and the home's Waiting for review card. */
export function jobAttention(jobs: readonly Job[]): JobAttention {
  let waiting = 0
  let failed = 0
  for (const job of jobs) {
    if (job.status === 'ready_for_review') waiting++
    else if (job.status === 'failed') failed++
  }
  return { waiting, failed, attention: waiting + failed }
}

/** A count on a badge: "3", "99+". */
export function countText(n: number): string {
  return n > 99 ? '99+' : String(n)
}

/** A sidebar item's name for a screen reader and its tooltip: "Jobs, 2 waiting for review". */
export function navLabel(label: string, waiting: number): string {
  return waiting > 0 ? `${label}, ${waiting} waiting for review` : label
}

/** The bell's name: "1 job needs attention", "2 jobs need attention". */
export function attentionLabel(n: number): string {
  return n === 1 ? '1 job needs attention' : `${n} jobs need attention`
}

/** What the theme button switches to, and its name. */
export function themeSwitch(shown: ResolvedTheme): { next: ResolvedTheme; label: string } {
  return shown === 'dark' ? { next: 'light', label: 'Switch to light theme' } : { next: 'dark', label: 'Switch to dark theme' }
}
