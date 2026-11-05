import { Link, useLocation } from 'react-router-dom'
import { FEATURES, SITE_NAME } from '../../config'
import { useAccount } from '../../lib/progress/account'
import { cx } from '../ui/cx'
import { Logo } from '../ui/Logo'
import { Container } from './Container'

/** The lesson list (home) and everything you reach from it: lessons, practice, tests and the exam. */
const LESSON_ROUTES = ['/course/', '/practice/', '/test/', '/exam/', '/challenge/', '/quiz/']
/** My progress and the pages it leads to. */
const PROGRESS_ROUTES = ['/progress', '/review', '/settings']

const inLessons = (p: string) => p === '/' || LESSON_ROUTES.some((prefix) => p.startsWith(prefix))
const inProgress = (p: string) => PROGRESS_ROUTES.some((route) => p === route || p.startsWith(`${route}/`))

/**
 * Sticky top bar: the logo (home) and exactly two links, Lessons and My progress. With the
 * server (accounts on) a small "Sign in" link sits at the right; the static site has none.
 */
export function SiteHeader() {
  const { pathname } = useLocation()
  return (
    <header data-print-hide className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-lg">
      <Container size="wide" className="flex h-(--app-header-h) items-center gap-2 sm:gap-4">
        <Link
          to="/"
          aria-label={`${SITE_NAME} home`}
          className="-ml-1 flex min-h-11 shrink-0 items-center rounded-xl px-1 transition-opacity hover:opacity-85"
        >
          <Logo
            size={28}
            className="max-[359px]:gap-1.5"
            // with the extra "Sign in" link, the wordmark makes room on the narrowest phones
            wordmarkClassName={cx('max-[359px]:text-[1.15rem]', FEATURES.accounts && 'max-[399px]:sr-only')}
          />
        </Link>

        <nav aria-label="Main" className="ml-auto flex items-center">
          <NavLink to="/" active={inLessons(pathname)} current={pathname === '/'}>
            Lessons
          </NavLink>
          <NavLink to="/progress" active={inProgress(pathname)} current={pathname === '/progress'}>
            My progress
          </NavLink>
        </nav>
        {FEATURES.accounts ? <AccountLink current={pathname === '/account'} /> : null}
      </Container>
    </header>
  )
}

function NavLink({ to, active, current, children }: { to: string; active: boolean; current: boolean; children: string }) {
  return (
    <Link
      to={to}
      aria-current={current ? 'page' : undefined}
      className={cx(
        'relative inline-flex h-11 items-center rounded-xl px-2 text-[0.95rem] font-semibold whitespace-nowrap transition-colors max-[359px]:px-1.5 max-[359px]:text-[0.875rem] sm:px-3.5',
        active ? 'text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      {children}
      <span
        aria-hidden="true"
        className={cx(
          'absolute inset-x-2 -bottom-[7px] h-[3px] rounded-full bg-brand-600 transition-opacity max-[359px]:inset-x-1.5 sm:inset-x-3.5',
          active ? 'opacity-100' : 'opacity-0',
        )}
      />
    </Link>
  )
}

/** "Sign in" (or "Account" once signed in). Mounting it also keeps a signed-in learner's progress syncing on every page. */
function AccountLink({ current }: { current: boolean }) {
  const { account } = useAccount()
  return (
    <Link
      to="/account"
      aria-current={current ? 'page' : undefined}
      className="inline-flex h-11 shrink-0 items-center rounded-xl px-2 text-sm font-medium whitespace-nowrap text-muted transition-colors hover:bg-surface-2 hover:text-ink max-[359px]:px-1.5"
    >
      {account ? 'Account' : 'Sign in'}
    </Link>
  )
}
