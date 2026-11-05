/**
 * Vitest setup: the engine tests use the original demo lesson (demoLesson.ts)
 * and its skills (u1-l1-demo.ts) as fixtures. Those skills are not in the
 * app's registry, so register them here for tests only.
 */
import { registerTestSkills } from './content/index'
import { u1l1Skills } from './content/mcv4u/skills/u1-l1-demo'

registerTestSkills(u1l1Skills)
