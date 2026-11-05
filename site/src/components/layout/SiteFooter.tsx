import { Link, useLocation } from 'react-router-dom'
import { CONTACT, FEATURES, SITE_NAME } from '../../config'
import { ReportButton } from '../feedback/ReportButton'
import { Container } from './Container'

const linkClass =
  'inline-flex min-h-8 items-center rounded-md text-muted underline-offset-4 transition-colors hover:text-ink hover:underline pointer-coarse:min-h-11'

/** One quiet line: the name and Settings (plus "Report a mistake" when the server can take reports). */
export function SiteFooter() {
  const { pathname } = useLocation()
  return (
    <footer data-print-hide className="mt-20 border-t border-line">
      <Container size="wide" className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0 py-5 text-sm text-muted">
        <span>{SITE_NAME}</span>
        <Dot />
        {/* a plain path (not courseHelpers' paths), so the app shell doesn't pull in the course content */}
        <Link to="/settings" className={linkClass}>
          Settings
        </Link>
        {FEATURES.reports ? (
          <>
            <Dot />
            <ReportButton context={{ kind: 'site', path: pathname }} variant="link" className={linkClass} />
          </>
        ) : null}
        {CONTACT.email ? (
          <>
            <Dot />
            <a href={`mailto:${CONTACT.email}`} className={linkClass}>
              {CONTACT.label}
            </a>
          </>
        ) : null}
      </Container>
    </footer>
  )
}

function Dot() {
  return (
    <span aria-hidden="true" className="text-faint">
      ·
    </span>
  )
}
