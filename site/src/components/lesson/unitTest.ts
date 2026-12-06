/**
 * What the lesson page needs to know about its unit's test: whether it can be
 * taken and a short "N questions · M min" line. Lesson quizzes were removed
 * (owner decision); the unit test is the timed step after lesson practice.
 */
import { unitTestFacts } from '../../content/assessmentFacts'
import type { Lesson, Unit } from '../../content/types'
import type { Blueprint } from '../../engine/assessments'

export interface UnitTestInfo {
  available: boolean
  /** why it can't be taken yet (only when `available` is false) */
  reason?: string
  /** "13 questions · 30 min" from the blueprint, or "Timed · about 30 min" before it can be computed (end card) */
  meta: string
  /** "13 questions · 30 min", or "About 30 min" before the blueprint can be computed (lesson page card) */
  length: string
  /** ready lessons the test covers, in unit order */
  readyLessons: Lesson[]
  /** true when only some of the unit's lessons are ready */
  partial: boolean
  blueprint: Blueprint | null
}

const NBSP = '\u00a0'

/** A unit test's questions come from its lessons' practice; a lesson published from the admin dashboard has a video and no practice. */
const NEEDS_PRACTICE = 'The unit test opens once a lesson in this unit has practice questions.'
/** The same words as the home page's test rows for a unit with nothing recorded yet. */
const NEEDS_RECORDING = 'Unlocks when lessons are recorded.'

/**
 * Why a unit's test has no questions yet, for the places that show it locked (the unit page's test
 * row, the lesson page): the unit has recorded lessons but none with practice questions, or nothing
 * is recorded yet.
 */
export function unitTestLockReason(unit: Unit): string {
  return unit.lessons.some((l) => l.status === 'ready') ? NEEDS_PRACTICE : NEEDS_RECORDING
}

function readyLessonsOf(unit: Unit): Lesson[] {
  return unit.lessons.filter((l) => l.status === 'ready' && l.skills.length > 0)
}

export function unitTestInfo(unit: Unit): UnitTestInfo {
  const readyLessons = readyLessonsOf(unit)
  const partial = readyLessons.length < unit.lessons.length
  const target = unit.test?.targetMinutes ?? 30
  if (!unit.test) {
    return { available: false, reason: 'This unit doesn’t have a test yet.', meta: 'Timed', length: '', readyLessons, partial, blueprint: null }
  }
  if (readyLessons.length === 0) {
    return {
      available: false,
      reason: unitTestLockReason(unit),
      meta: `Timed · about ${target}${NBSP}min`,
      length: `About ${target}${NBSP}min`,
      readyLessons,
      partial,
      blueprint: null,
    }
  }
  const bp = safeBlueprint(unit)
  const length =
    bp && bp.questions > 0 ? `${bp.questions}${NBSP}questions · ${bp.minutes}${NBSP}min` : `About ${target}${NBSP}min`
  const meta = bp && bp.questions > 0 ? length : `Timed · about ${target}${NBSP}min`
  return { available: true, meta, length, readyLessons, partial: bp ? bp.partial : partial, blueprint: bp }
}

/**
 * The unit test's blueprint, worked out ahead of time for the published course
 * (content/assessmentFacts.ts, so opening a lesson plans no test), or null while the assessments
 * engine can't build one yet.
 */
function safeBlueprint(unit: Unit): Blueprint | null {
  try {
    return unitTestFacts(unit)
  } catch {
    return null
  }
}
