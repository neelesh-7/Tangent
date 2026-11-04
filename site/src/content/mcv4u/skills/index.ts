import type { Skill } from '../../../engine/types'
import { firstPrinciplesSkills } from './first-principles'
import { powerRuleSkills } from './power-rule'
import { quotientRuleSkills } from './quotient-rule'
import { u1l1Skills } from './u1-l1-demo'

/**
 * All MCV4U skills (problem generators), one file per lesson.
 * u1-l1-demo.ts holds the original demo skills, kept as engine test fixtures
 * (used by demoLesson.ts, not by any lesson in the course).
 */
export const mcv4uSkills: Skill[] = [...firstPrinciplesSkills, ...powerRuleSkills, ...quotientRuleSkills, ...u1l1Skills]
