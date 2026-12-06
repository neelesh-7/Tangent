/**
 * The printables on paper (edge-print and wording-sweep, Dec 4):
 *  - a question is kept whole on a page only when it fits in half a page; a taller one breaks
 *    between its blocks (never inside a step), its "Video" line stays with its last step and the
 *    footer with the last question, so no page carries only a leftover line or the footer;
 *  - each question and part has a little padding at its top on paper, so a raised fraction never
 *    shows at the foot of the page before; so does each block of the printed notes that can start a
 *    page with maths (a check, a "Think about it", each paragraph of the text);
 *  - on paper the footer closes the last question (a copy, after its working space or Video line):
 *    from the sheet's level Chrome did not break back to the last part, so the footer printed alone
 *    (Dec 5); a unit workbook's own footer comes right after it; the notes' footer (a notes package's,
 *    a lesson's notes page's) closes their last block in the same way (Unit 3 notes, p25 of 25);
 *  - a check or a "Think about it" in the notes has a little padding at its foot on paper too, so a
 *    denominator at the foot of a page never prints a speck at the top of the next (Unit 2 notes, p4);
 *  - a stem stays with its first part only when the two fit in half a page: a student's work chained to
 *    "What mistake did the student make?" and its choices moved over whole, leaving a page with only
 *    the last step and the Video line (the cones solutions, set 72354, p5); a stem always keeps its graph;
 *  - a list of choices prints one to a row, and an answer in the Answers box takes the whole row, when
 *    a piece of its maths is too wide for half the page: it ran off the page and Chrome printed the
 *    whole Unit 1 workbook at about 92%;
 *  - a unit package's contents table fits on its cover page (a row went to page 2 alone);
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
import type { NotesBlock } from '../../content/types'
import { ROUND_PROMPT } from '../../content/mcv4u/skills/related-rates-common'
import type { FigureSpec, Problem } from '../../engine/types'
import { paths } from '../course/courseHelpers'
import { printBlocks, type NotesVariant } from '../lesson/notesText'
import { defaultSetNumber } from '../lesson/sheetSeed'
import { TEST_INSTRUCTIONS } from '../problem/ontario'
import UnitPrintPage from '../../pages/UnitPrintPage'
import NotesPrintPage from '../../pages/NotesPrintPage'
import { NotesSheet, PrintedBlock } from './NotesSheet'
import {
  choicesTwoAcross,
  figureHeight,
  fitsHalfWidth,
  HALF_WIDTH_EM,
  KEEP_WHOLE_PX,
  keepNotesBlockWhole,
  keepQuestionWhole,
  keepStemWithFirstPart,
  mathChars,
  PAGE_PX,
  questionPrintHeight,
  stemOpeningHeight,
  textHeight,
  widestPiece,
} from './printFit'
import { SolvedQuestion, WorksheetQuestion, WorksheetSheet, type WorksheetVariant } from './WorksheetSheet'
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
/** A spacing class's size in px (Tailwind: 4 px a step), e.g. "-ml-10" → 40. */
const spacingPx = (cls: string[], prefix: string) => {
  const hit = cls.map((c) => new RegExp(`^${prefix}-(\\d+(?:\\.\\d+)?)$`).exec(c)).find(Boolean)
  return hit ? Number(hit[1]) * 4 : NaN
}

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

  it('measures the widest piece of maths that cannot wrap (KaTeX breaks only after a top-level + or =)', () => {
    /** px at the choices' 18 px text: KaTeX sets its maths at 1.21 em */
    const px = (md: string) => widestPiece(md) * 18 * 1.21
    // the first principles choice that ran off the Unit 1 workbook's page: its limit and fraction, 325 px
    const wide = "$f'(x) = \\lim_{h \\to 0} \\frac{3x^{2} + 6xh + 3h^{2} - 2x - 2h - 5 - 3x^{2} + 2x + 5}{h}$"
    expect(px(wide)).toBeGreaterThan(300)
    expect(px(wide)).toBeLessThan(345)
    expect(fitsHalfWidth(wide)).toBe(false)
    // half the page holds about 263 px of it; the estimate runs up to 4.6% under what KaTeX prints in Chrome,
    // so a piece that counts as fitting stays in that room even at the largest error
    expect(HALF_WIDTH_EM * 18 * 1.21 * 1.046).toBeLessThanOrEqual(263)
    expect(HALF_WIDTH_EM * 18 * 1.21 * 1.046).toBeGreaterThan(255)
    // it counted at 12 em: 11.92 em estimated, 266 px printed, 3 px off the page from a right-hand column
    const edge = "$f'(x) = \\frac{6x^{2} + 12xh + 6h^{2} + 3x + 3h - 5 - 6x^{2} - 3x + 5}{h}$"
    expect(widestPiece(edge)).toBeCloseTo(11.92, 2)
    expect(fitsHalfWidth(edge)).toBe(false)
    // a long sum wraps after its operators, so only its widest term counts; in a bracket it cannot wrap
    const terms = 'x^{2} + 3x + 5 + 7x^{3} - 2x^{4} + 9x^{5} - 11x^{6} + 13x^{7} - 15x^{8}'
    expect(fitsHalfWidth(`$${terms}$`)).toBe(true)
    expect(fitsHalfWidth(`$\\left(${terms}\\right)$`)).toBe(false)
    // a fraction is as wide as its wider part, which inline maths sets at 70%
    expect(widestPiece('$\\frac{x^{2} + 1}{x}$')).toBeLessThan(widestPiece('$\\dfrac{x^{2} + 1}{x}$') * 0.75)
    expect(widestPiece('$\\frac{x^{2} + 1}{x}$')).toBeCloseTo(widestPiece('$\\frac{x}{x^{2} + 1}$'))
    // the quotient rule's long choices fit: they break after each = (the Unit 1 workbook printed them in place)
    expect(fitsHalfWidth('$h(x) = \\dfrac{5x + 1}{x^{2} + 5x + 1} = \\frac{5(x^{2} + 5x + 1) - (5x + 1)(2x + 5)}{(x^{2} + 5x + 1)^{2}}$')).toBe(true)
    // prose wraps between its words
    expect(fitsHalfWidth('They put the distances in before differentiating, so everything became a constant. Differentiate $a^{2} + b^{2} = c^{2}$ first.')).toBe(true)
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
    // the Video line ends the question body, in one block (with the footer's paper copy on the last question).
    // It must stay inside the question (body, row, item): from there Chrome takes the last step over with it,
    // even from a last part that began pages earlier (Two Cars, Dec 6); from outside the question it did not.
    const video =[...html.matchAll(/<div class="([^"]*)"><p class="[^"]*">Video: [\s\S]*?<\/p>(<div class="-ml-10 [^"]*">[\s\S]*?<\/footer><\/div>)?<\/div><\/div><\/div><\/div><\/li>/g)]
    expect(video.length).toBeGreaterThan(3)
    for (const m of video) expect(m[1].split(/\s+/)).toEqual(expect.arrayContaining(['break-before-avoid', 'break-inside-avoid']))
    expect(video.filter((m) => m[2]).length).toBeLessThanOrEqual(1)
    expect(html).toMatch(/<div class="flex gap-2 text-lg leading-relaxed text-ink break-inside-avoid break-after-avoid">/)
    expect(html).toContain('<div class="space-y-2.5 break-inside-avoid">')
  })

  it('keep the working space whole and with its question: inside the last part, which is never split', () => {
    for (const slug of ['chain-rule', 'related-rates-cartesian']) {
      const html = sheet(slug, 'questions')
      const items = [...html.matchAll(/<li class="[^"]*"><div class="flex gap-3">[\s\S]*?<\/li>/g)].map((m) => m[0])
      const withSpace = items.filter((li) => li.includes('h-28'))
      expect(withSpace.length, slug).toBeGreaterThan(2)
      for (const li of withSpace) {
        expect(li.match(/h-28/g), slug).toHaveLength(1)
        // the last part opens after the previous ones and holds the space
        const parts = [...li.matchAll(/<div class="(space-y-3[^"]*)">/g)]
        const last = parts.at(-1)
        expect(last?.[1].split(/\s+/), slug).toContain('break-inside-avoid')
        expect(li.indexOf('h-28'), slug).toBeGreaterThan(last?.index ?? Infinity)
        // the same 16 px gap as before over the part's 12 px spacing; on the last question the footer's paper copy
        // follows it in the same box, so the part's spacing on screen is unchanged
        expect(li, slug).toMatch(/<div class="mt-4"><div class="h-28 rounded-lg border border-dashed border-line-strong" aria-hidden="true"><\/div>(<div class="-ml-10 [\s\S]*?<\/footer><\/div>)?<\/div><\/div><\/div><\/div><\/div><\/li>$/)
      }
    }
  })

  it('keep the footer with the last question, never on a page of its own: on paper it closes the last question', () => {
    // From the sheet's level Chrome did not break back to the last part to keep the footer with it, so the
    // footer printed alone (Unit 2 workbook p21 and p28; Two Cars and the cones, p7 of 7). Inside the
    // question it does: the footer's copy comes after the working space (or the Video line).
    for (const slug of ['related-rates-cartesian', 'related-rates-similar-triangles', 'related-rates-circles-spheres-squares', 'chain-rule']) {
      for (const variant of ['questions', 'solutions'] as const) {
        const html = sheet(slug, variant)
        const id = `${slug} ${variant}`
        // the copy ends the last question (inside its last part, or with its Video line); the screen footer ends the sheet
        const m = /<div class="([^"]*)">(<footer class="[^"]*">(?:(?!<\/footer>)[\s\S])*<\/footer>)<\/div>(?:<\/div>){4,5}<\/li><\/ol><\/section><footer class="([^"]*)">([\s\S]*?)<\/footer><\/article>$/.exec(html)
        expect(m, id).not.toBeNull()
        const [, wrap = '', paper = '', screen = '', screenText = ''] = m ?? []
        if (variant === 'questions') {
          // in the last part (never split), after its answer line and working space
          const lastLi = html.slice([...html.matchAll(/<li class="[^"]*"><div class="flex gap-3">/g)].at(-1)?.index ?? 0)
          const lastPart = [...lastLi.matchAll(/<div class="(space-y-3[^"]*)">/g)].at(-1)
          expect(lastPart?.[1].split(/\s+/), id).toContain('break-inside-avoid')
          expect(lastLi.indexOf('<div class="-ml-10'), id).toBeGreaterThan(lastPart?.index ?? Infinity)
        } else {
          // in one block with the Video line, kept with the last step
          expect(html, id).toMatch(/<div class="break-before-avoid break-inside-avoid">(<p class="[^"]*">Video: (?:(?!<\/p>)[\s\S])*<\/p>)?<div class="-ml-10 /)
        }
        expect(wrap.split(/\s+/), id).toEqual(expect.arrayContaining(['hidden', 'print:block', 'break-before-avoid', 'break-inside-avoid']))
        expect(screen.split(/\s+/), id).toContain('print:hidden')
        expect(strip(paper), id).toBe(strip(screenText))
        expect(strip(paper), id).toMatch(/Reprint this exact (sheet|page)/)
        // only one copy, and nothing else hidden on screen
        expect(html.match(/print:block/g), id).toHaveLength(1)
        // it backs out of the number column to the sheet's left edge (the number's width and the gap)
        const row = /<li class="[^"]*"><div class="([^"]*)"><span class="([^"]*)">/.exec(html)
        expect(spacingPx(wrap.split(/\s+/), '-ml'), id).toBe(spacingPx(row?.[2].split(/\s+/) ?? [], 'w') + spacingPx(row?.[1].split(/\s+/) ?? [], 'gap'))
      }
    }
  })

  it('print no footer, on screen or on paper, when the sheet asks for none', () => {
    const html = renderToStaticMarkup(createElement(WorksheetSheet, { loc: loc('chain-rule'), seed: 11111, variant: 'questions', footer: false }))
    expect(html).not.toContain('<footer')
    expect(html).not.toContain('print:block')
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

  it('keep a stem with its first part only when the two fit in half a page (the cones solutions, set 72354: p5 held only a step and the Video line)', () => {
    const stems = (markup: string) => [...markup.matchAll(/<div class="(flex items-start gap-3 break-inside-avoid[^"]*)">/g)].map((m) => m[1].split(/\s+/))
    /** each question's first part, after its stem */
    const firstParts = (markup: string) =>
      [...markup.matchAll(/<div class="flex items-start gap-3 break-inside-avoid[^"]*">[\s\S]*?<div class="(space-y-3[^"]*)">/g)].map((m) => m[1].split(/\s+/))
    let parted = 0
    for (const [slug, seed] of [
      ['related-rates-similar-triangles', 72354],
      ['product-rule', defaultSetNumber(loc('product-rule').lesson.id)],
      ['chain-rule', defaultSetNumber(loc('chain-rule').lesson.id)],
    ] as const) {
      const entries = worksheetEntries(loc(slug), seed)
      for (const variant of ['questions', 'solutions'] as const) {
        const html = sheet(slug, variant, seed)
        const found = stems(html)
        const first = firstParts(html)
        const id = `${slug} ${seed} ${variant}`
        expect(found, id).toHaveLength(entries.length)
        expect(first, id).toHaveLength(entries.length)
        entries.forEach(({ problem }, i) => {
          const kept = keepStemWithFirstPart(problem, variant)
          // a stem with a graph stays with it (the test below)
          expect(found[i]?.includes('break-after-avoid'), `${id} question ${i + 1}`).toBe(kept || problem.figure !== undefined)
          // a first part that can start a page has the print padding at its top, as the later parts have
          expect(first[i]?.includes('print:pt-2'), `${id} question ${i + 1}`).toBe(!kept)
          // never inside the stem
          expect(found[i], `${id} question ${i + 1}`).toContain('break-inside-avoid')
          // a question kept whole keeps its stem with its first part, of course
          if (keepQuestionWhole(problem, variant)) expect(kept, `${id} question ${i + 1}`).toBe(true)
          expect(stemOpeningHeight(problem, variant)).toBeLessThanOrEqual(questionPrintHeight(problem, variant))
          if (!kept) parted++
        })
      }
    }
    expect(parted).toBeGreaterThan(2)
    // Q3 of the cones set 72354: a student's work, then "What mistake did the student make?" with its choices.
    // Chained, they came to most of a page and moved over whole from under a leftover solution step.
    const q3 = worksheetEntries(loc('related-rates-similar-triangles'), 72354)[2]?.problem
    expect(q3?.parts[0]?.answer.kind).toBe('choice')
    expect(stemOpeningHeight(q3 as Problem, 'solutions')).toBeGreaterThan(KEEP_WHOLE_PX)
    expect(keepStemWithFirstPart(q3 as Problem, 'solutions')).toBe(false)
    // short stems still keep their first part with them
    expect(stems(sheet('chain-rule', 'questions')).filter((c) => c.includes('break-after-avoid')).length).toBeGreaterThan(5)
  })

  it('keep a stem with its graph, so when the opening may part from its first part the break falls after the graph', () => {
    const graph: FigureSpec = { kind: 'graph', functions: [], xRange: [-5, 5], yRange: [-5, 5] }
    const tall: Problem = {
      skillId: 's',
      seed: 1,
      difficulty: 1,
      stem: 'The graph shows the height of a ball, in metres, from the moment it is thrown until it lands. '.repeat(4).trim(),
      figure: graph,
      parts: [{ id: 'a', prompt: 'When is the ball at its highest?', answer: { kind: 'numeric', value: 2 } as never, misconceptions: [], steps: [] }],
      estSeconds: 60,
    }
    const short: Problem = { ...tall, stem: 'The graph shows a height.', figure: { ...graph, xRange: [-10, 10], yRange: [0, 1] } }
    const question = (problem: Problem, variant: WorksheetVariant) =>
      renderToStaticMarkup(createElement(variant === 'questions' ? WorksheetQuestion : SolvedQuestion, { number: 1, problem }))
    const classes = (html: string, re: RegExp) => re.exec(html)?.[1]?.split(/\s+/) ?? []
    for (const variant of ['questions', 'solutions'] as const) {
      expect(keepStemWithFirstPart(tall, variant), variant).toBe(false)
      expect(keepStemWithFirstPart(short, variant), variant).toBe(true)
      for (const problem of [tall, short]) {
        const html = question(problem, variant)
        const kept = keepStemWithFirstPart(problem, variant)
        const id = `${variant} ${kept ? 'kept' : 'parted'}`
        // the stem keeps its graph either way; the graph keeps the first part only when the stem would
        expect(classes(html, /<div class="(flex items-start gap-3 break-inside-avoid[^"]*)">/), id).toContain('break-after-avoid')
        const figure = classes(html, /<figure class="([^"]*)">/)
        expect(figure, id).toContain('break-inside-avoid')
        expect(figure.includes('break-after-avoid'), id).toBe(kept)
        // a first part that can start a page has the print padding at its top
        expect(classes(html, /<\/figure><div class="(space-y-3[^"]*)">/).includes('print:pt-2'), id).toBe(!kept)
      }
    }
  })

  it('print the choices one to a row, and an answer across the Answers box, when their maths is too wide for half the page (the Unit 1 workbook printed at about 92%)', () => {
    const slug = 'derivative-from-first-principles'
    const where = loc(slug)
    let wide = 0
    // the Unit 1 workbook's set and the lesson's own
    for (const seed of [defaultSetNumber(where.unit.id), defaultSetNumber(where.lesson.id)]) {
      const parts = worksheetEntries(where, seed).flatMap(({ problem }) => problem.parts)
      const choiceParts = parts.filter((p) => p.answer.kind === 'choice')
      for (const variant of ['questions', 'solutions'] as const) {
        const id = `${slug} ${seed} ${variant}`
        const lists = [...sheet(slug, variant, seed).matchAll(/<ol class="(grid grid-cols-\[minmax\(0,1fr\)\] gap-x-8 gap-y-2 text-lg [^"]*)">/g)].map((m) => m[1].split(/\s+/))
        expect(lists, id).toHaveLength(choiceParts.length)
        choiceParts.forEach((part, k) => {
          // the screen keeps two to a row from 640 px; paper takes one when a choice is too wide for half of it
          expect(lists[k], `${id} list ${k + 1}`).toContain('sm:grid-cols-2')
          expect(lists[k]?.includes('print:grid-cols-[minmax(0,1fr)]'), `${id} list ${k + 1}`).toBe(!choicesTwoAcross(part))
        })
      }
      // Q8's limit and fraction
      const lone = choiceParts.filter((p) => !choicesTwoAcross(p))
      expect(lone.length, `${slug} ${seed}`).toBeGreaterThan(0)
      wide += lone.length
      // the Answers box: Q8's answer is that fraction, across both columns on paper
      const box = /<section aria-labelledby="[^"]*-answers"[^>]*>([\s\S]*?)<\/section>/.exec(sheet(slug, 'solutions', seed))?.[1] ?? ''
      const items = [...box.matchAll(/<li class="([^"]*)">/g)].map((m) => m[1].split(/\s+/))
      expect(items, `${slug} ${seed}`).toHaveLength(worksheetEntries(where, seed).length)
      expect(items.filter((c) => c.includes('print:col-span-2')).length, `${slug} ${seed}`).toBeGreaterThan(0)
      for (const c of items) expect(c, `${slug} ${seed}`).toEqual(expect.arrayContaining(['flex', 'gap-2', 'break-inside-avoid']))
    }
    expect(wide).toBeGreaterThan(1)
    // a sheet with no wide maths keeps every list two to a row and every answer in its column
    for (const variant of ['questions', 'solutions'] as const) expect(sheet('chain-rule', variant)).not.toMatch(/print:grid-cols-\[minmax|print:col-span-2/)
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

  it('pad the top of each block that can start a page with maths on paper (a tick of the next page’s power printed at the foot of p4)', () => {
    for (const [slug, variant] of [
      ['related-rates-cartesian', 'blank'],
      ['implicit-differentiation', 'filled'],
    ] as const) {
      const html = notes(slug, variant)
      const id = `${slug} ${variant}`
      // the checks and the "Think about it" prompts
      const starts = [...html.matchAll(/<div class="([^"]*)"><p class="leading-relaxed text-ink"><span class="font-bold">(Check|Think about it)/g)]
      expect(starts.filter((m) => m[2] === 'Check').length, id).toBeGreaterThan(2)
      expect(starts.filter((m) => m[2] === 'Think about it').length, id).toBeGreaterThan(0)
      // and at their foot: a denominator on the last line reached the page's foot and printed a speck overleaf (Unit 2 notes, p4)
      for (const m of starts) expect(m[1].split(/\s+/), `${id}: ${m[2]}`).toEqual(expect.arrayContaining(['break-inside-avoid', 'print:pt-1', 'print:pb-1']))
      // each paragraph of the text
      const texts = [...html.matchAll(/<div class="(tg-mathtext space-y-3 text-\[1\.02rem\] [^"]*)">/g)].map((m) => m[1].split(/\s+/))
      expect(texts.length, id).toBeGreaterThan(3)
      for (const cls of texts) expect(cls, id).toContain('*:print:pt-1')
    }
  })

  it('close their last block with the footer’s copy on paper, in one box with it (a notes package’s footer printed alone, p25 of 25)', () => {
    const copy = '<div class="hidden print:block break-before-avoid break-inside-avoid"><footer class="tg-test-footer">Footer</footer></div>'
    /**
     * The sheet with a footer, its last block, and how the sheet should end: that block (whatever it is)
     * and the copy in one box, kept whole when the block is kept whole, otherwise plain, so the copy's
     * break-before keeps it with the block's last lines.
     */
    const closing = (where: LessonLocation, variant: NotesVariant) => {
      const html = renderToStaticMarkup(createElement(NotesSheet, { loc: where, variant, paperAfter: createElement('footer', { className: 'tg-test-footer' }, 'Footer') }))
      const last = printBlocks(where.lesson.notesDoc ?? [], where.lesson.video?.chapters, variant).at(-1)
      if (!last) throw new Error(`no notes in ${where.lesson.slug}`)
      const block = renderToStaticMarkup(createElement(PrintedBlock, { block: last, variant, sectionLevel: 2 }))
      const box = keepNotesBlockWhole(last) ? '<div class="break-inside-avoid">' : '<div>'
      return { html, last, end: `${box}${block}${copy}</div></div></article>` }
    }
    const ready = lessons.filter((l) => l.status === 'ready' && (l.notesDoc?.length ?? 0) > 0)
    expect(ready.length).toBeGreaterThan(10)
    for (const l of ready)
      for (const variant of ['blank', 'filled'] as const) {
        const { html, last, end } = closing(loc(l.slug), variant)
        const id = `${l.slug} ${variant}, ending with a ${last.kind}`
        // the copy is the only thing hidden on screen
        expect(html.match(/print:block/g), id).toHaveLength(1)
        expect(html.endsWith(end), id).toBe(true)
      }
    // any last block: one that is kept whole puts the box whole, one that may break (the text, a long
    // filled-in example) leaves it plain
    const where = loc('chain-rule')
    const longExample: NotesBlock = {
      id: 'tail',
      kind: 'example',
      title: 'Example 9: a long one',
      prompt: 'Differentiate $y = (x^{2} + 1)^{9}$.',
      steps: Array.from({ length: 8 }, (_, i) => ({ math: `y_{${i}} = ${i}x`, why: 'One more step.' })),
      answer: '18x(x^{2} + 1)^{8}',
    }
    const textTail: NotesBlock = { id: 'tail', kind: 'text', md: 'The last words of the notes.' }
    const tails: [NotesBlock, NotesVariant, boolean][] = [
      [textTail, 'filled', false],
      [longExample, 'filled', false],
      // blank, it leaves working space instead of its steps, and is kept whole
      [longExample, 'blank', true],
      [{ id: 'tail', kind: 'rule', title: 'The chain rule', md: "$$[f(g(x))]' = f'(g(x))\\cdot g'(x)$$" }, 'filled', true],
      [{ id: 'tail', kind: 'remember', md: 'Multiply by the derivative of the inside.' }, 'blank', true],
    ]
    for (const [tail, variant, whole] of tails) {
      const notesDoc = [...(where.lesson.notesDoc ?? []), tail]
      const { html, last, end } = closing({ ...where, lesson: { ...where.lesson, notesDoc } }, variant)
      const id = `${tail.kind} ${variant}`
      expect(last.kind, id).toBe(tail.kind)
      expect(keepNotesBlockWhole(last), id).toBe(whole)
      expect(html.match(/print:block/g), id).toHaveLength(1)
      expect(html.endsWith(end), id).toBe(true)
    }
    // the text's box, as it prints
    expect(closing({ ...where, lesson: { ...where.lesson, notesDoc: [...(where.lesson.notesDoc ?? []), textTail] } }, 'filled').html).toMatch(
      /<div><div class="tg-mathtext [^"]*"><p>The last words of the notes\.<\/p><\/div><div class="hidden print:block break-before-avoid break-inside-avoid"><footer class="tg-test-footer">Footer<\/footer><\/div><\/div><\/div><\/article>$/,
    )
    // no copy without a footer
    expect(notes('chain-rule')).not.toContain('print:block')
  })

  it('print a lesson’s notes page footer with the last block, and on screen after the notes', () => {
    const lesson = lessons.find((l) => l.slug === 'related-rates-cartesian')
    expect(lesson).toBeDefined()
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [paths.notesPrint(lesson?.id ?? '', 'blank')] },
        createElement(Routes, null, createElement(Route, { path: '/print/notes/:lessonId', element: createElement(NotesPrintPage) })),
      ),
    )
    const footers = [...html.matchAll(/<footer class="([^"]*)">([\s\S]*?)<\/footer>/g)]
    expect(footers).toHaveLength(2)
    const [copy, screen] = footers
    // the copy in the last block's box; the one after the notes is the screen's
    expect(html.indexOf('<div class="hidden print:block break-before-avoid break-inside-avoid"><footer ')).toBeGreaterThan(-1)
    expect(copy?.[1]?.split(/\s+/)).not.toContain('print:hidden')
    expect(screen?.[1]?.split(/\s+/)).toContain('print:hidden')
    expect(strip(copy?.[2] ?? '')).toBe(strip(screen?.[2] ?? ''))
    expect(strip(copy?.[2] ?? '')).toMatch(/^L\d+\.\d+ .* · Notes \(blank\) · /)
    expect(html.match(/print:block/g)).toHaveLength(1)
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

  it('closes a notes package with its footer in the last lesson’s last block on paper, and raises the powers in its contents', () => {
    for (const kind of ['notes', 'notes-filled'] as const) {
      const html = page(kind)
      // the copy closes the last lesson's last block, in one box with it (it printed alone on p25 of 25)
      const copy = /<div class="break-inside-avoid"><div class="[^"]*"><p class="leading-relaxed text-ink">(?:(?!<div class="(?:break-inside-avoid|hidden))[\s\S])*<div class="hidden print:block break-before-avoid break-inside-avoid">(<footer class="[^"]*">[\s\S]*?<\/footer>)<\/div><\/div><\/div><\/article><\/div>/.exec(html)
      expect(copy, kind).not.toBeNull()
      // on screen the package keeps its footer after the last lesson; on paper that one is hidden
      const unitFooters = [...html.matchAll(/<footer class="([^"]*)">([\s\S]*?)<\/footer>/g)].filter((m) => strip(m[2] ?? '').startsWith('Unit '))
      expect(unitFooters.map((m) => m[1]?.split(/\s+/).includes('print:hidden')), kind).toEqual([false, true])
      expect(strip(unitFooters[0]?.[2] ?? ''), kind).toBe(strip(unitFooters[1]?.[2] ?? ''))
      expect(strip(unitFooters[0]?.[2] ?? ''), kind).toMatch(/^Unit 3: [\s\S]* · Notes package( \(filled in\))? · /)
      // only one copy, only in the last lesson
      expect(html.match(/print:block/g), kind).toHaveLength(1)
      expect(html.lastIndexOf('<article ')).toBeLessThan(html.indexOf('print:block'))
    }
    const html = page('notes')
    const contents = /<table[\s\S]*?<\/table>/.exec(html)?.[0] ?? ''
    expect(contents).toContain('<sup>2x</sup>')
    expect(strip(contents)).not.toContain('^')
  })

  it('prints a workbook’s own footer right after its last sheet’s footer, inside the last question on paper', () => {
    for (const kind of ['workbook', 'workbook-solutions'] as const) {
      const html = page(kind)
      // each sheet's paper copy of its footer closes its last question; only the last one carries the unit's
      const copies = [...html.matchAll(/<div class="-ml-10 hidden print:block[^"]*">([\s\S]*?)<\/div><\/div><\/div><\/li>/g)].map((m) => strip(m[1] ?? ''))
      expect(copies.length, kind).toBe(html.match(/<article /g)?.length)
      expect(copies.slice(0, -1).filter((c) => /Unit \d+: /.test(c)), kind).toEqual([])
      expect(copies.at(-1), kind).toMatch(/^(Worksheet set|Solutions for worksheet set) \d+ ·[\s\S]*Unit 3: [\s\S]* · set \d+ · /)
      // on screen the package keeps its footer after the last lesson; on paper that one is hidden
      const unitFooters = [...html.matchAll(/<footer class="([^"]*)">([\s\S]*?)<\/footer>/g)].filter((m) => strip(m[2] ?? '').startsWith('Unit '))
      expect(unitFooters.map((m) => m[1]?.split(/\s+/).includes('print:hidden')), kind).toEqual([false, true])
    }
  })

  it('fits the whole contents table on the cover page on paper (its last row went to page 2 alone, the rest of that page blank)', () => {
    // print only: the screen keeps its spacing; checked by printing every package of Units 1 to 3 (Dec 6)
    const cls = (s: string) => s.split(/\s+/)
    for (const kind of ['notes', 'workbook-solutions'] as const) {
      const cover = /<section aria-labelledby="unit-cover-title" class="break-after-page">([\s\S]*?)<\/section>/.exec(page(kind))?.[1] ?? ''
      expect(cover, kind).toContain('Contents')
      expect(cls(/<h2 class="([^"]*)">Contents<\/h2>/.exec(cover)?.[1] ?? ''), kind).toEqual(expect.arrayContaining(['mt-8', 'print:mt-5']))
      const head = [...cover.matchAll(/<th scope="col" class="([^"]*)"/g)].map((m) => cls(m[1]))
      expect(head, kind).toHaveLength(3)
      for (const c of head) expect(c, kind).toEqual(expect.arrayContaining(['py-1.5', 'print:py-1']))
      const rows = [...cover.matchAll(/<tr class="[^"]*break-inside-avoid"><td class="([^"]*)">[\s\S]*?<\/td><td class="([^"]*)">[\s\S]*?<\/td><td class="([^"]*)">/g)]
      expect(rows.length, kind).toBeGreaterThan(2)
      for (const [, lesson, subject, goals] of rows) {
        for (const c of [lesson, subject, goals]) expect(cls(c ?? ''), kind).toEqual(expect.arrayContaining(['py-2', 'print:py-1']))
        // the goals a little smaller on paper (the screen keeps the table's text-sm)
        expect(cls(goals ?? ''), kind).toEqual(expect.arrayContaining(['print:text-[0.8125rem]', 'print:leading-[1.35]']))
      }
    }
    // the workbook's set box and the summary above it
    const cover = /<section aria-labelledby="unit-cover-title"[^>]*>([\s\S]*?)<\/section>/.exec(page('workbook'))?.[1] ?? ''
    expect(cls(/<p class="([^"]*)"><strong class="font-bold">Set /.exec(cover)?.[1] ?? '')).toEqual(expect.arrayContaining(['mt-5', 'py-2.5', 'print:mt-4', 'print:py-1.5']))
    expect(cover).toMatch(/class="[^"]*mt-4 [^"]*print:mt-3[^"]*"/)
  })
})
