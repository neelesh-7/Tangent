/** The facts on a unit row (the units list on the home and Units pages, components/course/UnitsOverview.tsx). */
import type { Unit } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { formatMinutes, lessonCounts, lessonState, safeLessonStatus } from '../course/courseHelpers'

/** Where a learner is with a unit: nothing yet, some lessons touched, every lesson complete. */
export function unitStatus(progress: ProgressState, unit: Unit): 'Open' | 'In progress' | 'Complete' {
  const ready = unit.lessons.filter((l) => l.status === 'ready')
  const states = ready.map((l) => lessonState(l, safeLessonStatus(progress, l)))
  if (states.length > 0 && states.every((s) => s === 'complete')) return 'Complete'
  if (states.some((s) => s === 'complete' || s === 'in-progress')) return 'In progress'
  return 'Open'
}

/** "5 lessons · 44 min · Open": the unit row's facts (minutes of video in its recorded lessons). */
export function unitFacts(progress: ProgressState, unit: Unit): string {
  const c = lessonCounts(unit)
  const seconds = unit.lessons.reduce((sum, l) => sum + (l.status === 'ready' && l.video ? l.video.durationSec : 0), 0)
  const parts = [`${c.total} ${c.total === 1 ? 'lesson' : 'lessons'}`]
  if (seconds > 0) parts.push(formatMinutes(seconds))
  if (c.ready > 0) parts.push(unitStatus(progress, unit))
  return parts.join(' · ')
}
