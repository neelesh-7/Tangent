import type { Skill } from '../../../engine/types'
import { u1l1Skills } from './u1-l1-demo'

/**
 * All MCV4U skills (problem generators). One file per lesson, e.g.
 * `u1-l1-polynomials.ts`, each exporting an array of Skill objects that is
 * spread in here.
 */
export const mcv4uSkills: Skill[] = [...u1l1Skills]
