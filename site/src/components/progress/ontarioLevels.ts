/** Copy for Ontario achievement levels and achievement-chart categories (Growing Success). */
import type { AchievementCategory } from '../../engine/types'
import type { OntarioLevel } from '../../lib/progress/selectors'

export const LEVEL_BAND: Record<OntarioLevel, string> = {
  R: 'below 50%',
  '1': '50–59%',
  '2': '60–69%',
  '3': '70–79%, the provincial standard',
  '4': '80–100%',
}

export const CATEGORY_LABEL: Record<AchievementCategory, { long: string; short: string }> = {
  KU: { long: 'Knowledge & Understanding', short: 'K/U' },
  APP: { long: 'Application', short: 'App' },
  TH: { long: 'Thinking', short: 'Thinking' },
  COM: { long: 'Communication', short: 'Comm' },
}

export function levelText(level: OntarioLevel): string {
  return `Level ${level}`
}
