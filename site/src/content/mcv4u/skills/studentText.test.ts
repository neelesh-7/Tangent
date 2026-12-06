/**
 * The text every skill shows a student, over many seeds and every target:
 *  - every sentence starts with a capital letter ("Ship B left half an hour later", never "ship B left");
 *  - stems and prompts are printed on paper as they are, so they hold no typing instructions: those
 *    are screen-only tips (Problem.tip, ProblemPart.tip);
 *  - a tip on typing a constant log names every base the answers use.
 */
import { describe, expect, it } from 'vitest'
import { skills } from '../../index'
import { generateWith } from '../../../engine/generate'
import type { Difficulty, Problem } from '../../../engine/types'

const SEEDS = 4
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

/** Every problem of every skill: SEEDS seeds per difficulty, with no target and with each target. */
function forEveryProblem(visit: (p: Problem, where: string) => void): void {
  for (const skill of Object.values(skills)) {
    for (const difficulty of DIFFICULTIES) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
          visit(p, `${skill.id} seed ${seed} d${difficulty}${target ? ` ${target}` : ''}`)
        }
      }
    }
  }
}

/** Each piece of text a student reads, with what it is. */
function texts(p: Problem): [string, string][] {
  const out: [string, string][] = [['stem', p.stem]]
  if (p.tip) out.push(['tip', p.tip])
  if (p.hint) out.push(['hint', p.hint])
  for (const part of p.parts) {
    out.push([`part ${part.id} prompt`, part.prompt])
    if (part.tip) out.push([`part ${part.id} tip`, part.tip])
    for (const [i, s] of part.steps.entries()) out.push([`part ${part.id} step ${i + 1}`, s.text])
    for (const m of part.misconceptions) out.push([`part ${part.id} ${m.id} label`, m.label], [`part ${part.id} ${m.id} explanation`, m.explanation])
    if (part.answer.kind === 'choice') for (const c of part.answer.choices) out.push([`part ${part.id} choice`, c.label])
  }
  return out
}

/** The words only: each piece of maths becomes "M", so a formula never counts as the start of a sentence. */
const words = (markdown: string): string => markdown.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, 'M')

/** Sentences that start with a small letter: at the start, or after ". ", "? " or "! ". */
export function lowercaseStarts(markdown: string): string[] {
  const w = words(markdown)
  const out: string[] = []
  if (/^\s*[a-z]/.test(w)) out.push(w.slice(0, 40))
  for (const m of w.matchAll(/[.!?]\s+[a-z]/g)) out.push(w.slice(Math.max(0, (m.index as number) - 30), (m.index as number) + 20))
  return out
}

describe('the text students read', () => {
  it('finds a sentence that starts with a small letter', () => {
    expect(lowercaseStarts('Turn each rate into a distance: rate × time. ship B left half an hour later.')).toHaveLength(1)
    expect(lowercaseStarts('car B left 1 hour later.')).toHaveLength(1)
    expect(lowercaseStarts('Ship B left. $x$ is the distance. $$a = 2$$ So $b = 3$.')).toEqual([])
  })

  it('starts every sentence with a capital letter', () => {
    const found: string[] = []
    forEveryProblem((p, where) => {
      for (const [what, text] of texts(p)) for (const s of lowercaseStarts(text)) if (found.length < 20) found.push(`${where} ${what}: "${s}"`)
    })
    expect(found).toEqual([])
  }, 900_000)

  it('keeps typing instructions out of stems and prompts (they print on paper), and names every base in a log tip', () => {
    const TYPING = /\bType \$|\bEnter just\b|\btype it as\b/i
    forEveryProblem((p, where) => {
      expect(p.stem, `${where}: stem`).not.toMatch(TYPING)
      for (const part of p.parts) expect(part.prompt, `${where}: part ${part.id} prompt`).not.toMatch(TYPING)
      // every constant log an answer uses, "\ln 7", is named in the tip: "Type $\ln 7$ as $\ln(7)$"
      // ("\ln 7x" is the log of 7x, not a constant)
      const bases = new Set<string>()
      for (const part of p.parts) {
        const a = part.answer
        if (a.kind === 'expression') for (const m of a.latex.matchAll(/\\ln (\d+)(?![\d.]|\s*[a-zA-Z({[])/g)) bases.add(m[1] as string)
      }
      for (const b of bases) expect(p.tip ?? '', `${where}: the tip names ln ${b}`).toContain(`$\\ln ${b}$ as $\\ln(${b})$`)
      // and names no other
      for (const m of (p.tip ?? '').matchAll(/\$\\ln (\d+)\$ as/g)) expect([...bases], `${where}: the tip names ln ${m[1]}, which no answer uses`).toContain(m[1])
    })
  }, 900_000)
})
