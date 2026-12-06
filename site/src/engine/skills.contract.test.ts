/**
 * Contract test for EVERY registered skill (iterates the registry, so new
 * skills are covered automatically). A skill passes when, for difficulties
 * 1–3 × 150 seeds × (no target + each misconception as the target):
 *  - generation is deterministic and fills skillId/seed/difficulty/target;
 *  - the problem is well-formed (parts, steps, finite numbers, valid choices);
 *  - the correct answer, fed back as a student response, is judged correct;
 *  - each misconception's wrong answer is judged wrong AND matched to it;
 *  - every piece of LaTeX renders with KaTeX (throwOnError).
 */
import katex from 'katex'
import { demoLesson } from '../content/mcv4u/skills/demoLesson'
import { describe, expect, it } from 'vitest'
import { allLessons, getLesson, skills } from '../content/index'
import { checkPart, generateWith } from './api'
import { specToLatex } from './check'
import type { AnswerSpec, Difficulty, Problem, ProblemPart, Skill, StudentResponse } from './types'

const SEEDS = 150
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const rendered = new Set<string>()

function assertRenders(latex: string, where: string): void {
  if (rendered.has(latex)) return
  try {
    katex.renderToString(latex, { throwOnError: true, strict: 'ignore' })
  } catch (e) {
    throw new Error(`${where}: KaTeX cannot render ${JSON.stringify(latex)}: ${e instanceof Error ? e.message : String(e)}`)
  }
  rendered.add(latex)
}

/** Every $...$ / $$...$$ segment of a markdown string. */
function mathSegments(markdown: string): string[] {
  const out: string[] = []
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g
  let m: RegExpExecArray | null
  while ((m = re.exec(markdown)) !== null) out.push(m[1] ?? m[2] ?? '')
  const stray = markdown.replace(re, '')
  if (stray.includes('$')) throw new Error(`unbalanced $ in ${JSON.stringify(markdown)}`)
  return out
}

function assertMarkdown(markdown: string, where: string): void {
  expect(typeof markdown, where).toBe('string')
  for (const seg of mathSegments(markdown)) assertRenders(seg, where)
}

function nonFiniteNumbers(value: unknown, path = 'problem'): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${path} = ${value}`]
  if (Array.isArray(value)) return value.flatMap((v, i) => nonFiniteNumbers(v, `${path}[${i}]`))
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => nonFiniteNumbers(v, `${path}.${k}`))
  return []
}

/** What a student would enter to give exactly this answer. */
function responseFor(spec: AnswerSpec): StudentResponse {
  switch (spec.kind) {
    case 'numeric':
      return { kind: 'numeric', latex: specToLatex(spec) }
    case 'expression':
      return { kind: 'expression', latex: specToLatex(spec) }
    case 'set':
      return { kind: 'set', latex: specToLatex(spec) }
    case 'tuple':
      return { kind: 'tuple', latex: [...spec.latex] }
    case 'choice': {
      const correct = spec.choices.find((c) => c.correct)
      return { kind: 'choice', choiceId: correct?.id ?? '' }
    }
  }
}

function describeCase(skill: Skill, seed: number, difficulty: Difficulty, target?: string): string {
  return `${skill.id} seed=${seed} d=${difficulty}${target ? ` target=${target}` : ''}`
}

function assertPart(part: ProblemPart, skill: Skill, where: string): void {
  expect(part.id, `${where}: part id`).toMatch(/\S/)
  assertMarkdown(part.prompt, `${where} prompt`)
  if (part.tip !== undefined) assertMarkdown(part.tip, `${where} tip`)
  expect(part.steps.length, `${where}: steps`).toBeGreaterThan(0)
  for (const [i, step] of part.steps.entries()) {
    expect(step.text.trim(), `${where}: step ${i} text`).not.toBe('')
    assertMarkdown(step.text, `${where} step ${i}`)
    if (step.math !== undefined) assertRenders(step.math, `${where} step ${i} math`)
  }

  const ids = part.misconceptions.map((m) => m.id)
  expect(new Set(ids).size, `${where}: duplicate misconception ids`).toBe(ids.length)
  for (const m of part.misconceptions) {
    expect(skill.misconceptionIds, `${where}: misconception ${m.id} not declared on the skill`).toContain(m.id)
    assertMarkdown(m.label, `${where} misconception ${m.id} label`)
    assertMarkdown(m.explanation, `${where} misconception ${m.id} explanation`)
  }

  const answer = part.answer
  assertRenders(specToLatex(answer), `${where} answer`)

  if (answer.kind === 'choice') {
    expect(answer.choices.length, `${where}: choices`).toBeGreaterThanOrEqual(2)
    expect(answer.choices.filter((c) => c.correct).length, `${where}: exactly one correct choice`).toBe(1)
    expect(new Set(answer.choices.map((c) => c.id)).size, `${where}: choice ids unique`).toBe(answer.choices.length)
    expect(new Set(answer.choices.map((c) => c.label.trim())).size, `${where}: choice labels unique`).toBe(answer.choices.length)
    for (const c of answer.choices) {
      assertMarkdown(c.label, `${where} choice ${c.id}`)
      const r = checkPart(part, { kind: 'choice', choiceId: c.id })
      expect(r.correct, `${where}: choice ${c.id}`).toBe(c.correct)
      if (c.misconceptionId) {
        expect(ids, `${where}: choice ${c.id} misconception must be listed on the part`).toContain(c.misconceptionId)
        expect(r.misconception?.id, `${where}: choice ${c.id} misconception`).toBe(c.misconceptionId)
      }
    }
    for (const m of part.misconceptions) expect(m.wrongAnswer, `${where}: choice-part misconception ${m.id} must not have wrongAnswer`).toBeUndefined()
  }

  const correct = checkPart(part, responseFor(answer))
  expect(correct, `${where}: the correct answer (${specToLatex(answer)}) must be accepted`).toEqual({ partId: part.id, correct: true })
  if (answer.kind === 'tuple') {
    const oneBox = checkPart(part, { kind: 'tuple', latex: [specToLatex(answer)] })
    expect(oneBox.correct, `${where}: tuple typed in one box`).toBe(true)
  }

  for (const m of part.misconceptions) {
    if (!m.wrongAnswer) continue
    expect(m.wrongAnswer.kind, `${where}: ${m.id} wrongAnswer kind`).toBe(answer.kind)
    assertRenders(specToLatex(m.wrongAnswer), `${where} ${m.id} wrongAnswer`)
    const r = checkPart(part, responseFor(m.wrongAnswer))
    expect(r.correct, `${where}: misconception ${m.id}'s wrong answer ${specToLatex(m.wrongAnswer)} equals the correct answer — the generator must avoid this instance`).toBe(false)
    expect(r.misconception?.id, `${where}: wrong answer ${specToLatex(m.wrongAnswer)} should match ${m.id}`).toBe(m.id)
  }

  // Blank and garbage input is handled, never thrown.
  expect(checkPart(part, null)).toMatchObject({ correct: false, generic: 'blank' })
  if (answer.kind !== 'choice') {
    const garbage: StudentResponse = answer.kind === 'tuple' ? { kind: 'tuple', latex: answer.values.map(() => '\\frac{') } : { kind: answer.kind, latex: '\\frac{' }
    expect(checkPart(part, garbage)).toMatchObject({ correct: false, generic: 'unparseable' })
  }
}

function assertProblem(problem: Problem, skill: Skill, seed: number, difficulty: Difficulty, target: string | undefined): void {
  const where = describeCase(skill, seed, difficulty, target)
  expect(problem.skillId, where).toBe(skill.id)
  expect(problem.seed, where).toBe(seed)
  expect(problem.difficulty, where).toBe(difficulty)
  expect(problem.targetMisconception, where).toBe(target)
  expect(nonFiniteNumbers(problem), `${where}: non-finite numbers`).toEqual([])
  expect(problem.parts.length, `${where}: parts`).toBeGreaterThan(0)
  expect(new Set(problem.parts.map((p) => p.id)).size, `${where}: part ids unique`).toBe(problem.parts.length)
  expect(problem.estSeconds, `${where}: estSeconds`).toBeGreaterThan(0)
  expect(problem.estSeconds, `${where}: estSeconds`).toBeLessThanOrEqual(15 * 60)
  expect(problem.stem.trim(), `${where}: stem`).not.toBe('')
  assertMarkdown(problem.stem, `${where} stem`)
  if (problem.tip !== undefined) assertMarkdown(problem.tip, `${where} tip`)
  if (problem.hint !== undefined) assertMarkdown(problem.hint, `${where} hint`)
  if (problem.video) {
    expect(problem.video.lessonId === demoLesson.id || getLesson(problem.video.lessonId) !== undefined, `${where}: video lesson exists`).toBe(true)
    expect(problem.video.t, `${where}: video time`).toBeGreaterThanOrEqual(0)
  }
  for (const part of problem.parts) assertPart(part, skill, `${where} part ${part.id}`)

  if (target) {
    const visible = problem.parts.some(
      (p) =>
        p.misconceptions.some((m) => m.id === target) &&
        (p.answer.kind !== 'choice' || p.answer.choices.some((c) => c.misconceptionId === target)),
    )
    expect(visible, `${where}: the targeted misconception must be present in the problem`).toBe(true)
  }
}

// ---------------------------------------------------------------------------
// tests
// ---------------------------------------------------------------------------

const registered = Object.entries(skills)

describe('skill registry', () => {
  it('has skills', () => {
    expect(registered.length).toBeGreaterThan(0)
  })

  it('keys every skill by its own id, with valid metadata', () => {
    for (const [key, skill] of registered) {
      expect(skill.id).toBe(key)
      expect(skill.title.trim()).not.toBe('')
      expect(skill.description.trim()).not.toBe('')
      expect(skill.lessonId === demoLesson.id || getLesson(skill.lessonId) !== undefined, `${skill.id}: lessonId ${skill.lessonId}`).toBe(true)
      expect(new Set(skill.misconceptionIds).size, `${skill.id}: misconceptionIds unique`).toBe(skill.misconceptionIds.length)
    }
  })

  it('resolves every skill referenced by a lesson', () => {
    for (const { lesson } of allLessons()) {
      const refs = [...lesson.skills, ...(lesson.practice?.items ?? []).map((i) => i.skillId)]
      for (const id of refs) expect(skills[id], `${lesson.id} references ${id}`).toBeDefined()
    }
  })
})

for (const [, skill] of registered) {
  describe(skill.id, () => {
    for (const difficulty of DIFFICULTIES) {
      it(
        `difficulty ${difficulty}: ${SEEDS} seeds × ${skill.misconceptionIds.length + 1} targets`,
        () => {
          for (const target of [undefined, ...skill.misconceptionIds]) {
            for (let seed = 1; seed <= SEEDS; seed++) {
              const opts = target ? { difficulty, targetMisconception: target } : { difficulty }
              const problem = generateWith(skill.id, seed, opts)
              expect(generateWith(skill.id, seed, opts), `${describeCase(skill, seed, difficulty, target)}: deterministic`).toEqual(problem)
              assertProblem(problem, skill, seed, difficulty, target)
            }
          }
        },
        180_000,
      )
    }
  })
}
