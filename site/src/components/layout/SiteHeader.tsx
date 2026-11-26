import { useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DEFAULT_COURSE_SLUG, FEATURES, SITE_NAME } from '../../config'
import { courses, getCourse } from '../../content'
import { useScrolledPast } from '../../lib/motion'
import { hasCourseActivity, nextStep } from '../../lib/nextStep'
import { useProgress } from '../../lib/progress/store'
import { AccountMenu } from '../account/AccountMenu'
import { paths } from '../course/courseHelpers'
import { ArrowRightIcon } from '../ui/Icon'
import { Logo } from '../ui/Logo'
import { Container } from './Container'
import { foldLabel, HEADER_NAV } from './navItems'

/** How far the page scrolls before the desktop nav folds to initials (imdday folds at once). */
const FOLD_AFTER_PX = 80

interface HeaderCta {
  label: 'Start learning' | 'Continue'
  to: string
  /** what Continue leads to ("Practice · The Power Rule"), for screen readers */
  detail?: string
}

/**
 * The white pill's target, by the homepage's own rule: a new visitor starts the flagship course's
 * first unit; a returning one (hasCourseActivity) continues at their next step (nextStep, with a
 * due mastery challenge allowed to take it, as on the homepage), or the units once nothing is left.
 */
function useHeaderCta(): HeaderCta {
  const progress = useProgress()
  const flagship = getCourse(DEFAULT_COURSE_SLUG) ?? courses[0]
  return useMemo(() => {
    if (!flagship) return { label: 'Start learning', to: paths.units() }
    if (!hasCourseActivity(progress, flagship)) {
      const first = flagship.units[0]
      return { label: 'Start learning', to: first ? paths.unit(flagship, first) : paths.units() }
    }
    const step = nextStep(progress, flagship, undefined, { challenge: true })
    return step ? { label: 'Continue', to: step.href, detail: step.label } : { label: 'Continue', to: paths.units() }
  }, [progress, flagship])
}

/** Letters that fold away when the desktop nav collapses (chrome.css). */
function Fold({ children }: { children: string }) {
  return (
    <span className="tg-fold">
      <span>{children}</span>
    </span>
  )
}

/**
 * The top bar, transparent over the page (and the ring) until content scrolls under it, then the
 * page colour fades in behind it. Logo on the left; from 768 px the nav (Units, My progress,
 * Review), the account menu and the white pill on the right, folding to initials once the page
 * has scrolled 80 px and opening again under the pointer or keyboard focus (with a mouse or
 * trackpad only: touch tablets keep the full labels, chrome.css). Phones get the logo
 * and the account menu only: the tab bar carries the nav. No search and no theme switch here.
 */
export function SiteHeader() {
  const { pathname } = useLocation()
  const scrolled = useScrolledPast(0)
  const folded = useScrolledPast(FOLD_AFTER_PX)
  const cta = useHeaderCta()

  return (
    <>
      {/* Fixed, not sticky: the page's scroll-padding-top (index.css) would otherwise make the
          browser scroll to the very top whenever keyboard focus lands in a sticky header. This
          spacer holds the header's place, so the header never covers the top of the page. */}
      <div data-print-hide aria-hidden="true" className="h-(--app-header-h) shrink-0" />
      <header
        data-print-hide
        data-stage-ignore
        data-scrolled={scrolled ? '' : undefined}
        data-folded={folded ? '' : undefined}
        className="tg-header fixed inset-x-0 top-0 z-40"
      >
        <Container size="wide" className="flex h-(--app-header-h) items-center gap-3">
          <Link
            to="/"
            aria-label={`${SITE_NAME} home`}
            className="-ml-1 flex min-h-11 shrink-0 items-center rounded-lg px-1 transition-opacity hover:opacity-80"
          >
            <Logo size={30} />
          </Link>

          {/* min-w-0: on a narrow phone the signed-in chip truncates the username instead of pushing the
              page wider. The nav and the pill never shrink (shrink-0): their folding letters clip
              (chrome.css), so a squeezed nav would cut its labels; the chip's username gives way instead. */}
          <div className="tg-header-group ml-auto flex min-w-0 items-center gap-1 whitespace-nowrap lg:gap-3">
            <nav aria-label="Main" className="hidden shrink-0 md:block">
              <ul className="flex items-center">
                {HEADER_NAV.map((item) => {
                  const active = item.match(pathname)
                  const [before, letter, after] = foldLabel(item.label, item.initial)
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        aria-current={active ? 'page' : undefined}
                        className="tg-nav-link inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-body font-medium text-ink"
                      >
                        {/* the name is the whole label, read from here: the folding letters below are
                            separate boxes, which a screen reader would read as "My p rogress" */}
                        <span className="sr-only">{item.label}</span>
                        <span aria-hidden="true" className="tg-nav-text">
                          {before ? <Fold>{before}</Fold> : null}
                          <span className="tg-nav-initial">{letter}</span>
                          {after ? <Fold>{after}</Fold> : null}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>

            {FEATURES.accounts ? <AccountMenu /> : null}

            <Link
              to={cta.to}
              className="tg-cta hidden min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-brand-600 pr-4 pl-5 text-body font-medium text-on-brand hover:bg-brand-700 md:inline-flex"
            >
              <span className="sr-only">{cta.detail ? `${cta.label}: ${cta.detail}` : cta.label}</span>
              <span aria-hidden="true" className="inline-flex">
                <Fold>{cta.label}</Fold>
              </span>
              <ArrowRightIcon size={18} />
            </Link>
          </div>
        </Container>
      </header>
    </>
  )
}
