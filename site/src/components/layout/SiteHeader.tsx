import { Link, useLocation } from 'react-router-dom'
import { FEATURES, SITE_NAME } from '../../config'
import { AccountMenu } from '../account/AccountMenu'
import { cx } from '../ui/cx'
import { Logo } from '../ui/Logo'
import { Container } from './Container'
import { HeaderSearch } from './HeaderSearch'
import { HEADER_NAV } from './navItems'
import { ThemeToggle } from './ThemeToggle'

/** Sticky top bar: logo, primary nav (md+), search, theme toggle and account menu. */
export function SiteHeader() {
  const { pathname } = useLocation()
  return (
    <header data-print-hide className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-lg">
      <Container size="wide" className="flex h-(--app-header-h) items-center gap-2 sm:gap-4">
        <Link
          to="/"
          aria-label={`${SITE_NAME} home`}
          className="-ml-1 flex min-h-11 shrink-0 items-center rounded-xl px-1 transition-opacity hover:opacity-85"
        >
          <Logo size={30} />
        </Link>

        <nav aria-label="Main" className="ml-4 hidden h-full items-center gap-1 md:flex">
          {HEADER_NAV.map((item) => {
            const active = item.match(pathname)
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative inline-flex h-11 items-center rounded-xl px-3.5 text-[0.95rem] font-semibold transition-colors',
                  active ? 'text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
                )}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={cx(
                    'absolute inset-x-3.5 -bottom-[7px] h-[3px] rounded-full bg-brand-600 transition-opacity',
                    active ? 'opacity-100' : 'opacity-0',
                  )}
                />
              </Link>
            )
          })}
        </nav>

        {/* min-w-0: on a narrow phone the signed-in chip truncates the username instead of pushing the page wider */}
        <div className="ml-auto flex min-w-0 items-center gap-0.5 whitespace-nowrap sm:gap-2">
          <HeaderSearch />
          <ThemeToggle />
          {FEATURES.accounts ? <AccountMenu /> : null}
        </div>
      </Container>
    </header>
  )
}
