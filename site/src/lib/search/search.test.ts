import { describe, expect, it } from 'vitest'
import type { Course } from '../../content/types'
import { buildSearchIndex, groupHits, highlight, searchDocs } from './index'
import { fold, matchRanges, plainText, queryTokens, snippetAround, tokenize } from './normalize'
import { searchSite, siteSearchIndex } from './siteIndex'

const titles = (q: string, n = 5) => searchSite(q, { limit: n }).map((h) => h.doc.title)

describe('normalize', () => {
  it('folds case, accents and superscripts', () => {
    expect(fold('Éx²').text).toBe('ex2')
    expect(tokenize('The Chain Rule (Part I: Function Notation)')).toEqual(['the', 'chain', 'rule', 'part', 'i', 'function', 'notation'])
    expect(tokenize('f(x) = x³ − x²')).toEqual(['f', 'x', 'x3', 'x2'])
  })

  it('drops stop words unless the query is only stop words', () => {
    expect(queryTokens('the power rule')).toEqual(['power', 'rule'])
    expect(queryTokens('the')).toEqual(['the'])
  })

  it('strips LaTeX commands and markdown markers from notes', () => {
    expect(plainText('**The power rule:** if $f(x) = x^{n}$, then $$nx^{n-1}$$ (bring $n$ down) and \\frac{1}{x}.')).toBe('The power rule: if, then (bring down) and 1 x.')
    expect(plainText('Write the power first ($3x^{3-1}$), then simplify.')).toBe('Write the power first, then simplify.')
  })

  it('finds prefix matches at word starts and maps them back to the original text', () => {
    expect(matchRanges('The Power Rule', ['pow'])).toEqual([[4, 7]])
    expect(matchRanges('x² and x²', ['x2'])).toEqual([
      [0, 2],
      [7, 9],
    ])
    // not inside a word
    expect(matchRanges('superpower', ['power'])).toEqual([])
    expect(highlight('The Power Rule', 'power ru')).toEqual([
      { text: 'The ', hit: false },
      { text: 'Power', hit: true },
      { text: ' ', hit: false },
      { text: 'Ru', hit: true },
      { text: 'le', hit: false },
    ])
  })

  it('cuts a snippet around the first match', () => {
    const text = `${'word '.repeat(40)}tangent line ${'more '.repeat(40)}`.trim()
    const s = snippetAround(text, ['tangent'], 30)!
    expect(s).toContain('tangent line')
    expect(s.startsWith('… ')).toBe(true)
    expect(s.endsWith(' …')).toBe(true)
    expect(snippetAround('nothing here', ['tangent'])).toBeNull()
  })
})

describe('site search ranking', () => {
  it('"power" → The Power Rule first', () => {
    const hits = searchSite('power')
    expect(hits[0].doc.title).toBe('The Power Rule')
    expect(hits[0].doc.kind).toBe('lesson')
    expect(hits[0].doc.comingSoon).toBe(false)
  })

  it('"power rule" puts the lesson first', () => {
    const hits = searchSite('power rule', { limit: 10 })
    expect(hits[0].doc.title).toBe('The Power Rule')
  })

  it('indexes only published lessons: nothing that is still coming soon (e.g. limit laws)', () => {
    expect(siteSearchIndex().every((d) => !d.comingSoon)).toBe(true)
    expect(searchSite('limit laws', { limit: 50 }).some((h) => /Limit Laws/.test(h.doc.title))).toBe(false)
  })

  it('"example 3" → video moments with times', () => {
    const moments = groupHits(searchSite('example 3')).moments
    expect(moments.length).toBeGreaterThanOrEqual(1)
    const [first] = moments
    expect(first.doc.title).toMatch(/^Example 3/)
    expect(first.doc.href).toBe('/course/calculus-and-vectors/derivatives/power-rule?t=226')
    expect(first.doc.context).toBe('The Power Rule · 3:46')
    // moments outrank lessons that only mention the words somewhere
    expect(searchSite('example 3')[0].doc.kind).toBe('moment')
  })

  it('finds a lesson by the name of one of its kinds of question, with no skill results or skill links', () => {
    const hits = searchSite('negative exponents')
    expect(hits[0].doc.title).toBe('The Power Rule')
    expect(hits[0].doc.kind).toBe('lesson')
    const index = siteSearchIndex()
    expect(index.every((d) => d.kind === 'lesson' || d.kind === 'unit' || d.kind === 'moment')).toBe(true)
    expect(index.some((d) => /[?&]skill=/.test(d.href))).toBe(false)
  })

  it('matches notes text and shows the matching snippet', () => {
    const hit = searchSite('invisible').find((h) => h.doc.title === 'The Power Rule')
    expect(hit).toBeDefined()
    expect(hit!.snippet.toLowerCase()).toContain('invisible')
  })

  it('finds the published unit, and no unit that has no recorded lesson yet', () => {
    const units = searchSite('derivatives', { limit: 50 }).filter((h) => h.doc.kind === 'unit')
    expect(units.map((h) => h.doc.title)).toContain('Unit 1: Derivatives')
    expect(searchSite('vectors', { limit: 50 }).filter((h) => h.doc.kind === 'unit')).toEqual([])
  })

  it('requires every word to match and returns nothing for a blank query', () => {
    expect(searchSite('')).toEqual([])
    expect(searchSite('   ')).toEqual([])
    expect(searchSite('power zzzz')).toEqual([])
  })

  it('folds the query the same way ("Quotient", "QUOTIENT", "quotiént")', () => {
    expect(titles('QUOTIENT', 1)).toEqual(titles('quotiént', 1))
    expect(titles('quot', 1)).toEqual(['The Quotient Rule'])
  })

  it('stays fast and small', () => {
    const docs = siteSearchIndex()
    expect(docs.length).toBeGreaterThan(20)
    const t0 = performance.now()
    for (const q of ['p', 'po', 'pow', 'powe', 'power', 'power r', 'power ru', 'power rul', 'power rule']) searchSite(q)
    expect((performance.now() - t0) / 9).toBeLessThan(16)
  })
})

describe('buildSearchIndex', () => {
  const course: Course = {
    id: 'c',
    slug: 'c',
    code: 'X',
    title: 'X',
    level: '',
    category: 'high-school',
    summary: '',
    status: 'ready',
    accent: 'indigo',
    units: [
      {
        id: 'u',
        slug: 'u',
        number: 5.5,
        title: 'Trig',
        summary: 'Sine and cosine.',
        lessons: [
          { id: 'l', slug: 'l', title: 'Sine', summary: 'The derivative of sine.', status: 'ready', skills: [], video: { src: '', durationSec: 60, chapters: [{ t: 12.6, title: 'Example 1: sin 2x' }] } },
          { id: 'm', slug: 'm', title: 'Cosine', summary: 'Later.', status: 'coming-soon', skills: [], extension: true },
        ],
      },
    ],
  }
  const docs = buildSearchIndex([course], {})

  it('indexes units, lessons and chapters with paths and labels', () => {
    expect(docs.map((d) => [d.kind, d.title])).toEqual([
      ['unit', 'Unit 5.5: Trig'],
      ['lesson', 'Sine'],
      ['moment', 'Example 1: sin 2x'],
      ['lesson', 'Cosine'],
    ])
    const moment = docs[2]
    expect(moment.href).toBe('/course/c/u/l?t=12')
    expect(moment.context).toBe('Sine · 0:12')
    expect(docs[3]).toMatchObject({ comingSoon: true, extension: true, context: 'Lesson 5.5.2 · Unit 5.5: Trig' })
  })

  it('ranks ready lessons above coming-soon ones on equal text', () => {
    const hits = searchDocs(docs, 'sine')
    expect(hits[0].doc.title).toBe('Sine')
  })
})
