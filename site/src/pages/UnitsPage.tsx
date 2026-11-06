// /units: the units of the course (owner: a page of its own, like the old courses page).
import { UnitsOverview } from '../components/course/UnitsOverview'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { DEFAULT_COURSE_SLUG } from '../config'
import { courses, getCourse } from '../content'

export default function UnitsPage() {
  useDocumentTitle('Units')
  const course = getCourse(DEFAULT_COURSE_SLUG) ?? courses[0]
  return course ? <UnitsOverview course={course} headingLevel={1} /> : null
}
