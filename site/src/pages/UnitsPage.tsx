// /units: the units of the course (owner: a page of its own, like the old courses page).
import { UnitsOverview } from '../components/course/UnitsOverview'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { STAGE_PRESETS, useStagePage } from '../components/stage'
import { DEFAULT_COURSE_SLUG } from '../config'
import { courses, getCourse } from '../content'
import { useScrollRefresh } from '../lib/motion'

/**
 * The home page's units section on a page of its own, right under the fixed header, with the 3D
 * ring behind it (docs/REDESIGN.md section 6): the same component (UnitsOverview, with the page's
 * h1), so it looks and behaves exactly as it does on the home page. The ring starts in the units
 * setting (the section's own) and turns to each unit's covers as its row scrolls in.
 */
export default function UnitsPage() {
  useDocumentTitle('Units')
  useStagePage(STAGE_PRESETS.units)
  // the rows stagger in on scroll: measure again once the lazy page and its fonts are in
  useScrollRefresh()
  const course = getCourse(DEFAULT_COURSE_SLUG) ?? courses[0]
  return course ? <UnitsOverview course={course} headingLevel={1} /> : null
}
