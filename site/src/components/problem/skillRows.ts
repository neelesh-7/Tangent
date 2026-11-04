import type { MasteryLevel } from '../../lib/progress/types'

export interface SkillRow {
  skillId: string
  correct: number
  total: number
  levelBefore?: MasteryLevel
  levelAfter?: MasteryLevel
}

export const MASTERY_LABEL: Record<MasteryLevel, string> = {
  'not-started': 'Not started',
  attempted: 'Attempted',
  familiar: 'Familiar',
  proficient: 'Proficient',
  mastered: 'Mastered',
}

export const MASTERY_ORDER: MasteryLevel[] = ['not-started', 'attempted', 'familiar', 'proficient', 'mastered']

/** Groups checked problems by skill, keeping first-seen order. */
export function groupBySkill(items: { skillId: string; correct: boolean }[]): SkillRow[] {
  const rows = new Map<string, SkillRow>()
  for (const it of items) {
    const row = rows.get(it.skillId) ?? { skillId: it.skillId, correct: 0, total: 0 }
    row.total += 1
    if (it.correct) row.correct += 1
    rows.set(it.skillId, row)
  }
  return [...rows.values()]
}
