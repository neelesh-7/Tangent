import { Link, useLocation } from 'react-router-dom'
import { cx } from '../ui/cx'
import { TAB_NAV } from './navItems'

/** Bottom tab bar for phones (hidden from md up): 64 px tall, full-width targets. */
export function MobileTabBar() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Main"
      data-print-hide
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-safe backdrop-blur-lg md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-4">
        {TAB_NAV.map((item) => {
          const active = item.match(pathname)
          const Icon = item.icon
          return (
            <li key={item.to} className="flex">
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.72rem] font-semibold transition-colors',
                  active ? 'text-brand-ink' : 'text-muted active:text-ink',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'absolute top-0 h-[3px] w-8 rounded-b-full bg-brand-600 transition-[opacity,transform] duration-200',
                    active ? 'opacity-100' : 'scale-x-50 opacity-0',
                  )}
                />
                <span className={cx('grid h-7 w-12 place-items-center rounded-full transition-colors', active && 'bg-brand-50')}>
                  <Icon size={21} strokeWidth={active ? 2.2 : 1.9} />
                </span>
                {item.short}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
