/**
 * The printables on paper (edge-print and wording-sweep, Dec 4):
 *  - a question is kept whole on a page only when it fits in half a page; a taller one breaks
 *    between its blocks (never inside a step), its "Video" line stays with its last step and the
 *    footer with the last question, so no page carries only a leftover line or the footer;
 *  - each question and part has a little padding at its top on paper, so a raised fraction never
 *    shows at the foot of the page before;
 *  - an example's printed label is "EXAMPLE 2: 3√x + 2/y = 4 …", never "EXAMPLE: EXAMPLE 2: 3√X …";
 *  - a video chapter title typed with a power prints it raised ("ln(xe²ˣ)"), never with the caret;
 *  - a worksheet gives one answer rule in its header, true for every question on it (the related
 *    rates sheets said "Give exact answers." above questions that said they could be rounded).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses, getLesson, type LessonLocation } from '../../content'
import { ROUND_PROMPT } from '../../content/mcv4u/skills/related-rates-common'
import type { Problem } from '../../engine/types'
import { defaultSetNumber } from '../lesson/sheetSeed'
import { TEST_INSTRUCTIONS } from '../problem/ontario'
import UnitPrintPage from '../../pages/UnitPrintPage'
import { NotesSheet } from './NotesSheet'
import { figureHeight, KEEP_WHOLE_PX, keepQuestionWhole, mathChars, PAGE_PX, questionPrintHeight, textHeight } from './printFit'
import { WorksheetSheet, type WorksheetVariant } from './WorksheetSheet'
import { paperText, ROUNDED_INSTRUCTIONS, worksheetEntries, worksheetInstructions } from './worksheetSet'

const lessons = courses.flatMap((c) => c.units.flatMap((u) => u.lessons))
const loc = (slug: string): LessonLocation => {
  const lesson = lessons.find((l) => l.slug === slug)
  const found = lesson ? getLesson(lesson.id) : undefined
  if (!found) throw new Error(`no lesson ${slug}`)
  return found
}
const strip = (markup: string) => markup.replace(/<span class="sr-only">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '')
const sheet = (slug: string, variant: WorksheetVariant, seed = defaultSetNumber(loc(slug).lesson.id)) =>
  renderToStaticMarkup(createElement(WorksheetSheet, { loc: loc(slug), seed, variant }))
/** The class lists of the sheet's question items (each question is an <li> in an <ol class="mt-6 space-y-9">). */
const questionItems = (markup: string) =>
  [...markup.matchAll(/<ol class="mt-6 space-y-9">([\s\S]*?)<\/ol><\/section>/g)].flatMap((ol) =>
    [...ol[1].matchAll(/<li class="([^"]*)"><div class="flex gap-3"><span class="w-7 /g)].map((m) => m[1].split(/\s+/)),
  )

describe('the height estimate (printFit.ts)', () => {
  it('counts maths by the symbols it shows', () => {
    expect(mathChars('x^{2} + 1')).toBe('x2+1'.length)
    expect(mathChars('\\frac{1}{x}')).toBe('x1x'.length)
    expect(mathChars('\\left(x\\,y\\right)')).toBe('(xy)'.length)
    expect(textHeight('', { px: 29, chars: 64 })).toBe(0)
    expect(textHeight('Find $f\'(x)$.', { px: 29, chars: 64 })).toBe(29)
    // a fraction raises its line
    expect(textHeight('Find $\\frac{1}{x}$.', { px: 29, chars: 64 })).toBeGreaterThan(29)
  })

  it('sizes a graph as Graph.tsx draws it: 320 px wide, its shape from the axes', () => {
    expect(figureHeight({ kind: 'graph', functions: [], xRange: [-5, 5], yRange: [-5, 5] })).toBe(320)
    expect(figureHeight({ kind: 'graph', functions: [], xRange: [-10, 10], yRange: [0, 1] })).toBeCloseTo(176)
  })

  it('keeps a one-line question whole and lets a long worked solution break', () => {
    const short: Problem = {
      skillId: 's',
      seed: 1,
      difficulty: 1,
      stem: 'Differentiate $y = x^{2}$.',
      parts: [{ id: 'a', prompt: '', answer: { kind: 'expression', latex: '2x' } as never, misconceptions: [], steps: [{ text: 'Bring the 2 down.', math: "y' = 2x" }] }],
      estSeconds: 30,
    }
    expect(keepQuestionWhole(short, 'questions')).toBe(true)
    expect(keepQuestionWhole(short, 'solutions')).toBe(true)
    const long: Problem = { ...short, parts: [{ ...short.parts[0], steps: Array.from({ length: 12 }, () => ({ text: 'Plug in the givens and simplify each side.', math: '\\frac{dV}{dt} = 4\\pi r^{2}\\frac{dr}{dt}' })) }] }
    expect(questionPrintHeight(long, 'solutions')).toBeGreaterThan(PAGE_PX)
    expect(keepQuestionWhole(long, 'solutions')).toBe(false)
    expect(KEEP_WHOLE_PX).toBe(PAGE_PX / 2)
  })
})

describe('worksheet questions and solutions on paper', () => {
  it('keep a question whole only when it fits in half a page (it used to keep every one, and a taller one left a page with one line)', () => {
    for (const [slug, variant] of [
      ['related-rates-circles-spheres-squares', 'solutions'],
      ['the-number-e', 'solutions'],
      ['chain-rule', 'questions'],
      ['related-rates-similar-triangles', 'questions'],
    ] as const) {
      const entries = worksheetEntries(loc(slug), defaultSetNumber(loc(slug).lesson.id))
      const items = questionItems(sheet(slug, variant))
      expect(items.length, slug).toBe(entries.length)
      entries.forEach(({ problem }, i) => {
        const cls = items[i] ?? []
        const whole = keepQuestionWhole(problem, variant)
        expect(cls.includes('break-inside-avoid'), `${slug} ${variant} question ${i + 1}`).toBe(whole)
        // the print padding that keeps a raised fraction on its own page
        expect(cls, `${slug} ${variant} question ${i + 1}`).toContain('print:pt-2')
      })
    }
    // the related rates solutions are each taller than half a page: none is kept whole any more
    expect(questionItems(sheet('related-rates-circles-spheres-squares', 'solutions')).some((c) => c.includes('break-inside-avoid'))).toBe(false)
    // short questions still are
    expect(questionItems(sheet('chain-rule', 'questions')).filter((c) => c.includes('break-inside-avoid')).length).toBeGreaterThan(3)
  })

  it('keep each solution step whole, each answer with its prompt, and the Video line with the last step', () => {
    const html = sheet('chain-rule', 'solutions')
    expect(html).toMatch(/<ol role="list" class="[^"]*\*:break-inside-avoid[^"]*\*:print:pt-1\.5/)
    const video = [...html.matchAll(/<p class="([^"]*)">Video: /g)].map((m) => m[1].split(/\s+/))
    expect(video.length).toBeGreaterThan(3)
    for (const cls of video) expect(cls).toEqual(expect.arrayContaining(['break-before-avoid', 'break-inside-avoid']))
    expect(html).toMatch(/<div class="flex gap-2 text-lg leading-relaxed text-ink break-inside-avoid break-after-avoid">/)
    expect(html).toContain('<div class="space-y-2.5 break-inside-avoid">')
  })

  it('keep the working space whole and with its question', () => {
    const html = sheet('chain-rule', 'questions')
    expect(html).toMatch(/<div class="h-28 [^"]*break-inside-avoid break-before-avoid" aria-hidden="true">/)
  })

  it('keep the footer with the last question, never on a page of its own', () => {
    for (const variant of ['questions', 'solutions'] as const) {
      const footer = /<footer class="([^"]*)">/.exec(sheet('chain-rule', variant))?.[1].split(/\s+/)
      expect(footer, variant).toEqual(expect.arrayContaining(['break-before-avoid', 'break-inside-avoid']))
    }
  })

  it('print the video chapter titles with their powers raised, never as caret notation', () => {
    const labels: string[] = []
    for (const slug of ['natural-logarithm', 'the-number-e', 'power-rule', 'derivative-of-b-to-the-x']) {
      // a few sets each, so the chapters with powers in their titles come up
      for (const seed of [defaultSetNumber(loc(slug).lesson.id), 11111, 22222, 33333]) {
        const html = sheet(slug, 'solutions', seed)
        labels.push(...[...html.matchAll(/<p class="[^"]*">Video: ([\s\S]*?)<\/p>/g)].map((m) => m[1]))
      }
    }
    const raised = labels.filter((l) => l.includes('<sup>'))
    expect(raised.length, 'video lines with a power').toBeGreaterThan(0)
    expect(labels.filter((l) => strip(l).includes('^'))).toEqual([])
  })
})

describe('one answer rule per worksheet', () => {
  /** The rule printed in the sheet's header (the bold line above Name and Date). */
  const headerRule = (markup: string) => /<p class="mt-2 text-base font-semibold text-ink">([^<]*)<\/p>/.exec(markup)?.[1]

  it('a related rates sheet says once that a rounded answer counts, and its questions no longer repeat it', () => {
    for (const slug of ['related-rates-cartesian', 'related-rates-circles-spheres-squares', 'related-rates-similar-triangles']) {
      const html = sheet(slug, 'questions')
      expect(headerRule(html), slug).toBe(ROUNDED_INSTRUCTIONS)
      // it said "Give exact answers." above questions that each said they could be rounded
      expect(strip(html), slug).not.toContain(ROUND_PROMPT)
      expect(strip(html).match(/decimal places/g), slug).toHaveLength(1)
      // the solutions print the same questions
      expect(strip(sheet(slug, 'solutions')), slug).not.toContain(ROUND_PROMPT)
    }
  })

  it('any other sheet still asks for exact answers, and none of its questions mentions rounding', () => {
    for (const slug of ['chain-rule', 'the-number-e']) {
      const html = sheet(slug, 'questions')
      expect(headerRule(html), slug).toBe(TEST_INSTRUCTIONS)
      expect(strip(html), slug).not.toMatch(/\bround|\bdecimal/i)
    }
  })

  it('holds for every question of every sheet in the course: what the header says is true of each one', () => {
    const ready = lessons.filter((l) => l.status === 'ready' && l.practice)
    expect(ready.length).toBeGreaterThan(10)
    let rounded = 0
    for (const l of ready) {
      const where = loc(l.slug)
      for (const seed of [defaultSetNumber(l.id), 11111, 22222]) {
        const problems = worksheetEntries(where, seed).map((e) => e.problem)
        const rule = worksheetInstructions(problems)
        const printed = problems.flatMap((p) => [p.stem, ...p.parts.map((part) => part.prompt)]).map(paperText)
        const id = `${l.slug} set ${seed}`
        if (rule === TEST_INSTRUCTIONS) {
          expect(printed.filter((t) => /\bround|\bdecimal/i.test(t)), id).toEqual([])
          continue
        }
        rounded++
        expect(rule, id).toBe(ROUNDED_INSTRUCTIONS)
        expect(printed.filter((t) => /\bround|\bdecimal/i.test(t)), id).toEqual([])
        // every number asked for takes a two-decimal rounding (a choice or an expression cannot be rounded)
        for (const p of problems)
          for (const part of p.parts) {
            const a = part.answer
            if (a.kind === 'numeric' || a.kind === 'tuple' || a.kind === 'set') expect(a.tolerance ?? 0, `${id} ${part.prompt}`).toBeGreaterThanOrEqual(0.005)
          }
      }
    }
    // the related rates sheets
    expect(rounded).toBeGreaterThanOrEqual(9)
  })
})

describe('printed lesson notes', () => {
  const notes = (slug: string, variant: 'blank' | 'filled' = 'filled') => renderToStaticMarkup(createElement(NotesSheet, { loc: loc(slug), variant }))
  /** Each example box's label (its markup, without the video time beside it). */
  const exampleLabels = (markup: string) =>
    [...markup.matchAll(/<p class="flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-bold text-ink">([\s\S]*?)<\/p>/g)].map((m) =>
      m[1]
        .replace(/<span class="font-semibold text-muted">Video [^<]*<\/span>$/, '')
        .replace(/^<span>/, '')
        .replace(/<\/span>$/, ''),
    )

  it('label an example with its own title once, its maths in its own case (it printed "EXAMPLE: EXAMPLE 2: 3√X …")', () => {
    const labels = exampleLabels(notes('implicit-differentiation')).map(strip)
    expect(labels).toContain('Example 2: 3√x + 2/y = 4, the tangent at (1, 2)')
    expect(labels).toContain('Example 3: x²y + xy² = 5, find dy/dx')
    // only the word "Example" is in capitals
    for (const label of exampleLabels(notes('implicit-differentiation'))) expect(label.startsWith('<span class="uppercase tracking-[0.06em]">Example</span>')).toBe(true)
    expect(strip(exampleLabels(notes('related-rates-cartesian'))[0] ?? '')).toBe('Example: two cars')
  })

  it('never print "Example" twice in any example label of the course', () => {
    const all = lessons
      .filter((l) => l.status === 'ready' && (l.notesDoc?.length ?? 0) > 0)
      .flatMap((l) => exampleLabels(notes(l.slug)).map(strip))
    expect(all.length).toBeGreaterThan(20)
    expect(all.filter((l) => /example\W+example/i.test(l))).toEqual([])
  })

  it('raise the powers in the headings and goals, never print a caret', () => {
    const html = notes('the-number-e')
    const headings = [...html.matchAll(/<h2 [^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<span class="text-sm font-semibold text-muted">Video [^<]*<\/span>$/, ''))
    expect(headings.find((h) => strip(h).startsWith('Example 1:'))).toContain('<sup>8x</sup>')
    const goals = /<section aria-label="Learning goals"[\s\S]*?<\/section>/.exec(html)?.[0] ?? ''
    expect(goals).toContain('<sup>2x</sup>')
    expect(strip(goals)).not.toContain('^')
    expect(headings.filter((h) => strip(h).includes('^'))).toEqual([])
  })
})

describe('the unit package page', () => {
  const unitSlug = 'exponential-and-logarithmic-derivatives'
  const page = (kind: string) =>
    renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/print/unit/${unitSlug}?kind=${kind}`] },
        createElement(Routes, null, createElement(Route, { path: '/print/unit/:unitId', element: createElement(UnitPrintPage) })),
      ),
    )

  it('found the unit', () => {
    expect(courses.flatMap((c) => c.units).some((u) => u.slug === unitSlug)).toBe(true)
  })

  it('keeps its footer with the last lesson and raises the powers in its contents', () => {
    const html = page('notes')
    const footers = [...html.matchAll(/<footer class="([^"]*)">/g)].map((m) => m[1].split(/\s+/))
    expect(footers.length).toBeGreaterThan(0)
    expect(footers.at(-1)).toEqual(expect.arrayContaining(['break-before-avoid', 'break-inside-avoid']))
    const contents = /<table[\s\S]*?<\/table>/.exec(html)?.[0] ?? ''
    expect(contents).toContain('<sup>2x</sup>')
    expect(strip(contents)).not.toContain('^')
  })
})
