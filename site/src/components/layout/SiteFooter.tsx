import { useId, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ABOUT_LINE, CONTACT, DEFAULT_COURSE_SLUG, DISCLAIMER, FEATURES, REGION_LINE, SITE_NAME } from '../../config'
import { getCourse } from '../../content'
import { paths } from '../course/courseHelpers'
import { ReportButton } from '../feedback/ReportButton'
import { Logo } from '../ui/Logo'
import { Container } from './Container'

const YEAR = new Date().getFullYear()

/** Typefaces and libraries only: no people are named here. */
const CREDITS: { label: string; value: string }[] = [
  { label: 'Typefaces', value: 'Inter Tight and JetBrains Mono' },
  { label: 'Math', value: 'KaTeX and MathLive' },
  { label: '3D', value: 'three.js' },
  { label: 'Motion', value: 'GSAP' },
]

const linkClass =
  'tg-footer-link inline-flex min-h-11 items-center py-1 text-left text-muted underline-offset-4 transition-colors hover:text-ink hover:underline'
const headingClass = 'pb-[0.55em] text-medium text-ink'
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
 * imdday's white footer, white in both themes, in four columns: Learn, You, Tangent and Credits,
 * then the logo, the copyright line and the disclaimer. chrome.css (.tg-footer) scopes the colour
 * tokens so text, links, focus rings and badges read on white.
 */
export function SiteFooter() {
  const flagship = getCourse(DEFAULT_COURSE_SLUG)
  const { pathname } = useLocation()
  const tangentId = useId()
  const creditsId = useId()
  const comingSoon = (flagship?.comingSoon ?? []).map((c) => c.title)

  return (
    <footer data-print-hide data-stage-ignore className="tg-footer mt-20 text-body">
      <Container size="wide" className="py-[calc(50.77px+2.56vw)]">
        {/* from 768 px the arrows hang into the gap between columns, so the gap grows by their width */}
        <div className="grid grid-cols-1 gap-x-col-gap gap-y-12 min-[480px]:grid-cols-2 md:gap-x-[calc(var(--col-gap)+1.5em)] xl:grid-cols-4">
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

          <section aria-labelledby={tangentId}>
            <h2 id={tangentId} className={headingClass}>
              {SITE_NAME}
            </h2>
            <div className="max-w-[24rem] space-y-4">
              <p className={lineClass}>{ABOUT_LINE}</p>
              <p className={`${lineClass} text-ink`}>{REGION_LINE}</p>
              {comingSoon.length > 0 ? <p className={`${lineClass} text-ink`}>Coming soon: {comingSoon.join(', ')}</p> : null}
            </div>
          </section>

          <section aria-labelledby={creditsId}>
            <h2 id={creditsId} className={headingClass}>
              Credits
            </h2>
            <dl className="space-y-3">
              {CREDITS.map((c) => (
                <div key={c.label}>
                  <dt className="text-ink">{c.label}</dt>
                  <dd className={lineClass}>{c.value}</dd>
                </div>
              ))}
            </dl>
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
