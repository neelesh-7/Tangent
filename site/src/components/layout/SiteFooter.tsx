import { useId, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ABOUT_LINE, CONTACT, DEFAULT_COURSE_SLUG, DISCLAIMER, FEATURES, REGION_LINE, SITE_NAME } from '../../config'
import { getCourse } from '../../content'
import { paths } from '../course/courseHelpers'
import { ReportButton } from '../feedback/ReportButton'
import { Logo } from '../ui/Logo'
import { Container } from './Container'

const YEAR = new Date().getFullYear()

/** The gap between columns from 768 px: the grid's own, plus the width of the arrows hanging into it. */
const wideGap = 'md:gap-x-[calc(var(--col-gap)+1.5em)]'

/**
 * A row's first line sits where a one-line row centres its line in the 44 px target: half of
 * (44 px less a line) above it, the same in every row and every column, so the columns' first lines
 * share one text line and a label that wraps (such as "Save progress across devices" at 1440) only
 * adds lines below its first. The rows keep 44 px targets.
 */
const firstLine = 'py-[calc((2.75rem_-_1lh)_/_2)]'
const linkClass = `tg-footer-link inline-flex min-h-11 items-start ${firstLine} text-left text-muted underline-offset-4 transition-colors hover:text-ink hover:underline`
/** imdday's footer is one grey throughout: the headings stand out by size, not colour. */
const headingClass = 'pb-[0.55em] text-medium text-muted'
const lineClass = 'leading-snug'

/** A footer list entry: imdday's "↖" before the link, hanging in the margin from 768 px. */
function Item({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-baseline">
      <span aria-hidden="true" className="w-[1.5em] shrink-0 select-none">
        ↖
      </span>
      {children}
    </li>
  )
}

/**
 * imdday's white footer, white in both themes, on a four-column grid: Learn, You, then Tangent
 * across the last two columns (a full row of its own from 480 to 1279 px), then the logo, the
 * copyright line and the disclaimer. chrome.css (.tg-footer) scopes the colour tokens so text,
 * links, focus rings and badges read on white.
 */
export function SiteFooter() {
  const flagship = getCourse(DEFAULT_COURSE_SLUG)
  const { pathname } = useLocation()
  const tangentId = useId()
  const comingSoon = (flagship?.comingSoon ?? []).map((c) => c.title)

  return (
    <footer data-print-hide data-stage-ignore className="tg-footer mt-20 text-body">
      <Container size="wide" className="py-[calc(50.77px+2.56vw)]">
        <div className={`grid grid-cols-1 gap-x-col-gap gap-y-12 min-[480px]:grid-cols-2 ${wideGap} xl:grid-cols-4`}>
          <nav aria-label="Learn">
            <h2 className={headingClass}>Learn</h2>
            <ul className="md:-ml-[1.5em]">
              {(flagship?.units ?? []).map((unit) => (
                <Item key={unit.id}>
                  <Link className={linkClass} to={paths.unit(flagship!, unit)}>
                    Unit {unit.number}: {unit.title}
                  </Link>
                </Item>
              ))}
              <Item>
                <Link className={linkClass} to={paths.review()}>
                  Review my mistakes
                </Link>
              </Item>
              <Item>
                <Link className={linkClass} to="/progress">
                  My progress
                </Link>
              </Item>
            </ul>
          </nav>

          <nav aria-label="Account and contact">
            <h2 className={headingClass}>You</h2>
            <ul className="md:-ml-[1.5em]">
              {FEATURES.accounts ? (
                <Item>
                  <Link className={linkClass} to="/account">
                    Save progress across devices
                  </Link>
                </Item>
              ) : null}
              <Item>
                <Link className={linkClass} to={paths.settings()}>
                  Settings
                </Link>
              </Item>
              <Item>
                <Link className={linkClass} to="/privacy">
                  Privacy
                </Link>
              </Item>
              {FEATURES.reports ? (
                <Item>
                  <ReportButton context={{ kind: 'site', path: pathname }} variant="link" className={linkClass} />
                </Item>
              ) : null}
              {CONTACT.email ? (
                <Item>
                  <a className={linkClass} href={`mailto:${CONTACT.email}`}>
                    {CONTACT.label}
                  </a>
                </Item>
              ) : null}
            </ul>
            <p className={`mt-4 max-w-[22rem] ${lineClass}`}>No sign-up needed. Your progress is saved in this browser automatically.</p>
          </nav>

          {/*
            Two columns wide, where Credits used to be. While it has a row to itself (768 to 1279 px) its
            text sits in two columns lined up with Learn and You (same gap), so lines stay readable; from
            1280 px, beside them, the about line runs across both of its columns.
          */}
          <section aria-labelledby={tangentId} className="min-[480px]:col-span-2">
            <h2 id={tangentId} className={headingClass}>
              {SITE_NAME}
            </h2>
            {/* its first line on the links' first line (the same space above it as above theirs) */}
            <div className={`grid grid-cols-1 gap-y-4 pt-[calc((2.75rem_-_1lh)_/_2)] ${lineClass} md:grid-cols-2 xl:grid-cols-1 ${wideGap}`}>
              <p className={`max-w-[40rem] md:max-w-none ${lineClass}`}>{ABOUT_LINE}</p>
              <div className="space-y-4">
                <p className={lineClass}>{REGION_LINE}</p>
                {comingSoon.length > 0 ? <p className={lineClass}>Coming soon: {comingSoon.join(', ')}</p> : null}
              </div>
            </div>
          </section>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-line pt-6 sm:mt-20 md:flex-row md:items-center md:justify-between">
          <Link to="/" aria-label={`${SITE_NAME} home`} className="inline-flex min-h-11 items-center self-start rounded-lg md:self-auto">
            <Logo size={28} tone="dark" />
          </Link>
          <div className="flex flex-col gap-1.5 text-[0.875rem] leading-snug md:items-end md:text-right">
            <p>
              © {YEAR} {SITE_NAME} · Free for every student.
            </p>
            <p>{DISCLAIMER}</p>
          </div>
        </div>
      </Container>
    </footer>
  )
}
