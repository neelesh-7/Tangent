import { Link, useLocation } from 'react-router-dom'
import { cx } from '../ui/cx'
import { TAB_NAV } from './navItems'

/**
 * Bottom tab bar for phones (hidden from md up): 64 px plus the safe area (index.css sets
 * --app-tabbar-h to match, which AppLayout, sticky bars and the ring read), full-width 44 px+
 * targets. The current page shows as a white pill behind its icon and a bolder label, not by
 * colour alone (in the grey theme every text colour is near white). The bar is solid canvas, not
 * see-through: the white footer (or any white panel) scrolling under a 95% grey bar would lighten it
 * to #757575, and the grey theme's muted labels on that drop to 4.2:1 (solid: 4.6:1).
 */
export function MobileTabBar() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Main"
      data-print-hide
      data-stage-ignore
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas pb-safe md:hidden"
    >
      {/* 63 px + the 1 px top border: 4rem, as --app-tabbar-h says */}
      <ul className="mx-auto grid h-[calc(4rem-1px)] max-w-lg grid-cols-4 px-1">
        {TAB_NAV.map((item) => {
          const active = item.match(pathname)
          const Icon = item.icon
          return (
            <li key={item.to} className="flex">
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className="group flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[0.75rem] leading-none text-ink focus-visible:outline-offset-[-3px]"
              >
                <span
                  className={cx(
                    'grid h-8 w-14 place-items-center rounded-full transition-colors duration-200',
                    active ? 'bg-brand-600 text-on-brand' : 'text-ink group-active:bg-surface-2',
                  )}
                >
                  <Icon size={20} strokeWidth={active ? 2.2 : 1.9} />
                </span>
                <span className={active ? 'font-semibold text-ink' : 'font-medium text-muted'}>{item.short}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
