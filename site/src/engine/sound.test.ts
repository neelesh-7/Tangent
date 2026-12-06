/**
 * The generators ask soundPart (./sound.ts) whether a candidate is sound, instead of feeding its
 * answers to checkPart: that kept the whole checker and its LaTeX parser in the course bundle every
 * page loads. These tests hold soundPart to the checker's verdict:
 *  - it reads every expression the generators write to the same value as the checker's parser;
 *  - it gives checkPart's verdict on every part the generators make (over many seeds and every
 *    target), and on broken copies of those parts (a mistake that equals the answer, two mistakes with
 *    one answer, values too small to tell apart);
 *  - no skill imports the checker.
 */
import { describe, expect, it } from 'vitest'
import { skills } from '../content/index'
import { checkPart, specToLatex } from './check'
import { generateWith } from './generate'
import { compileExpression } from './parse'
import { samplePoints } from './samples'
import { generatedFormula, soundPart } from './sound'
import type { AnswerSpec, Difficulty, ExpressionAnswer, Misconception, ProblemPart } from './types'

/** The checker's own verdict, the way the generators asked it before. */
function soundByChecker(part: ProblemPart): boolean {
  const a = part.answer
  if (a.kind !== 'expression') return true
  if (!checkPart(part, { kind: 'expression', latex: specToLatex(a) }).correct) return false
  return part.misconceptions.every((m) => {
    const w = m.wrongAnswer
    if (!w || w.kind !== 'expression') return true
    const r = checkPart(part, { kind: 'expression', latex: specToLatex(w) })
    return !r.correct && r.misconception?.id === m.id
  })
}

/** The lessons whose generators skip unsound candidates (firstSound). */
const SOUND_SKILLS = Object.values(skills).filter((s) => /^mcv4u\.(b-to-the-x|log-b|ln|number-e)\./.test(s.id))
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

/** Every part of those skills: `seeds` seeds per difficulty with no target, and `targetSeeds` with each target. */
function forEveryPart(seeds: number, targetSeeds: number, visit: (part: ProblemPart, where: string) => void): void {
  for (const skill of SOUND_SKILLS) {
    for (const difficulty of DIFFICULTIES) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (let seed = 1; seed <= (target ? targetSeeds : seeds); seed++) {
          const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
          for (const part of p.parts) visit(part, `${skill.id} seed ${seed} d${difficulty}${target ? ` ${target}` : ''} part ${part.id}`)
        }
      }
    }
  }
}

const expressionSpecs = (part: ProblemPart): ExpressionAnswer[] =>
  [part.answer, ...part.misconceptions.map((m) => m.wrongAnswer)].filter((s): s is ExpressionAnswer => s?.kind === 'expression')

const sameValue = (a: number, b: number): boolean =>
  Number.isFinite(a) ? Number.isFinite(b) && Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b)) : !Number.isFinite(b)

/** Every expression of the part divided by 10⁹: too small for the checker's tolerance to tell apart. */
function tiny(part: ProblemPart): ProblemPart {
  const shrink = <T extends AnswerSpec | undefined>(s: T): T => (s && s.kind === 'expression' ? ({ ...s, latex: `\\frac{${s.latex}}{10^{9}}` } as T) : s)
  return { ...part, answer: shrink(part.answer), misconceptions: part.misconceptions.map((m) => ({ ...m, wrongAnswer: shrink(m.wrongAnswer) })) }
}

describe('soundPart', () => {
  it('reads every expression the generators write to the value the checker computes', () => {
    let specs = 0
    forEveryPart(4, 2, (part, where) => {
      for (const spec of expressionSpecs(part)) {
        specs++
        const f = generatedFormula(spec.latex, spec.vars)
        expect(f, `${where}: ${spec.latex} is read`).not.toBeNull()
        const compiled = compileExpression(spec.latex, spec.vars)
        if (!compiled.ok) throw new Error(`${where}: the checker cannot read ${spec.latex}`)
        for (const pt of samplePoints(spec)) {
          const want = compiled.value.evaluate(pt)
          const got = (f as (p: typeof pt) => number)(pt)
          expect(sameValue(want, got), `${where}: ${spec.latex} at x = ${pt.x}: ${got}, the checker ${want}`).toBe(true)
        }
      }
    })
    expect(specs).toBeGreaterThan(2000)
  }, 900_000)

  it("gives the checker's verdict on every part, and on broken copies of them", () => {
    const verdicts = { sound: 0, unsound: 0 }
    forEveryPart(4, 2, (part, where) => {
      if (part.answer.kind !== 'expression') return
      const mistakes = part.misconceptions.filter((m) => m.wrongAnswer?.kind === 'expression')
      const first = mistakes[0] as Misconception | undefined
      const variants: [string, ProblemPart][] = [
        ['as generated', part],
        ['mistakes in reverse order', { ...part, misconceptions: [...part.misconceptions].reverse() }],
        ['values too small to tell apart', tiny(part)],
      ]
      if (first?.wrongAnswer) {
        variants.push(['a mistake as the answer', { ...part, answer: first.wrongAnswer }])
        variants.push(['two mistakes with one answer', { ...part, misconceptions: [...part.misconceptions, { ...first, id: `${first.id}-again` }] }])
      }
      for (const [what, v] of variants) {
        const want = soundByChecker(v)
        expect(soundPart(v), `${where}, ${what}`).toBe(want)
        verdicts[want ? 'sound' : 'unsound']++
      }
      // every part a generator hands out is sound
      expect(soundByChecker(part), where).toBe(true)
    })
    expect(verdicts.sound).toBeGreaterThan(500)
    expect(verdicts.unsound).toBeGreaterThan(500)
  }, 900_000)

  it('refuses what generators never write, and a part it cannot read is not sound', () => {
    for (const latex of ['\\sin x', 'y + 1', "x'", '\\sqrt{x}', '\\left|x\\right|', 'x = 2', '2\\frac{1}{2}', '\\pi x', 'x^{x}', '', '\\text{km}']) {
      expect(generatedFormula(latex, ['x']), latex).toBeNull()
    }
    const at = (latex: string, x: number) => generatedFormula(latex, ['x'])?.({ x })
    expect(at('\\log_54x', 2)).toBeCloseTo(Math.log(8) / Math.log(5), 12)
    expect(at('\\log_{5} 4x', 2)).toBeCloseTo(Math.log(8) / Math.log(5), 12)
    expect(at('\\ln 4\\cdot 4^{\\ln 7x}', 1)).toBeCloseTo(Math.log(4) * 4 ** Math.log(7), 12)
    expect(at('\\frac{12x^{3}}{e^{3x^{4}}\\ln 4}', 1)).toBeCloseTo(12 / (Math.exp(3) * Math.log(4)), 12)
    // as the parser reads it: ln takes the factors after it, so this is 3 ln(7 · 7³ˣ)
    expect(at('3\\ln 7\\left(7^{3x}\\right)', 1)).toBeCloseTo(3 * Math.log(7 ** 4), 12)
    const unreadable: ProblemPart = { id: 'a', prompt: '', answer: { kind: 'expression', latex: '\\sin x', vars: ['x'] }, misconceptions: [], steps: [{ text: '.' }] }
    expect(soundPart(unreadable)).toBe(false)
    expect(soundPart({ ...unreadable, answer: { kind: 'numeric', value: 1, latex: '1' } })).toBe(true)
  })
})

describe('the course bundle', () => {
  const sources = import.meta.glob<string>(['../content/mcv4u/skills/*.ts', '!../content/mcv4u/skills/*.test.ts', './sound.ts', './samples.ts', './latex/result.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  const importsOf = (src: string) => [...src.matchAll(/^\s*(?:import|export)\b[^'"]*?from\s+'([^']+)'/gm)].map((m) => m[1] as string)

  it('never loads the answer checker or its LaTeX parser from a skill', () => {
    const skillFiles = Object.keys(sources).filter((f) => f.includes('/skills/'))
    expect(skillFiles.length).toBeGreaterThan(10)
    for (const f of skillFiles) {
      for (const spec of importsOf(sources[f] as string)) expect(spec, f).not.toMatch(/engine\/(check|api|parse|powerReadings|lnReadings|latex\/)/)
    }
  })

  it('soundPart needs only the sample points, the types and the parser-free length limit', () => {
    expect(importsOf(sources['./sound.ts'] as string).sort()).toEqual(['./latex/result', './samples', './types'])
    expect(importsOf(sources['./samples.ts'] as string).sort()).toEqual(['./rng', './types'])
    expect(importsOf(sources['./latex/result.ts'] as string)).toEqual([])
  })
})
