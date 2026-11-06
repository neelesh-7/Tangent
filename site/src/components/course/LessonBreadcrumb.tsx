import { Link } from 'react-router-dom'
import type { Course, Unit } from '../../content/types'
import { ChevronRightIcon } from '../ui/Icon'
import { paths } from './courseHelpers'

/** "Units › Unit 2: Derivative Applications" above a lesson. */
export function LessonBreadcrumb({ course, unit }: { course: Course; unit: Unit }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        <li>
          <Link to={paths.units()} className="inline-flex min-h-8 items-center rounded-md font-semibold text-brand-ink hover:underline pointer-coarse:min-h-11">
            Units
          </Link>
        </li>
        <li aria-hidden="true" className="text-faint">
          <ChevronRightIcon size={14} />
        </li>
        <li>
          <Link
            to={paths.unit(course, unit)}
            className="inline-flex min-h-8 items-center rounded-md font-medium text-muted hover:text-ink hover:underline pointer-coarse:min-h-11"
          >
            Unit {unit.number}: {unit.title}
          </Link>
        </li>
      </ol>
    </nav>
  )
}
