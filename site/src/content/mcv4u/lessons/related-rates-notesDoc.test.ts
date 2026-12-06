/**
 * The related-rates notes on a phone. On a 320 px phone a notes step's maths has about 250 px (a practice
 * step, beside its badge, about 216 px), and display maths wider than its box scrolls sideways inside it,
 * hiding the end of the line. Some lines put two results side by side with \qquad (Given and Find, a and b,
 * equations (1) and (2), r and dr/dt), and all but the last ran off it. They are now laid out like the
 * practice steps (givensStep in ../skills/related-rates-common.ts):
 *  - no display line in the three notes holds \qquad;
 *  - each lesson's first board example starts with the givens in the words and "Find: …" alone on a
 *    short display line;
 *  - Two Cars shows a and b on lines of their own, in the example and in the rule box, and the rule
 *    box shows equations (1) and (2) on lines of their own; the cone shows r and dr/dt on their own;
 *  - a box's lines of maths are one display with a line each, never two $$ paragraphs in a row: each
 *    paragraph kept its own display margins, so the Two Cars rule boxes had a wide gap between the lines
 *    (checked for every lesson of the course);
 *  - the teacher's method stays: the steps keep his order, and the blanks ([[word]]), the example
 *    timestamps and the answers are unchanged.
 * The house rules for these notes (sections, checks, word counts) are in ../skills/related-rates-common.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { parseMathMarkdown, type Paragraph } from '../../../components/math/markdown'
import type { Lesson, NotesBlock } from '../../types'
import { mcv4u } from '../course'
import { relatedRatesCartesian } from './related-rates-cartesian'
import { relatedRatesSpheres } from './related-rates-circles-spheres-squares'
import { relatedRatesCones } from './related-rates-similar-triangles'

type Example = Extract<NotesBlock, { kind: 'example' }>
type Rule = Extract<NotesBlock, { kind: 'rule' }>

const LESSONS: Lesson[] = [relatedRatesSpheres, relatedRatesCartesian, relatedRatesCones]

/** The lines of one display: a gathered (or aligned) display has one per \\, any other display is one line. */
function rows(latex: string): string[] {
  const m = /^\\begin\{(gathered|aligned)\}([\s\S]*)\\end\{\1\}$/.exec(latex.trim())
  return m ? (m[2] ?? '').split('\\\\').map((r) => r.trim()) : [latex]
}

/** Every line of display maths in a lesson's notes: example steps and answers, and $$…$$ in text, rules and reminders. */
function displayLines(lesson: Lesson): { where: string; latex: string }[] {
  const out: { where: string; latex: string }[] = []
  for (const b of lesson.notesDoc ?? []) {
    if (b.kind === 'example') {
      b.steps.forEach((s, i) => out.push({ where: `${b.id} step ${i + 1}`, latex: s.math }))
      out.push({ where: `${b.id} answer`, latex: b.answer })
    }
    if (b.kind === 'text' || b.kind === 'rule' || b.kind === 'remember') {
      for (const m of b.md.matchAll(/\$\$([\s\S]+?)\$\$/g)) for (const row of rows(m[1] ?? '')) out.push({ where: b.id, latex: row })
    }
  }
  return out
}

/** How many displays a paragraph holds, and whether it is display maths only (a paragraph of its own in NotesMarkdown). */
const displays = (p: Paragraph): number => p.filter((n) => n.type === 'math' && n.display).length
const displayOnly = (p: Paragraph): boolean =>
  displays(p) > 0 && p.every((n) => (n.type === 'math' && n.display) || n.type === 'break' || (n.type === 'text' && !n.value.trim()))

const examples = (lesson: Lesson): Example[] => (lesson.notesDoc ?? []).filter((b): b is Example => b.kind === 'example')

function rule(lesson: Lesson, id: string): Rule {
  const b = (lesson.notesDoc ?? []).find((x) => x.id === id)
  if (b?.kind !== 'rule') throw new Error(`${lesson.slug}: no rule ${id}`)
  return b
}

/** What the notes show for a rule box: one entry per paragraph, each paragraph's display maths. */
function ruleDisplays(md: string): string[][] {
  return parseMathMarkdown(md).map((p) => p.flatMap((n) => (n.type === 'math' && n.display ? [n.latex] : [])))
}

/** The first step of each lesson's first example: "Find" on the display line, the givens in the words. */
const FIRST_STEP: Record<string, { find: string; givens: string[] }> = {
  [relatedRatesSpheres.id]: { find: '\\text{Find: } \\frac{d(SA)}{dt}', givens: ['spherical', '$\\frac{dr}{dt} = 0.5$ cm/s', '$SA = 100\\pi$ cm²'] },
  [relatedRatesCartesian.id]: { find: '\\text{Find: } \\frac{dc}{dt} \\text{ at } t = 2\\text{ h}', givens: ['$\\frac{da}{dt} = 20$ km/h', '$\\frac{db}{dt} = 30$ km/h', '"One hour later" is a given too'] },
  [relatedRatesCones.id]: { find: '\\text{Find: } \\frac{dh}{dt}', givens: ['a cone', '$\\frac{dV}{dt} = 4$ m³/min', '$h = 6$ m'] },
}

describe.each(LESSONS.map((l) => [l.title, l] as const))('%s: notes laid out for a phone', (_title, lesson) => {
  it('puts one result on each display line: no \\qquad anywhere', () => {
    const lines = displayLines(lesson)
    expect(lines.length).toBeGreaterThan(5)
    expect(lines.filter((l) => l.latex.includes('\\qquad')).map((l) => `${l.where}: ${l.latex}`)).toEqual([])
  })

  it('starts the board example like practice: the givens in the words, "Find" alone on a short line', () => {
    const want = FIRST_STEP[lesson.id]
    const first = examples(lesson)[0]?.steps[0]
    expect(want).toBeDefined()
    expect(first?.math).toBe(want?.find)
    expect(first?.why).toMatch(/^Underline the givens/)
    for (const g of want?.givens ?? []) expect(first?.why, g).toContain(g)
    // nothing else of the old one-line "Given: …, …, … Find: …" is left on any display line
    for (const l of displayLines(lesson)) expect(l.latex, l.where).not.toMatch(/\\text\{Given/)
  })
})

describe('Two Cars: a and b on lines of their own', () => {
  const lesson = relatedRatesCartesian
  const A = 'a = 20\\text{ km/h} \\times 2\\text{ h} = 40\\text{ km}'
  const B = 'b = 30\\text{ km/h} \\times 1\\text{ h} = 30\\text{ km}'

  it('never shows a and b on the same display line', () => {
    const both = displayLines(lesson).filter((l) => /(^|\s)a = [\s\S]*(^|\s)b = /.test(l.latex))
    expect(both.map((l) => `${l.where}: ${l.latex}`)).toEqual([])
  })

  it('works out a, then b, each as its own step, after the words about its time', () => {
    const steps = examples(lesson)[0]?.steps ?? []
    const ia = steps.findIndex((s) => s.math === A)
    const ib = steps.findIndex((s) => s.math === B)
    expect(ia).toBe(1)
    expect(ib).toBe(2)
    expect(steps[ia]?.why).toMatch(/rate × time/)
    expect(steps[ia]?.why).toContain('A has driven for $2$ h')
    expect(steps[ib]?.why).toContain('B has only driven for $1$ h')
  })

  it('shows the rule boxes one equation per line, in one display (as two $$ paragraphs they had a wide gap between them)', () => {
    const want: [string, string[]][] = [
      ['rrc-dist-rule', [A, B]],
      ['rrc-pyth-rule', ['a^{2} + b^{2} = c^{2} \\quad (1)', '2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt} \\quad (2)']],
    ]
    for (const [id, lines] of want) {
      const displays = ruleDisplays(rule(lesson, id).md)
      // one paragraph holding one display ...
      expect(displays.map((p) => p.length), id).toEqual([1])
      // ... with a line for each equation, in order
      expect(rows(displays[0]?.[0] ?? ''), id).toEqual(lines)
    }
  })
})

describe('display maths in the notes of every lesson', () => {
  it('never writes two $$ paragraphs in a row: each kept its own display margins, a wide gap between the lines', () => {
    const lessons = mcv4u.units.flatMap((u) => u.lessons).filter((l) => (l.notesDoc?.length ?? 0) > 0)
    expect(lessons.length).toBeGreaterThan(10)
    const pairs: string[] = []
    for (const l of lessons)
      for (const b of l.notesDoc ?? []) {
        if (b.kind !== 'text' && b.kind !== 'rule' && b.kind !== 'remember') continue
        const paras = parseMathMarkdown(b.md)
        // two displays in one paragraph (a line break between them) leave the same gap
        if (paras.some((p) => displays(p) > 1)) pairs.push(`${l.slug} ${b.id}`)
        for (let i = 1; i < paras.length; i++) if (displayOnly(paras[i - 1] ?? []) && displayOnly(paras[i] ?? [])) pairs.push(`${l.slug} ${b.id}`)
      }
    expect(pairs).toEqual([])
  })
})

describe("the teacher's method stays as it was", () => {
  it('keeps his order of steps in each example', () => {
    const order = (lesson: Lesson, i: number, marks: RegExp[]) => {
      const steps = examples(lesson)[i]?.steps.map((s) => s.math) ?? []
      const at = marks.map((m) => steps.findIndex((s) => m.test(s)))
      expect(at.every((n) => n >= 0), `${lesson.slug}: ${steps.join(' | ')}`).toBe(true)
      expect([...at].sort((x, y) => x - y), lesson.slug).toEqual(at)
    }
    // balloon: givens, SA = 4πr² (1), differentiate (2), r from (1), plug into (2), ∴
    order(relatedRatesSpheres, 0, [/^\\text\{Find/, /^SA = 4\\pi r\^\{2\} \\quad \(1\)$/, /\(2\)$/, /^100\\pi = 4\\pi r/, /^\\frac\{d\(SA\)\}\{dt\} = 8\\pi\(/, /^\\therefore/])
    // two cars: givens, a, b, a² + b² = c² (1), differentiate (2), c from (1), plug into (2), ∴
    order(relatedRatesCartesian, 0, [/^\\text\{Find/, /^a = /, /^b = /, /^a\^\{2\} \+ b\^\{2\} = c\^\{2\}/, /\(2\)$/, /^c = \\sqrt/, /^2\(40\)/, /^\\therefore/])
    // cone, way 1: givens, V (1), product rule (2), r = h/3, dr/dt, substitute, plug in, ∴
    order(relatedRatesCones, 0, [/^\\text\{Find/, /^V = .*\(1\)$/, /\(2\)$/, /^r = \\frac\{1\}\{3\}h$/, /^\\frac\{dr\}\{dt\} = \\frac\{1\}\{3\}\\frac\{dh\}\{dt\}$/, /^\\frac\{dV\}\{dt\} = .*\\left\(\\frac\{h\}\{3\}\\right\)/, /^4 = /, /^\\therefore/])
  })

  it('keeps the blanks of the printable notes, the example timestamps and the answers', () => {
    const blanks = (lesson: Lesson) => (lesson.notesDoc ?? []).flatMap((b) => (b.kind === 'text' ? [...b.md.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]) : []))
    expect(blanks(relatedRatesSpheres)).toEqual(['time', 'givens', 'unknown', 'chain rule', 'units'])
    expect(blanks(relatedRatesCartesian)).toEqual(['same', 'kilometres'])
    expect(blanks(relatedRatesCones)).toEqual(['when', 'product rule'])
    expect(examples(relatedRatesSpheres).map((e) => e.t)).toEqual([9.0])
    expect(examples(relatedRatesCartesian).map((e) => e.t)).toEqual([0])
    expect(examples(relatedRatesCones).map((e) => e.t)).toEqual([0, 490.4])
    expect(LESSONS.flatMap((l) => examples(l).map((e) => e.answer))).toEqual([
      '\\frac{d(SA)}{dt} = 20\\pi \\approx 62.83\\text{ cm}^{2}/\\text{s}',
      '\\frac{dc}{dt} = 34\\text{ km/h}',
      '\\frac{dh}{dt} = \\frac{1}{\\pi}\\text{ m/min}',
      '\\frac{dh}{dt} = \\frac{1}{\\pi}\\text{ m/min}',
    ])
  })
})
