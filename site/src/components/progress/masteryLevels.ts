/** Display names, swatches and descriptions for mastery levels. */
import type { MasteryLevel } from '../../lib/progress/types'

export const LEVEL_LABEL: Record<MasteryLevel, string> = {
  'not-started': 'Not started',
  attempted: 'Attempted',
  familiar: 'Familiar',
  proficient: 'Proficient',
  mastered: 'Mastered',
}

/**
 * Square/legend swatch per level: outline for not started, a light tint with
 * an outline for attempted (no mastery points yet), then solid fills, darkest
 * (or brightest in dark mode) = mastered. The not-started outline is the form
 * border colour (field), 3:1 or more on the page and both panels in every theme
 * (WCAG 1.4.11): an empty square must still show that the skill is there.
 */
export const LEVEL_SWATCH: Record<MasteryLevel, string> = {
  'not-started': 'border-[1.5px] border-field bg-transparent',
  attempted: 'border-[1.5px] border-mastery-attempted bg-mastery-attempted/35',
  familiar: 'bg-mastery-familiar',
  proficient: 'bg-mastery-proficient',
  mastered: 'bg-mastery-mastered',
}

/** Bar segment fill per level (not started is the empty track; attempted also gets ATTEMPTED_STRIPES). */
export const LEVEL_FILL: Record<MasteryLevel, string> = {
  'not-started': 'bg-transparent',
  attempted: 'bg-mastery-attempted/30',
  familiar: 'bg-mastery-familiar',
  proficient: 'bg-mastery-proficient',
  mastered: 'bg-mastery-mastered',
}

/** Hatching laid over the attempted tint in mastery bars, so "started, no points yet" never reads as a solid fill. */
export const ATTEMPTED_STRIPES =
  'repeating-linear-gradient(-45deg, var(--color-mastery-attempted) 0 2px, transparent 2px 5px)'

export const LEVELS_HIGH_TO_LOW: readonly MasteryLevel[] = ['mastered', 'proficient', 'familiar', 'attempted', 'not-started']

export function countLevels(levels: readonly MasteryLevel[]): Record<MasteryLevel, number> {
  const counts: Record<MasteryLevel, number> = { 'not-started': 0, attempted: 0, familiar: 0, proficient: 0, mastered: 0 }
  for (const l of levels) counts[l] += 1
  return counts
}

/** "3 of 5 skills mastered (1 proficient, 1 not started)". */
export function describeCounts(counts: Record<MasteryLevel, number>): string {
  const total = LEVELS_HIGH_TO_LOW.reduce((n, l) => n + counts[l], 0)
  if (total === 0) return 'No skills yet'
  const head = `${counts.mastered} of ${total} ${total === 1 ? 'skill' : 'skills'} mastered`
  const rest = LEVELS_HIGH_TO_LOW.filter((l) => l !== 'mastered' && counts[l] > 0).map((l) => `${counts[l]} ${LEVEL_LABEL[l].toLowerCase()}`)
  return rest.length ? `${head} (${rest.join(', ')})` : head
}

/** "5 of 19 skills Proficient or higher" — the one mastery number used everywhere. */
export function proficientLine(summary: { proficientOrHigher: number; totalSkills: number }): string {
  const { proficientOrHigher: x, totalSkills: y } = summary
  return `${x} of ${y} ${y === 1 ? 'skill' : 'skills'} Proficient or higher`
}
