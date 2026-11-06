/**
 * What the lesson page needs to know about its unit's test: whether it can be
 * taken, a short "N questions · M min" line, and the learner's best timed
 * result. Lesson quizzes were removed (owner decision); the unit test is the
 * timed step after lesson practice.
 */
import type { Lesson, Unit } from '../../content/types'
import { unitTestBlueprint, type Blueprint } from '../../engine/assessments'
import { ontarioLevel, sessionScorePct, type OntarioLevel } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'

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
      reason: 'The unit test opens once a lesson in this unit has practice questions.',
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

/** The engine's blueprint, or null while the assessments engine can't build one yet. */
function safeBlueprint(unit: Unit): Blueprint | null {
  try {
    return unitTestBlueprint(unit)
  } catch {
    return null
  }
}

/** "Covers the 2 lessons that are ready: The Power Rule, The Quotient Rule." */
export function partialCoverage(info: UnitTestInfo): string | null {
  if (!info.partial || info.readyLessons.length === 0) return null
  const n = info.readyLessons.length
  const titles = info.readyLessons.map((l) => l.title).join(', ')
  return n === 1 ? `Covers the 1 lesson that’s ready: ${titles}.` : `Covers the ${n} lessons that are ready: ${titles}.`
}

export interface BestUnitTest {
  pct: number
  level: OntarioLevel
  attempts: number
}

/** Best finished timed attempt at this unit's test, or null. */
export function bestUnitTest(state: ProgressState, unitId: string): BestUnitTest | null {
  const done = state.sessions.filter(
    (s) => s.mode === 'unit-test' && s.finishedAt !== null && s.variant !== 'untimed' && s.scope?.kind === 'unit' && s.scope.id === unitId,
  )
  let best: number | null = null
  for (const s of done) {
    const pct = sessionScorePct(s)
    if (pct !== null && (best === null || pct > best)) best = pct
  }
  return best === null ? null : { pct: best, level: ontarioLevel(best), attempts: done.length }
}
