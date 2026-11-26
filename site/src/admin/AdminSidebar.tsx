/**
 * The admin dashboard's sidebar (AdminShell.tsx): the mark, "Tangent admin" and the signed-in admin;
 * the sections (Jobs with the count waiting for review); View site (on the site's own host); and
 * Hide/Show at the bottom. Expanded it shows icons and labels; collapsed it is an icon rail, each
 * icon named by its label and showing it as a tooltip. Router-free (plain links; the host may take
 * over View site's click), so both hosts use it. Its render test is in shell.test.ts.
 */
import type { MouseEventHandler, Ref } from 'react'
import { Badge } from '../components/ui/Badge'
import { cx } from '../components/ui/cx'
import { ChartIcon, ExternalLinkIcon, GridIcon, ListIcon, PanelLeftIcon, PlusIcon, UploadIcon, type IconComponent } from '../components/ui/Icon'
import { LogoMark } from '../components/ui/Logo'
import { Tooltip } from '../components/ui/Tooltip'
import { SITE_NAME } from '../config'
import type { Route } from './jobs'
import { NAV_ITEMS, countText, navLabel, routeSection, siteLinkClick, type Section } from './shell'

const SECTION_ICONS: Record<Section, IconComponent> = {
  home: GridIcon,
  jobs: ListIcon,
  new: PlusIcon,
  replace: UploadIcon,
  analytics: ChartIcon,
}

const itemClass = (current: boolean) =>
  cx(
    'flex min-h-11 items-center rounded-xl text-sm font-semibold transition-colors',
    current ? 'bg-brand-50 text-brand-ink ring-1 ring-inset ring-brand-600' : 'text-muted hover:bg-surface-2 hover:text-ink',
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
        'flex flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out',
        'max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 md:sticky md:top-0 md:z-40 md:h-dvh md:shrink-0',
        // collapsed: no overflow, so the tooltips can show beside the rail, except on a screen too
        // short for the rail (a phone held sideways), where reaching Show matters more
        collapsed
          ? 'w-16 [@media(max-height:30rem)]:overflow-x-hidden [@media(max-height:30rem)]:overflow-y-auto'
          : 'w-64 overflow-x-hidden overflow-y-auto',
        overlay && 'shadow-pop',
      )}
    >
      <div className={cx('flex h-16 shrink-0 items-center gap-3 border-b border-line', collapsed ? 'justify-center' : 'px-4')}>
        <LogoMark size={32} />
        {collapsed ? null : (
          <div className="min-w-0">
            <p className="truncate font-display text-base font-bold leading-tight tracking-tight text-ink">{SITE_NAME} admin</p>
            <p className="truncate text-xs text-muted">{username}</p>
          </div>
        )}
      </div>

      <nav aria-label="Admin" className="flex-1 px-2 py-3">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <li key={item.section} className={collapsed ? 'flex justify-center' : undefined}>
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
              <li aria-hidden="true" className="mx-2 my-2 h-px bg-line" />
              <li className={collapsed ? 'flex justify-center' : undefined}>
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
      <div className={cx('shrink-0 border-t border-line p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]', collapsed && 'flex justify-center')}>
        <Tooltip content="Show the sidebar" side="right" disabled={!collapsed} className={collapsed ? undefined : 'w-full'}>
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={!collapsed}
            aria-controls={id}
            aria-label={collapsed ? 'Show the sidebar' : 'Hide the sidebar'}
            onClick={onToggle}
            className={cx(itemClass(false), collapsed ? 'size-11 justify-center' : 'w-full gap-3 px-3')}
          >
            <PanelLeftIcon />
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
 * One item. Collapsed it is an icon with the label as its name and tooltip, and the count as a small
 * badge on the icon. The same elements either way, so a focused item keeps its focus.
 */
function SidebarLink({ href, label, icon: Icon, current, collapsed, count, onClick }: SidebarLinkProps) {
  const name = navLabel(label, count)
  return (
    <Tooltip content={name} side="right" disabled={!collapsed} className={collapsed ? undefined : 'w-full'}>
      <a
        href={href}
        aria-current={current ? 'page' : undefined}
        aria-label={collapsed || count > 0 ? name : undefined}
        onClick={onClick}
        className={cx(itemClass(current), 'relative', collapsed ? 'size-11 justify-center' : 'w-full gap-3 px-3')}
      >
        <Icon />
        {collapsed ? null : <span className="min-w-0 flex-1 truncate">{label}</span>}
        {count > 0 ? (
          <Badge tone="accent" size="sm" aria-hidden="true" className={cx('tabular-nums', collapsed && 'absolute -top-1 -right-1 ring-2 ring-surface')}>
            {countText(count)}
          </Badge>
        ) : null}
      </a>
    </Tooltip>
  )
}
