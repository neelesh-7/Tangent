/**
 * CONTRACT (WP3): the single "Up next" step shown on home, course, unit and
 * lesson pages and at the end of sessions. Order: video → practice → next
 * lesson → unit test (when every ready lesson of the unit is practised) →
 * exam. Returns null for brand-new visitors (no nagging).
 */
import type { Course } from '../content/types'
import type { ProgressState } from './progress/types'

export type NextStep = {
  kind: 'video' | 'practice' | 'unit-test' | 'challenge' | 'lesson' | 'exam'
  label: string
  meta: string
  href: string
  lessonId?: string
  unitId?: string
}

export function nextStep(_s: ProgressState, _course: Course, _from?: { lessonId?: string; unitId?: string }): NextStep | null {
  throw new Error('nextStep not implemented yet')
}
