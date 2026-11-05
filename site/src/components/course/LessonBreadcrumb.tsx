import { Link } from 'react-router-dom'
import type { Course, Unit } from '../../content/types'
import { ChevronRightIcon } from '../ui/Icon'
import { paths } from './courseHelpers'

/** "Calculus & Vectors › Unit 2: Derivative Rules" above a lesson. */
export function LessonBreadcrumb({ course, unit }: { course: Course; unit: Unit }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        <li>
          <Link to={paths.course(course)} className="rounded-md font-semibold text-brand-ink hover:underline">
            {course.title}
          </Link>
        </li>
        <li aria-hidden="true" className="text-faint">
          <ChevronRightIcon size={14} />
        </li>
        <li>
          <Link to={paths.unit(course, unit)} className="rounded-md font-medium text-muted hover:text-ink hover:underline">
            Unit {unit.number}: {unit.title}
          </Link>
        </li>
      </ol>
    </nav>
  )
}
