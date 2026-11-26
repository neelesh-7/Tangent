import { Link } from 'react-router-dom'
import type { Course, Unit } from '../../content/types'
import { ChevronRightIcon } from '../ui/Icon'
import { paths } from './courseHelpers'

/**
 * Links in the breadcrumb are the colour of the text around them (white in the grey theme), so they
 * carry an underline, thicker on hover. Same size and targets as the Unit page's breadcrumb: body
 * text, each link at least 44 by 44 px.
 */
const crumb =
  'inline-flex min-h-11 min-w-11 items-center rounded-sm underline decoration-1 underline-offset-[0.22em] hover:decoration-2'

/** "Units › Unit 2: Derivative Applications" above a lesson. */
export function LessonBreadcrumb({ course, unit }: { course: Course; unit: Unit }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-2 text-body text-ink">
        <li>
          <Link to={paths.units()} className={crumb}>
            Units
          </Link>
        </li>
        <li aria-hidden="true" className="flex items-center">
          <ChevronRightIcon size={16} />
        </li>
        <li>
          <Link to={paths.unit(course, unit)} className={crumb}>
            Unit {unit.number}: {unit.title}
          </Link>
        </li>
      </ol>
    </nav>
  )
}
