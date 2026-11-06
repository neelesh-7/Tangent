/**
 * Checks for the written lessons (notesDoc) and goals of the three recorded lessons:
 *  - one 'section' per video chapter, in order, named like the chapter;
 *  - one 'example' per board example, inside its chapter, ending on a "∴" line;
 *  - 1–2 checks per section (3–4 choices, exactly one correct, short "why"s), at least one ponder;
 *  - 2–6 fill-in [[blanks]] per lesson, only in text blocks and never inside maths;
 *  - every piece of maths renders with KaTeX; no emojis; no lesson quiz.
 */
import katex from 'katex'
import { describe, expect, it } from 'vitest'
import type { Lesson, NotesBlock } from '../../types'
import { firstPrinciples } from './first-principles'
import { powerRule } from './power-rule'
import { quotientRule } from './quotient-rule'
import { productRule } from './product-rule'
import { chainRule } from './chain-rule'
import { higherOrderDerivatives } from './higher-order-derivatives'
import { implicitDifferentiation } from './implicit-differentiation'

const LESSONS: Lesson[] = [firstPrinciples, powerRule, quotientRule, productRule, chainRule, higherOrderDerivatives, implicitDifferentiation]
const EXAMPLES: Record<string, number> = {
  [firstPrinciples.id]: 2,
  [powerRule.id]: 5,
  [quotientRule.id]: 1,
  [productRule.id]: 2,
  [chainRule.id]: 4,
  [higherOrderDerivatives.id]: 3,
  [implicitDifferentiation.id]: 3,
}

function renders(latex: string, where: string): void {
  expect(() => katex.renderToString(latex, { throwOnError: true, strict: 'ignore' }), `${where}: ${latex}`).not.toThrow()
}

/** Markdown with $…$ / $$…$$: balanced, and every maths segment renders. */
function markdownOk(md: string, where: string): void {
  expect(md.trim(), `${where}: empty`).not.toBe('')
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g
  expect(md.replace(re, '').includes('$'), `${where}: unbalanced $ in ${md}`).toBe(false)
  for (const m of md.matchAll(re)) renders(m[1] ?? m[2] ?? '', where)
}

/** All prose of a block (for word counts, emoji and spelling checks). */
function prose(b: NotesBlock): string[] {
  switch (b.kind) {
    case 'section':
      return [b.title]
    case 'text':
    case 'remember':
      return [b.md]
    case 'rule':
      return [b.title, b.md]
    case 'example':
      return [b.title, b.prompt, ...b.steps.map((s) => s.why)]
    case 'check':
      return [b.prompt, ...b.choices.flatMap((c) => [c.label, c.why])]
    case 'ponder':
      return [b.prompt, b.reveal]
  }
}

const words = (s: string): number => s.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, ' x ').split(/\s+/).filter(Boolean).length

describe.each(LESSONS.map((l) => [l.title, l] as const))('%s: goals and notes', (_title, lesson) => {
  const doc = lesson.notesDoc ?? []
  const chapters = lesson.video?.chapters ?? []

  it('has no lesson quiz, and 2–4 "I can" goals', () => {
    expect('quiz' in lesson).toBe(false)
    const goals = lesson.goals ?? []
    expect(goals.length).toBeGreaterThanOrEqual(2)
    expect(goals.length).toBeLessThanOrEqual(4)
    for (const g of goals) expect(g).toMatch(/^I can [a-z]/)
  })

  it('has one section per video chapter, in order, with stable unique ids', () => {
    expect(doc.length).toBeGreaterThan(0)
    expect(doc[0]?.kind).toBe('section')
    const ids = doc.map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/)
    const sections = doc.filter((b): b is Extract<NotesBlock, { kind: 'section' }> => b.kind === 'section')
    expect(sections.map((s) => s.chapter)).toEqual(chapters.map((_, i) => i))
    for (const s of sections) expect(s.title, s.id).toBe(chapters[s.chapter ?? -1]?.title)
  })

  it('has an example for every board example, inside its chapter, with every step and a ∴ line', () => {
    let section: Extract<NotesBlock, { kind: 'section' }> | undefined
    let count = 0
    for (const b of doc) {
      if (b.kind === 'section') section = b
      if (b.kind !== 'example') continue
      count++
      const ch = section?.chapter ?? -1
      const start = chapters[ch]?.t ?? Infinity
      const end = chapters[ch + 1]?.t ?? lesson.video?.durationSec ?? 0
      expect(b.t, `${b.id}: video time`).toBeDefined()
      expect(b.t ?? -1, `${b.id}: starts inside its chapter`).toBeGreaterThanOrEqual(start)
      expect(b.t ?? Infinity, `${b.id}: starts inside its chapter`).toBeLessThan(end)
      expect(b.steps.length, b.id).toBeGreaterThanOrEqual(2)
      markdownOk(b.prompt, `${b.id} prompt`)
      for (const [i, s] of b.steps.entries()) {
        expect(s.math.includes('$'), `${b.id} step ${i}: math is plain LaTeX`).toBe(false)
        renders(s.math, `${b.id} step ${i}`)
        markdownOk(s.why, `${b.id} step ${i} why`)
      }
      expect(b.steps[b.steps.length - 1]?.math, `${b.id}: ∴ line last`).toMatch(/^\\therefore /)
      expect(b.answer.includes('$'), `${b.id}: answer is plain LaTeX`).toBe(false)
      renders(b.answer, `${b.id} answer`)
    }
    expect(count).toBe(EXAMPLES[lesson.id])
  })

  it('has 1–2 checks per section, each with one right answer and short reasons', () => {
    const perSection = new Map<string, number>()
    let current = ''
    for (const b of doc) {
      if (b.kind === 'section') {
        current = b.id
        perSection.set(current, 0)
      }
      if (b.kind !== 'check') continue
      perSection.set(current, (perSection.get(current) ?? 0) + 1)
      markdownOk(b.prompt, `${b.id} prompt`)
      expect(b.choices.length, b.id).toBeGreaterThanOrEqual(3)
      expect(b.choices.length, b.id).toBeLessThanOrEqual(4)
      expect(b.choices.filter((c) => c.correct).length, b.id).toBe(1)
      expect(new Set(b.choices.map((c) => c.id)).size, b.id).toBe(b.choices.length)
      expect(new Set(b.choices.map((c) => c.label)).size, b.id).toBe(b.choices.length)
      for (const c of b.choices) {
        markdownOk(c.label, `${b.id} ${c.id} label`)
        markdownOk(c.why, `${b.id} ${c.id} why`)
        expect(words(c.why), `${b.id} ${c.id}: why ≤ 30 words`).toBeLessThanOrEqual(30)
        expect(c.why, `${b.id} ${c.id}: neutral tone`).toMatch(c.correct ? /^Right/ : /^Not quite/)
      }
    }
    for (const [id, n] of perSection) {
      expect(n, `${id}: checks`).toBeGreaterThanOrEqual(1)
      expect(n, `${id}: checks`).toBeLessThanOrEqual(2)
    }
  })

  it('has a ponder, rule boxes and remember boxes, all rendering', () => {
    expect(doc.some((b) => b.kind === 'ponder')).toBe(true)
    expect(doc.some((b) => b.kind === 'rule')).toBe(true)
    expect(doc.some((b) => b.kind === 'remember')).toBe(true)
    for (const b of doc) {
      if (b.kind === 'text' || b.kind === 'remember' || b.kind === 'rule') markdownOk(b.md, b.id)
      if (b.kind === 'ponder') {
        markdownOk(b.prompt, `${b.id} prompt`)
        markdownOk(b.reveal, `${b.id} reveal`)
      }
    }
  })

  it('marks 2–6 fill-in blanks, only in text blocks and never inside maths', () => {
    let blanks = 0
    for (const b of doc) {
      const fields = prose(b).join(' ')
      if (b.kind !== 'text') {
        expect(fields.includes('[['), `${b.id}: blanks only in text blocks`).toBe(false)
        continue
      }
      for (const m of b.md.matchAll(/\[\[([^\]]+)\]\]/g)) {
        blanks++
        expect(m[1], `${b.id}: blank`).not.toMatch(/\$/)
      }
      const maths = [...b.md.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g)].map((m) => m[0])
      for (const m of maths) expect(m.includes('[['), `${b.id}: blank inside maths`).toBe(false)
    }
    expect(blanks).toBeGreaterThanOrEqual(2)
    expect(blanks).toBeLessThanOrEqual(6)
  })

  it("stays short (at most 1,200 words to read; a check's reasons only show after answering), with no emojis and Canadian spelling", () => {
    const all = doc.flatMap(prose).join('\n')
    const reasons = doc.flatMap((b) => (b.kind === 'check' ? b.choices.map((c) => c.why) : []))
    const n = words(all) - reasons.reduce((sum, r) => sum + words(r), 0)
    expect(n).toBeGreaterThanOrEqual(300) // the quotient-rule video is only 3 minutes long
    expect(n).toBeLessThanOrEqual(1200)
    expect(all).not.toMatch(/\p{Extended_Pictographic}/u)
    expect(all).not.toMatch(/\b(color|center|practicing|practiced)\b/i)
  })
})

describe('first principles notes', () => {
  it('every example opens with the formula (the class gives a mark for it)', () => {
    for (const b of firstPrinciples.notesDoc ?? []) {
      if (b.kind === 'example') expect(b.steps[0]?.math, b.id).toBe("f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}")
    }
  })
})
