/**
 * The admin dashboard's sidebar (AdminShell.tsx): the white Tangent mark with "Tangent admin" and the
 * signed-in admin (its top block lines up with the header beside it, so the two read as one top bar,
 * like the site header with the mark top left); the sections (Jobs with the count waiting for
 * review in a white pill); View site (on the site's own host); and Hide/Show at the bottom, a
 * double chevron that turns with the sidebar.
 *
 * In the redesign's grammar the items are rows divided by 1 px lines. The current one is marked by
 * shape, not only by colour: a white bar down its left edge, a tint, and (expanded) an arrow at its
 * right end, besides aria-current. Expanded it shows icons, labels and the count; collapsed it is
 * an icon rail with no labels and no count (as the owner's template draws it), each icon named by
 * its label, with the count in words, and showing that as a tooltip. Router-free (plain links; the
 * host may take over View site's click), so both hosts use it. Its render test is in shell.test.ts.
 */
import type { MouseEventHandler, Ref } from 'react'
import { cx } from '../components/ui/cx'
import { ChartIcon, ChevronsRightIcon, ExternalLinkIcon, GridIcon, ListIcon, PlusIcon, UploadIcon, type IconComponent } from '../components/ui/Icon'
import { LogoMark } from '../components/ui/Logo'
import { Tooltip } from '../components/ui/Tooltip'
import { SITE_NAME } from '../config'
import type { Route } from './jobs'
import { Arrow, CountPill } from './parts'
import { NAV_ITEMS, countText, navLabel, routeSection, siteLinkClick, type Section } from './shell'

const SECTION_ICONS: Record<Section, IconComponent> = {
  home: GridIcon,
  jobs: ListIcon,
  new: PlusIcon,
  replace: UploadIcon,
  analytics: ChartIcon,
}

/**
 * One row. Every row keeps a 4 px left border so the labels line up; the current one fills it white
 * (5:1 or more against the row's tint and the sidebar, contrast.test.ts). In the collapsed rail a
 * 4 px right padding (pr-1) balances it, so each icon sits on the rail's centre, under the logo. The
 * focus outline sits just inside the row, so the sidebar's own scroll box never clips it.
 */
const itemClass = (current: boolean) =>
  cx(
    'relative flex min-h-12 w-full items-center text-lg font-medium text-ink transition-colors focus-visible:-outline-offset-2',
    current ? 'border-l-4 border-l-brand-600 bg-surface-2' : 'border-l-4 border-l-transparent hover:bg-surface-2',
  )

export interface AdminSidebarProps {
  /** the sidebar's id (the toggle's aria-controls) */
  id: string
  route: Route
  username: string
  /** the site's home, for View site; null: no View site (a host that isn't the site) */
  siteHref: string | null
  /** the host's move within the site, for View site (AdminShellProps.navigate) */
  navigate?: (href: string) => void
  /** jobs ready for review: the count on Jobs */
  waiting: number
  /** icons only */
  collapsed: boolean
  /** open over the content (phone width) */
  overlay: boolean
  onToggle: () => void
  /** a link was followed (closes the overlay) */
  onNavigate?: () => void
  toggleRef?: Ref<HTMLButtonElement>
}

/**
 * Fixed at the left below md (the rail, or the overlay when open), sticky beside the content from
 * md up. The current section is marked (a job's page is Jobs, every analytics tab is Analytics).
 */
export function AdminSidebar({ id, route, username, siteHref, navigate, waiting, collapsed, overlay, onToggle, onNavigate, toggleRef }: AdminSidebarProps) {
  const current = routeSection(route)
  return (
    <div
      id={id}
      className={cx(
        'flex flex-col border-r border-line bg-canvas transition-[width] duration-200 ease-out motion-reduce:transition-none',
        'max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 md:sticky md:top-0 md:z-40 md:h-dvh md:shrink-0',
        // collapsed: no overflow, so the tooltips can show beside the rail, except on a screen too
        // short for the rail (a phone held sideways), where reaching Show matters more
        collapsed
          ? 'w-16 [@media(max-height:30rem)]:overflow-x-hidden [@media(max-height:30rem)]:overflow-y-auto'
          : 'w-64 overflow-x-hidden overflow-y-auto',
        overlay && 'shadow-pop',
      )}
    >
      {/* min-h-16 with its border, like the header beside it, so the two bottom lines meet */}
      <div className={cx('flex min-h-16 shrink-0 items-center gap-2.5 border-b border-line', collapsed ? 'justify-center' : 'px-5')}>
        <LogoMark size={30} />
        {collapsed ? null : (
          <div className="min-w-0">
            {/* set like the site header's wordmark */}
            <p className="truncate font-display text-[1.3rem] leading-none font-medium tracking-[-0.025em] text-ink">{SITE_NAME} admin</p>
            <p className="mt-1 truncate text-sm text-muted">{username}</p>
          </div>
        )}
      </div>

      <nav aria-label="Admin" className="flex-1 pt-4">
        <ul className="border-t border-line">
          {NAV_ITEMS.map((item) => (
            <li key={item.section} className="border-b border-line">
              <SidebarLink
                href={item.href}
                label={item.label}
                icon={SECTION_ICONS[item.section]}
                current={item.section === current}
                collapsed={collapsed}
                count={item.section === 'jobs' ? waiting : 0}
                onClick={onNavigate}
              />
            </li>
          ))}
          {siteHref === null ? null : (
            <>
              {/* a gap between the sections and the way out to the site, closed by the next row's line */}
              <li aria-hidden="true" className="h-6 border-b border-line" />
              <li className="border-b border-line">
                <SidebarLink
                  href={siteHref}
                  label="View site"
                  icon={ExternalLinkIcon}
                  current={false}
                  collapsed={collapsed}
                  count={0}
                  onClick={siteLinkClick(siteHref, navigate, onNavigate)}
                />
              </li>
            </>
          )}
        </ul>
      </nav>

      {/* above the home indicator of a phone's screen (viewport-fit=cover); env() is 0 where there is none */}
      <div className="shrink-0 border-t border-line pb-[env(safe-area-inset-bottom)]">
        <Tooltip content="Show the sidebar" side="right" disabled={!collapsed} className="w-full">
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={!collapsed}
            aria-controls={id}
            aria-label={collapsed ? 'Show the sidebar' : 'Hide the sidebar'}
            onClick={onToggle}
            className={cx(itemClass(false), collapsed ? 'justify-center pr-1' : 'gap-3 px-4')}
          >
            {/* points right to show the sidebar; turned half round (pointing left) while it is open */}
            <ChevronsRightIcon className={cx('transition-transform duration-200 ease-out motion-reduce:transition-none', !collapsed && 'rotate-180')} />
            {collapsed ? null : <span>Hide</span>}
          </button>
        </Tooltip>
      </div>
    </div>
  )
}

interface SidebarLinkProps {
  href: string
  label: string
  icon: IconComponent
  current: boolean
  collapsed: boolean
  /** a count on the item (0: none) */
  count: number
  onClick?: MouseEventHandler<HTMLAnchorElement>
}

/**
 * One item. Expanded: the icon, the label and the count in a white pill. Collapsed: the icon only,
 * named by the label with the count in words ("Jobs, 2 waiting for review"), which is also its
 * tooltip. The same link either way, so a focused item keeps its focus.
 */
function SidebarLink({ href, label, icon: Icon, current, collapsed, count, onClick }: SidebarLinkProps) {
  const name = navLabel(label, count)
  return (
    <Tooltip content={name} side="right" disabled={!collapsed} className="w-full">
      <a
        href={href}
        aria-current={current ? 'page' : undefined}
        aria-label={collapsed || count > 0 ? name : undefined}
        onClick={onClick}
        className={cx(itemClass(current), collapsed ? 'justify-center pr-1' : 'gap-3 pr-4 pl-4')}
      >
        <Icon />
        {collapsed ? null : <span className="min-w-0 flex-1 truncate">{label}</span>}
        {count > 0 && !collapsed ? <CountPill>{countText(count)}</CountPill> : null}
        {current && !collapsed ? <Arrow className="text-[1.1em]" /> : null}
      </a>
    </Tooltip>
  )
}
