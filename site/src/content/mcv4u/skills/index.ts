import type { Skill } from '../../../engine/types'
import { firstPrinciplesSkills } from './first-principles'
import { powerRuleSkills } from './power-rule'
import { quotientRuleSkills } from './quotient-rule'
import { productRuleSkills } from './product-rule'
import { chainRuleSkills } from './chain-rule'
import { higherOrderSkills } from './higher-order-derivatives'
import { implicitSkills } from './implicit-differentiation'
import { relatedRatesSpheresSkills } from './related-rates-circles-spheres-squares'
import { relatedRatesCartesianSkills } from './related-rates-cartesian'
import { relatedRatesConesSkills } from './related-rates-similar-triangles'
import { bToTheXSkills } from './derivative-of-b-to-the-x'
import { logBSkills } from './derivative-of-log-b'
import { lnSkills } from './natural-logarithm'
import { theNumberESkills } from './the-number-e'

/**
 * All MCV4U skills (problem generators), one file per recorded lesson.
 * u1-l1-demo.ts holds the original demo skills, kept as engine test fixtures
 * only: they are registered by src/test-setup.ts for tests and are not in the
 * app (no lesson teaches them, so review, search and the mistakes log must
 * never serve them, even to a browser that still has old answers on them).
 */
export const mcv4uSkills: Skill[] = [...firstPrinciplesSkills, ...powerRuleSkills, ...productRuleSkills, ...quotientRuleSkills, ...chainRuleSkills, ...higherOrderSkills, ...implicitSkills, ...relatedRatesSpheresSkills, ...relatedRatesCartesianSkills, ...relatedRatesConesSkills, ...theNumberESkills, ...bToTheXSkills, ...logBSkills, ...lnSkills]
