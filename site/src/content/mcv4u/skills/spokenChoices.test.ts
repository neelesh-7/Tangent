/**
 * A screen reader hears each answer choice as its radio's aria-label, the choice's maths in words
 * (`mathTextToSpeech`, ChoiceInput and the notes' quick checks). Two different choices of one question
 * must never be read with the same words: on the Power Rule notation question the answer
 * $\frac{5}{2\sqrt{x^{5}}}$ and the distractor $\frac{5}{2}\sqrt{x^{5}}$ were both "5 over 2 square
 * root of x to the power 5". Every skill over many seeds, with no target and with each target, and
 * every published lesson's quick checks.
 */
import { describe, expect, it } from 'vitest'
import { courses, skills } from '../../index'
import { generateWith } from '../../../engine/generate'
import type { Difficulty } from '../../../engine/types'
import { mathTextToSpeech } from '../../../components/math/speech'

const SEEDS = 20
const DIFFICULTIES: Difficulty[] = [1, 2, 3]

/** Pairs of different labels that are read with the same words, as "label || label: words". */
function sameWords(labels: readonly string[]): string[] {
  const seen = new Map<string, string>()
  const out: string[] = []
  for (const label of labels) {
    const words = mathTextToSpeech(label)
    const before = seen.get(words)
    if (before !== undefined && before !== label) out.push(`${before} || ${label}: "${words}"`)
    seen.set(words, label)
  }
  return out
}

describe('answer choices are read with different words', () => {
  it('finds two choices read the same (the old notation question)', () => {
    expect(sameWords(['$\\frac{5}{2\\sqrt{x^{5}}}$', '$\\frac{5}{2}\\sqrt{x^{5}}$'])).toEqual([])
    expect(sameWords(['$x$', '$x$'])).toEqual([])
    expect(sameWords(['$x$', 'x'])).toHaveLength(1)
  })

  it('in every practice question of every skill', () => {
    const found: string[] = []
    for (const skill of Object.values(skills)) {
      for (const difficulty of DIFFICULTIES) {
        for (const target of [undefined, ...skill.misconceptionIds]) {
          for (let seed = 1; seed <= SEEDS; seed++) {
            const p = generateWith(skill.id, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
            for (const part of p.parts) {
              if (part.answer.kind !== 'choice') continue
              for (const pair of sameWords(part.answer.choices.map((c) => c.label)))
                if (found.length < 20) found.push(`${skill.id} seed ${seed} d${difficulty}${target ? ` ${target}` : ''} part ${part.id}: ${pair}`)
            }
          }
        }
      }
    }
    expect(found).toEqual([])
  }, 900_000)

  it('in every quick check of every published lesson’s notes', () => {
    const found: string[] = []
    let checks = 0
    for (const course of courses)
      for (const unit of course.units)
        for (const lesson of unit.lessons)
          for (const block of lesson.notesDoc ?? []) {
            if (block.kind !== 'check') continue
            checks++
            for (const pair of sameWords(block.choices.map((c) => c.label))) found.push(`${lesson.id} ${block.id}: ${pair}`)
          }
    expect(checks).toBeGreaterThan(20)
    expect(found).toEqual([])
  })
})
