/** The categorised fixture skills must behave like real skills (they drive the quiz tests and the dev harness). */
import { beforeAll, describe, expect, it } from 'vitest'
import { checkProblem, generateProblem } from '../../../engine/api'
import { specToLatex } from '../../../engine/check'
import type { StudentResponse } from '../../../engine/types'
import { ontarioFixtureSkills, registerOntarioFixtures } from './ontarioQuiz'

beforeAll(() => registerOntarioFixtures())

describe('Ontario quiz fixtures', () => {
  it('generate categorised, marked problems whose own answers check as correct', () => {
    for (const skill of ontarioFixtureSkills) {
      for (let seed = 1; seed <= 25; seed++) {
        const problem = generateProblem({ skillId: skill.id, seed, difficulty: 2 })
        expect(problem.category).toBeDefined()
        expect(problem.marks).toBeGreaterThanOrEqual(1)
        const right: Record<string, StudentResponse> = {}
        for (const part of problem.parts) {
          const a = part.answer
          right[part.id] =
            a.kind === 'choice'
              ? { kind: 'choice', choiceId: a.choices.find((c) => c.correct)?.id ?? '' }
              : a.kind === 'tuple'
                ? { kind: 'tuple', latex: a.latex }
                : { kind: a.kind, latex: specToLatex(a) }
        }
        expect(checkProblem(problem, right).correct, `${skill.id} seed ${seed}`).toBe(true)
      }
    }
  })
})
