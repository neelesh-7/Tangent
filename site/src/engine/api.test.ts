/** End-to-end use of the public engine API, the way the practice and test pages use it. */
import { describe, expect, it } from 'vitest'
import { demoLesson } from '../content/mcv4u/skills/demoLesson'
import * as engine from './api'
import { specToLatex } from './check'
import type { StudentResponse } from './types'

const lesson = () => demoLesson

describe('engine api', () => {
  it('exports the whole contract', () => {
    for (const name of [
      'createRng',
      'randomSeed',
      'generateProblem',
      'generateWith',
      'checkPart',
      'checkProblem',
      'responseToLatex',
      'answerToLatex',
      'buildPracticeSet',
      'buildReviewSet',
      'estimateMinutes',
      'unitTestBlueprint',
      'examBlueprint',
      'buildUnitTest',
      'buildExam',
      'isAskableSkill',
      'reviewDueSkills',
    ] as const) {
      expect(typeof engine[name], name).toBe('function')
    }
    // lesson quizzes, skill practice and the mastery challenge were removed (owner decisions)
    for (const gone of ['buildQuiz', 'buildSkillPractice', 'buildMasteryChallenge', 'challengeAvailability']) expect(gone in engine, gone).toBe(false)
  })

  it('warms up the parser without throwing', () => {
    expect(() => engine.preloadEngine()).not.toThrow()
    expect(() => engine.preloadEngine()).not.toThrow()
  })

  it('runs a practice set: generate → answer → check', () => {
    const refs = engine.buildPracticeSet(lesson())
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) {
      const problem = engine.generateProblem(ref)
      expect(problem).toEqual(engine.generateProblem(ref))
      const right: Record<string, StudentResponse> = {}
      const blank: Record<string, StudentResponse | null> = {}
      for (const part of problem.parts) {
        const a = part.answer
        right[part.id] =
          a.kind === 'choice'
            ? { kind: 'choice', choiceId: a.choices.find((c) => c.correct)?.id ?? '' }
            : a.kind === 'tuple'
              ? { kind: 'tuple', latex: a.latex }
              : { kind: a.kind, latex: specToLatex(a) }
        blank[part.id] = null
        expect(engine.answerToLatex(part)).not.toBe('')
        expect(engine.responseToLatex(part, right[part.id] ?? null)).not.toBe('')
      }
      expect(engine.checkProblem(problem, right).correct).toBe(true)
      const none = engine.checkProblem(problem, blank)
      expect(none.correct).toBe(false)
      expect(none.parts.every((p) => p.generic === 'blank')).toBe(true)
    }
  })

  it('throws a clear error for an unknown skill, and tryGenerateProblem does not', () => {
    expect(() => engine.generateWith('nope', 1, {})).toThrow(engine.UnknownSkillError)
    expect(() => engine.generateWith('nope', 1, {})).toThrow(/Unknown skill "nope"/)
    expect(engine.tryGenerateProblem({ skillId: 'nope', seed: 1, difficulty: 1 })).toBeNull()
  })

  it('fills problem metadata consistently', () => {
    const p = engine.generateWith('mcv4u.u1.l1.power-rule', 42, { difficulty: 3, targetMisconception: 'constant-not-zero' })
    expect([p.skillId, p.seed, p.difficulty, p.targetMisconception]).toEqual(['mcv4u.u1.l1.power-rule', 42, 3, 'constant-not-zero'])
    const stale = engine.generateWith('mcv4u.u1.l1.power-rule', 42, { difficulty: 2, targetMisconception: 'no-such-thing' })
    expect(stale.targetMisconception).toBeUndefined()
    expect(stale).not.toHaveProperty('targetMisconception')
    expect(engine.generateWith('mcv4u.u1.l1.power-rule', 42, {}).difficulty).toBe(2)
  })

  it('has default feedback copy for generic mistakes', () => {
    expect(engine.genericHint('sign')).toMatch(/sign/i)
  })
})
