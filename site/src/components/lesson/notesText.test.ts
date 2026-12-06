import { describe, expect, it } from 'vitest'
import type { NotesBlock } from '../../content/types'
import { firstPrinciples } from '../../content/mcv4u/lessons/first-principles'
import { powerRule } from '../../content/mcv4u/lessons/power-rule'
import { quotientRule } from '../../content/mcv4u/lessons/quotient-rule'
import {
  BLANK_TOKEN,
  blankLine,
  blankOut,
  blankWords,
  exampleTitle,
  exampleTitleTail,
  fillIn,
  findBlanks,
  groupBySection,
  markBlanks,
  notesMeta,
  notesStats,
  printBlocks,
  workLinesFor,
  type PrintBlock,
} from './notesText'

describe('fill-in blanks', () => {
  const md = 'Today we use the [[power rule]] on $x^{n}$, and a [[constant]] goes to $0$.'

  it('finds blanks in order', () => {
    expect(blankWords(md)).toEqual(['power rule', 'constant'])
  })

  it('filled: shows the word', () => {
    expect(fillIn(md)).toBe('Today we use the power rule on $x^{n}$, and a constant goes to $0$.')
  })

  it('blank: turns each blank into a line with room to write', () => {
    expect(blankOut(md)).toBe(`Today we use the ${'_'.repeat(14)} on $x^{n}$, and a ${'_'.repeat(12)} goes to $0$.`)
    expect(blankLine('x')).toBe('_'.repeat(8))
    expect(blankLine('a very long phrase indeed')).toBe('_'.repeat(20))
  })

  it('never touches maths, escaped dollars or broken brackets', () => {
    expect(findBlanks('$[[a]]$ and $$[[b]]$$ but [[c]]')).toEqual([{ start: 26, end: 31, word: 'c' }])
    expect(blankWords('costs \\$5 then [[d]] then $x$ [[e]]')).toEqual(['d', 'e'])
    expect(blankWords('no close [[here and [[ ]] and [[a\nb]]')).toEqual([])
    expect(fillIn('nothing to do')).toBe('nothing to do')
  })

  it('marks blanks with tokens the markdown parser leaves alone', () => {
    const marked = markBlanks(md)
    expect(marked.words).toEqual(['power rule', 'constant'])
    expect(marked.md.includes('[[')).toBe(false)
    expect([...marked.md.matchAll(BLANK_TOKEN)].map((m) => Number(m[1]))).toEqual([0, 1])
    expect(marked.md.replace(BLANK_TOKEN, '')).toBe('Today we use the  on $x^{n}$, and a  goes to $0$.')
  })
})

const doc: NotesBlock[] = [
  { id: 's1', kind: 'section', title: 'Example 1: f(x) = x²', chapter: 1 },
  { id: 't1', kind: 'text', md: 'Use the [[power rule]].' },
  { id: 'r1', kind: 'rule', title: 'The power rule', md: "$f'(x) = nx^{n-1}$" },
  { id: 'm1', kind: 'remember', md: 'Constants go to $0$.' },
  {
    id: 'e1',
    kind: 'example',
    title: 'Example 1: f(x) = x²',
    prompt: "Find $f'(x)$ for $f(x) = x^{2}$.",
    t: 12,
    steps: [
      { math: "f'(x) = 2x^{2-1}", why: 'Bring the 2 down.' },
      { math: "\\therefore f'(x) = 2x", why: 'Simplify.' },
    ],
    answer: "f'(x) = 2x",
  },
  {
    id: 'c1',
    kind: 'check',
    prompt: 'What is the derivative of $x^{3}$?',
    choices: [
      { id: 'a', label: '$x^{2}$', correct: false, why: 'Not quite. Bring the 3 down.' },
      { id: 'b', label: '$3x^{2}$', correct: true, why: 'Right: bring the 3 down and subtract 1.' },
      { id: 'c', label: '$3x^{3}$', correct: false, why: 'Not quite. Subtract 1 from the power.' },
    ],
  },
  { id: 's2', kind: 'section', title: 'Example 2', chapter: 2 },
  { id: 'e2', kind: 'example', title: 'Example 2: y = 5', prompt: 'Find $y\'$.', steps: [{ math: "\\therefore y' = 0", why: 'A constant.' }], answer: "y' = 0" },
  { id: 'p1', kind: 'ponder', prompt: 'Why does a constant go to $0$?', reveal: 'It has no $x$ in it.' },
  { id: 'c2', kind: 'check', prompt: 'Pick one.', choices: [{ id: 'x', label: 'Yes', correct: true, why: 'Right.' }, { id: 'y', label: 'No', correct: false, why: 'Not quite.' }, { id: 'z', label: 'Maybe', correct: false, why: 'Not quite.' }] },
]
const chapters = [
  { t: 0, title: 'Intro' },
  { t: 8.3, title: 'Example 1: f(x) = x²' },
  { t: 146.2, title: 'Example 2' },
]

const byId = (blocks: PrintBlock[], id: string) => blocks.find((b) => b.id === id)

describe('printBlocks', () => {
  it('blank notes keep the prompts but hide every answer', () => {
    const blank = printBlocks(doc, chapters, 'blank')
    expect(blank.map((b) => b.id)).toEqual(doc.map((b) => b.id))
    const e1 = byId(blank, 'e1')
    expect(e1).toMatchObject({ kind: 'example', prompt: "Find $f'(x)$ for $f(x) = x^{2}$.", steps: null, answer: null, t: 12, workLines: 4 })
    const c1 = byId(blank, 'c1')
    expect(c1).toMatchObject({ kind: 'check', number: 1, answer: null })
    if (c1?.kind === 'check') {
      expect(c1.choices.map((c) => c.letter)).toEqual(['A', 'B', 'C'])
      expect(c1.choices.every((c) => !c.correct && c.why === null)).toBe(true)
    }
    expect(byId(blank, 'p1')).toMatchObject({ kind: 'ponder', reveal: null, lines: 3 })
    // the text keeps its [[blanks]]: the renderer draws them as lines
    expect(byId(blank, 't1')).toMatchObject({ kind: 'text', md: 'Use the [[power rule]].' })
  })

  it('filled notes show everything', () => {
    const filled = printBlocks(doc, chapters, 'filled')
    const e1 = byId(filled, 'e1')
    expect(e1?.kind === 'example' && e1.steps?.length).toBe(2)
    expect(e1).toMatchObject({ answer: "f'(x) = 2x" })
    expect(byId(filled, 'c1')).toMatchObject({ answer: 'B' })
    const c1 = byId(filled, 'c1')
    if (c1?.kind === 'check') expect(c1.choices.filter((c) => c.correct).map((c) => [c.letter, c.why])).toEqual([['B', 'Right: bring the 3 down and subtract 1.']])
    expect(byId(filled, 'c2')).toMatchObject({ number: 2, answer: 'A' })
    expect(byId(filled, 'p1')).toMatchObject({ reveal: 'It has no $x$ in it.' })
  })

  it('times sections from their video chapter and drops example titles that repeat the section', () => {
    const blocks = printBlocks(doc, chapters, 'filled')
    expect(byId(blocks, 's1')).toMatchObject({ t: 8.3 })
    expect(byId(blocks, 's2')).toMatchObject({ t: 146.2 })
    expect(byId(blocks, 'e1')).toMatchObject({ title: null })
    expect(byId(blocks, 'e2')).toMatchObject({ title: 'Example 2: y = 5', t: null })
    expect(printBlocks(doc, undefined, 'blank').find((b) => b.kind === 'section')).toMatchObject({ t: null })
  })

  it('leaves two ruled lines per step of working space, 4 to 18', () => {
    expect(workLinesFor(1)).toBe(4)
    expect(workLinesFor(5)).toBe(10)
    expect(workLinesFor(11)).toBe(18)
  })
})

describe('structure and stats', () => {
  it('groups blocks under their section headings', () => {
    const groups = groupBySection([{ id: 'x', kind: 'text', md: 'before' }, ...doc])
    expect(groups.map((g) => g.section?.id ?? null)).toEqual([null, 's1', 's2'])
    expect(groups[1].blocks.map((b) => b.id)).toEqual(['t1', 'r1', 'm1', 'e1', 'c1'])
  })

  it('counts reading time from the words a reader sees', () => {
    const stats = notesStats(doc)
    expect(stats).toMatchObject({ sections: 2, examples: 2, checks: 2, blanks: 1, minutes: 1 })
    expect(notesMeta(stats)).toBe('1 min read · 2 worked examples · 2 checks')
    expect(notesMeta({ ...stats, examples: 1, checks: 1, minutes: 6 })).toBe('6 min read · 1 worked example · 1 check')
  })

  it('example titles', () => {
    const e2 = doc[7] as Extract<NotesBlock, { kind: 'example' }>
    expect(exampleTitle(e2, null)).toBe('Example 2: y = 5')
  })

  it('follow the word "Example" in a label without repeating it (it printed "Example: Example 2: …")', () => {
    // the printed label is "Example" + this, the spoken one "Worked example" + this
    expect(exampleTitleTail('Example 2: 3√x + 2/y = 4, the tangent at (1, 2)')).toBe(' 2: 3√x + 2/y = 4, the tangent at (1, 2)')
    expect(exampleTitleTail('Example: two cars')).toBe(': two cars')
    expect(exampleTitleTail('Example 2 with the power case')).toBe(' 2 with the power case')
    expect(exampleTitleTail('example 3: lower case')).toBe(' 3: lower case')
    // a title without the word, or one that only starts with its letters, keeps all of it
    expect(exampleTitleTail('Two cars')).toBe(': Two cars')
    expect(exampleTitleTail('Examples of rates')).toBe(': Examples of rates')
    expect(exampleTitleTail(null)).toBe('')
    expect(exampleTitleTail('  ')).toBe('')
    expect(`Worked example${exampleTitleTail('Example: the conical tank, way 1')}`).toBe('Worked example: the conical tank, way 1')
  })
})

describe('the recorded lessons’ notes', () => {
  for (const lesson of [firstPrinciples, powerRule, quotientRule]) {
    const notes = lesson.notesDoc ?? []
    it(`${lesson.title}: the blank copy hides every answer, the filled copy shows them`, () => {
      const blank = printBlocks(notes, lesson.video?.chapters, 'blank')
      const filled = printBlocks(notes, lesson.video?.chapters, 'filled')
      expect(blank.length).toBe(notes.length)
      expect(filled.length).toBe(notes.length)
      for (const b of blank) {
        if (b.kind === 'example') expect([b.steps, b.answer]).toEqual([null, null])
        if (b.kind === 'check') expect(b.answer).toBeNull()
        if (b.kind === 'ponder') expect(b.reveal).toBeNull()
        if (b.kind === 'section') expect(b.t).not.toBeNull()
      }
      for (const b of filled) {
        if (b.kind === 'example') expect(b.steps?.length ?? 0).toBeGreaterThan(1)
        if (b.kind === 'check') expect(b.answer).toMatch(/^[A-D]$/)
        if (b.kind === 'ponder') expect(b.reveal).toBeTruthy()
      }
      // every blank prints as a line on the blank copy and as its word on the filled copy
      const texts = notes.filter((b) => b.kind === 'text').map((b) => (b.kind === 'text' ? b.md : ''))
      const words = texts.flatMap(blankWords)
      expect(words.length).toBeGreaterThanOrEqual(2)
      for (const md of texts) {
        expect(blankOut(md).includes('[[')).toBe(false)
        expect(fillIn(md).includes('[[')).toBe(false)
        for (const w of blankWords(md)) expect(fillIn(md)).toContain(w)
      }
      const stats = notesStats(notes)
      expect(stats.minutes).toBeGreaterThanOrEqual(1)
      expect(stats.minutes).toBeLessThanOrEqual(6)
      expect(stats.sections).toBe(lesson.video?.chapters.length)
    })
  }
})
