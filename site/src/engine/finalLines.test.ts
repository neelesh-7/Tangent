/**
 * Every worked solution ends on a ∴ line with the answer. A student who types that line into the box
 * must be marked right, read as written: the b to the x solutions used to end on "3\ln 7\left(7^{3x+2}\right)",
 * which the parser reads as 3 ln(7·7^(3x+2)), so copying the solution was marked wrong.
 */
import { describe, expect, it } from 'vitest'
import { skills } from '../content/index'
import { checkPart, specToLatex } from './check'
import { generateWith } from './generate'
import type { Difficulty, StudentResponse } from './types'

const SEEDS = 8
const TARGET_SEEDS = 2
const DIFFICULTIES: Difficulty[] = [1, 2, 3]
const THEREFORE = /^\s*\\therefore\s*/
/** "f'(x) = \lim_{h \to 0} \left(2x + h\right)": the box takes only the bracket's inside (the checker refuses a limit by design). */
const LIMIT = /\\lim_\{[^{}]*\}\s*\\left\((.*)\\right\)\s*$/

/**
 * What a student types from the line: the line itself, or the inside of a limit's brackets. Null for
 * another line with a limit: a first principles part that asks for one piece of it (its prompt says which).
 */
function typedFrom(line: string): string | null {
  const limit = LIMIT.exec(line)
  if (limit) return limit[1] as string
  if (line.includes('\\lim')) return null
  // "f'(g(x)) =" names the piece the part asks for; the checker doesn't take it as an answer label
  // (a known reading, docs/HANDOFF.md), so the student types what follows it
  return line.replace(/^f'\(g\(x\)\)\s*=\s*/, '')
}

describe('the last line of every worked solution', () => {
  it('typedFrom takes the inside of a limit, the box asks for nothing more', () => {
    expect(typedFrom("f'(x) = \\lim_{h \\to 0} \\left(2x + h + 7\\right)")).toBe('2x + h + 7')
    expect(typedFrom("f'(x) = \\lim_{h \\to 0} \\frac{3h}{h\\left(\\sqrt{3x + 3h} + \\sqrt{3x}\\right)}")).toBeNull()
    expect(typedFrom("f'(x) = 6x")).toBe("f'(x) = 6x")
    expect(typedFrom("f'(g(x)) = 4(5x + 4)^{3}")).toBe('4(5x + 4)^{3}')
  })

  it('is accepted by its own checker when typed into the box, read as written', () => {
    let lines = 0
    const wrong: string[] = []
    for (const skill of Object.values(skills)) {
      for (const difficulty of DIFFICULTIES) {
        for (const target of [undefined, ...skill.misconceptionIds]) {
          for (let seed = 1; seed <= (target ? TARGET_SEEDS : SEEDS); seed++) {
            const problem = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
            for (const part of problem.parts) {
              const a = part.answer
              const math = part.steps.at(-1)?.math
              if (a.kind === 'choice' || !math || !THEREFORE.test(math)) continue
              const line = typedFrom(math.replace(THEREFORE, ''))
              if (line === null) continue
              lines++
              const response: StudentResponse = a.kind === 'tuple' ? { kind: 'tuple', latex: [line] } : { kind: a.kind, latex: line }
              const r = checkPart(part, response)
              if ((!r.correct || r.readAs || r.lnReadAs) && wrong.length < 20) {
                wrong.push(`${skill.id} seed ${seed} d${difficulty}${target ? ` ${target}` : ''} part ${part.id}: "${line}" gives ${JSON.stringify(r)} (answer ${specToLatex(a)})`)
              }
            }
          }
        }
      }
    }
    expect(wrong).toEqual([])
    expect(lines).toBeGreaterThan(1000)
  }, 900_000)
})
