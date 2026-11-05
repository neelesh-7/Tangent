import { Link, useLocation } from 'react-router-dom'
import { ABOUT_LINE, CONTACT, DEFAULT_COURSE_SLUG, DISCLAIMER, REGION_LINE, SITE_NAME } from '../../config'
import { courses, getCourse } from '../../content'
import { paths } from '../course/courseHelpers'
import { ReportButton } from '../feedback/ReportButton'
import { Badge } from '../ui/Badge'
import { Logo } from '../ui/Logo'
import { Container } from './Container'

const YEAR = new Date().getFullYear()
const linkClass = 'inline-flex min-h-9 items-center text-sm text-muted transition-colors hover:text-ink'
const headingClass = 'flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-muted font-sans'

export function SiteFooter() {
  const university = courses.filter((c) => c.category === 'university')
  const flagship = getCourse(DEFAULT_COURSE_SLUG)
  const { pathname } = useLocation()
  return (
    <footer data-print-hide className="mt-20 border-t border-line bg-surface">
      <Container size="wide" className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="max-w-sm sm:col-span-2 lg:col-span-1">
          <Link to="/" aria-label={`${SITE_NAME} home`} className="inline-flex rounded-xl">
            <Logo size={28} />
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-muted">{ABOUT_LINE}</p>
          <p className="mt-3 text-sm font-semibold text-ink">{REGION_LINE}</p>
        </div>

        <nav aria-label="Learn">
          <h2 className={headingClass}>Learn</h2>
          <ul className="mt-3">
            {flagship ? (
              <li>
                <Link className={linkClass} to={paths.course(flagship)}>
                  {flagship.title} ({flagship.code})
                </Link>
              </li>
            ) : null}
            <li>
              <Link className={linkClass} to="/courses">
                All courses
              </Link>
            </li>
            <li>
              <Link className={linkClass} to="/review">
                Review my mistakes
              </Link>
            </li>
            <li>
              <Link className={linkClass} to="/progress">
                My progress
              </Link>
            </li>
            <li>
              <Link className={linkClass} to={paths.search()}>
                Search
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Account and contact">
          <h2 className={headingClass}>You</h2>
          <ul className="mt-3">
            <li>
              <Link className={linkClass} to="/account">
                Save progress across devices
              </Link>
            </li>
            <li>
              <Link className={linkClass} to={paths.settings()}>
                Settings
              </Link>
            </li>
            <li>
              <ReportButton context={{ kind: 'site', path: pathname }} variant="link" className={linkClass} />
            </li>
            {CONTACT.email ? (
              <li>
                <a className={linkClass} href={`mailto:${CONTACT.email}`}>
                  {CONTACT.label}
                </a>
              </li>
            ) : null}
          </ul>
          <p className="mt-3 max-w-60 text-xs leading-relaxed text-muted">
            No sign-up needed. Your progress is saved in this browser automatically.
          </p>
        </nav>

        <div>
          <h2 className={headingClass}>
            University
            <Badge tone="accent" size="sm">
              Soon
            </Badge>
          </h2>
          <p className="mt-3 text-sm font-semibold text-ink">University courses coming soon</p>
          <ul className="mt-2 space-y-1.5">
            {university.map((c) => (
              <li key={c.id} className="text-sm text-muted">
                {c.title}
              </li>
            ))}
          </ul>
        </div>
      </Container>
      <div className="border-t border-line">
        <Container
          size="wide"
          className="flex flex-col gap-1.5 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between"
        >
          <p>
            © {YEAR} {SITE_NAME} · Free for every student.
          </p>
          <p>{DISCLAIMER}</p>
        </Container>
      </div>
    </footer>
  )
}
