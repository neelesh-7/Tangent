/**
 * Every published answer, typed the way the answer box sends it, is marked right.
 *
 * The box (MathLive, smartSuperscript) leaves a power after its first digit, so a student who types
 * 3^2x for 3^{2x} sends "3^2x" (powerReadings.ts). boxTyped turns an answer key into what the box sends
 * for the same keys, and the checker must still accept it.
 */
import { describe, expect, it } from 'vitest'
import { mcv4u } from '../content/mcv4u/course'
import { checkPart } from './check'
import { generateWith } from './generate'

/** What the box sends for the keys of `latex`: in a power that starts with digits, the rest falls out. */
export function boxTyped(latex: string): string {
  let out = ''
  let i = 0
  while (i < latex.length) {
    if (latex[i] === '^' && latex[i + 1] === '{') {
      let depth = 0
      let j = i + 1
      for (; j < latex.length; j++) {
        if (latex[j] === '{') depth++
        else if (latex[j] === '}' && --depth === 0) break
      }
      const inner = latex.slice(i + 2, j)
      const m = /^([0-9]+)(.+)$/s.exec(inner)
      out += m && !/^[0-9.]*$/.test(inner) ? `^${m[1]}${boxTyped(m[2] as string)}` : `^{${boxTyped(inner)}}`
      i = j + 1
      continue
    }
    out += latex[i]
    i++
  }
  return out
}

/**
 * What the box sends when a student types the power in brackets, e^(3x), and doesn't press → after it:
 * everything after the power, to the end of its group, stays in the power. Only for answers with one
 * power of a number or of e longer than one character (null otherwise).
 */
export function bracketTyped(latex: string): string | null {
  const powers = [...latex.matchAll(/(?:^|[^A-Za-z\\])(?:e|[0-9]+)\^\{/g)]
  if (powers.length !== 1) return null
  const open = (powers[0]!.index as number) + powers[0]![0].length - 1
  let depth = 0
  let close = open
  for (; close < latex.length; close++) {
    if (latex[close] === '{') depth++
    else if (latex[close] === '}' && --depth === 0) break
  }
  const inner = latex.slice(open + 1, close)
  if (inner.length < 2) return null
  // the rest of the enclosing group: up to the first unmatched closing bracket or brace
  let end = close + 1
  for (let d = 0; end < latex.length; end++) {
    const c = latex[end]
    if (c === '{' || c === '(') d++
    else if (c === '}' || c === ')') {
      if (d === 0) break
      d--
    }
  }
  const rest = latex.slice(close + 1, end)
  if (!rest.trim()) return null
  return `${latex.slice(0, open)}{(${inner})${rest}}${latex.slice(end)}`
}

describe('answers typed into the box', () => {
  it('boxTyped models the box', () => {
    expect(boxTyped('3^{2x}\\ln 3')).toBe('3^2x\\ln 3')
    expect(boxTyped('x^{2}+1')).toBe('x^{2}+1')
    expect(boxTyped('5^{2x^{3}-4}')).toBe('5^2x^{3}-4')
    expect(boxTyped('e^{-5x}')).toBe('e^{-5x}')
    expect(boxTyped('x^{10}')).toBe('x^{10}')
  })

  it('every published answer with a power that starts with a digit is accepted as the box sends it', () => {
    const ready = mcv4u.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready'))
    let trapped = 0
    for (const lesson of ready) {
      for (const skillId of lesson.skills) {
        for (const difficulty of [1, 2, 3] as const) {
          for (let seed = 1; seed <= 8; seed++) {
            const problem = generateWith(skillId, seed, { difficulty })
            for (const part of problem.parts) {
              const a = part.answer
              if (a.kind !== 'expression' && a.kind !== 'numeric') continue
              const typed = boxTyped(a.latex ?? '')
              if (!a.latex || typed === a.latex) continue
              trapped++
              const r = checkPart(part, { kind: a.kind, latex: typed })
              expect(r.correct, `${skillId} d${difficulty} s${seed}: ${a.latex} typed as ${typed}`).toBe(true)
            }
          }
        }
      }
    }
    // the e, aˣ and logₐ x lessons have many such answers; if this drops to 0 the model above is wrong
    expect(trapped).toBeGreaterThan(50)
  })

  it('bracketTyped models a power typed in brackets with no → after it', () => {
    expect(bracketTyped('e^{3x^{2}+7x}(6x+7)')).toBe('e^{(3x^{2}+7x)(6x+7)}')
    expect(bracketTyped('8e^{8x}')).toBeNull()
    expect(bracketTyped('2xe^{x^{2}}')).toBeNull()
  })

  it('every published answer with one power of a number or e, typed in brackets with no → after it, is accepted', () => {
    const ready = mcv4u.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready'))
    let swallowed = 0
    for (const lesson of ready) {
      for (const skillId of lesson.skills) {
        for (const difficulty of [1, 2, 3] as const) {
          for (let seed = 1; seed <= 8; seed++) {
            const problem = generateWith(skillId, seed, { difficulty })
            for (const part of problem.parts) {
              const a = part.answer
              if (a.kind !== 'expression') continue
              const typed = bracketTyped(a.latex)
              if (!typed) continue
              swallowed++
              const r = checkPart(part, { kind: 'expression', latex: typed })
              expect(r.correct, `${skillId} d${difficulty} s${seed}: ${a.latex} typed as ${typed}`).toBe(true)
            }
          }
        }
      }
    }
    expect(swallowed).toBeGreaterThan(20)
  })
})
