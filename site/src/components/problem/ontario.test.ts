import { describe, expect, it } from 'vitest'
import type { Problem, ProblemResult } from '../../engine/types'
import { awardedMarks, computeQuizMarks, groupSections, itemMarks, marksPercent, ontarioLevel, sectionBreakdown, sectionOf, sortBySection } from './ontario'

type Item = Pick<Problem, 'marks' | 'parts' | 'category'>

const part = (id: string) => ({ id, prompt: '', answer: { kind: 'numeric' as const, value: 1, latex: '1' }, misconceptions: [], steps: [] })
const item = (parts: number, marks?: number, category?: Problem['category']): Item => ({
  parts: Array.from({ length: parts }, (_, i) => part(String.fromCharCode(97 + i))),
  ...(marks !== undefined ? { marks } : {}),
  ...(category ? { category } : {}),
})
/** result with the first `right` parts correct */
const result = (p: Item, right: number): ProblemResult => ({
  correct: right === p.parts.length,
  parts: p.parts.map((x, i) => ({ partId: x.id, correct: i < right })),
})

describe('marks', () => {
  it('defaults to one mark per part', () => {
    expect(itemMarks(item(1))).toBe(1)
    expect(itemMarks(item(3))).toBe(3)
    expect(itemMarks(item(2, 4))).toBe(4)
    expect(itemMarks(item(2, 0))).toBe(2) // nonsense authored value falls back
  })

  it('awards marks in proportion to the parts right, rounded down, full marks only when all are right', () => {
    const p = item(2, 3)
    expect(awardedMarks(p, result(p, 2))).toBe(3)
    expect(awardedMarks(p, result(p, 1))).toBe(1) // floor(1.5)
    expect(awardedMarks(p, result(p, 0))).toBe(0)
    const q = item(3, 4)
    expect(awardedMarks(q, result(q, 2))).toBe(2) // floor(8/3)
    expect(awardedMarks(q, result(q, 1))).toBe(1)
    const one = item(2, 1)
    expect(awardedMarks(one, result(one, 1))).toBe(0)
    const big = item(2, 6)
    expect(awardedMarks(big, result(big, 1))).toBe(3)
    expect(awardedMarks(item(1, 4), null)).toBe(0)
  })

  it('never gives full marks unless the whole item is right', () => {
    const p = item(4, 2)
    expect(awardedMarks(p, result(p, 3))).toBe(1)
    // even if every part looks right, a result marked wrong can't earn full marks
    expect(awardedMarks(p, { correct: false, parts: p.parts.map((x) => ({ partId: x.id, correct: true })) })).toBe(1)
  })

  it('totals marks overall and per category; uncategorised counts as K/U', () => {
    const items = [item(1, 2, 'KU'), item(1), item(2, 3, 'APP'), item(2, 3, 'TH'), item(1, 1, 'COM')]
    const results = [result(items[0] as Item, 1), result(items[1] as Item, 0), result(items[2] as Item, 1), result(items[3] as Item, 2), result(items[4] as Item, 1)]
    const m = computeQuizMarks(items, results)
    expect(m).toEqual({
      earned: 2 + 0 + 1 + 3 + 1,
      possible: 2 + 1 + 3 + 3 + 1,
      byCategory: { KU: { earned: 2, possible: 3 }, APP: { earned: 1, possible: 3 }, TH: { earned: 3, possible: 3 }, COM: { earned: 1, possible: 1 } },
    })
    expect(Object.keys(m.byCategory)).toEqual(['KU', 'APP', 'TH', 'COM'])
    expect(computeQuizMarks([], [])).toEqual({ earned: 0, possible: 0, byCategory: {} })
  })
})

describe('Ontario levels', () => {
  it('maps percentages to R and Levels 1–4', () => {
    const code = (pct: number) => ontarioLevel(pct).code
    expect([0, 49, 50, 59, 60, 69, 70, 79, 80, 100].map(code)).toEqual(['R', 'R', '1', '1', '2', '2', '3', '3', '4', '4'])
    expect(ontarioLevel(75).explanation).toBe('Level 3 (70–79%) is the provincial standard.')
    expect(ontarioLevel(85).label).toBe('Level 4')
    expect(ontarioLevel(10).label).toBe('R')
  })

  it('uses the whole percentage the learner sees', () => {
    expect(marksPercent(17, 20)).toBe(85)
    expect(marksPercent(0, 0)).toBe(0)
    expect(ontarioLevel(marksPercent(159, 200)).code).toBe('4') // 79.5% shows as 80%
  })
})

describe('sections', () => {
  it('groups in test order and describes the breakdown', () => {
    const items = [item(1, 2, 'KU'), item(1, 2, 'KU'), item(1, 3, 'KU'), item(2, 5, 'APP'), item(2, 4, 'TH'), item(1, 2, 'COM'), item(1, 2, 'COM')]
    const sections = groupSections(items)
    expect(sections.map((s) => [s.category, s.indices, s.marks])).toEqual([
      ['KU', [0, 1, 2], 7],
      ['APP', [3], 5],
      ['TH', [4], 4],
      ['COM', [5, 6], 4],
    ])
    expect(sectionBreakdown(sections)).toBe('Knowledge/Understanding 7 · Application 5 · Thinking 4 · Communication 4')
  })

  it('sorts stably into section order', () => {
    const items = [
      { n: 1, category: 'COM' as const },
      { n: 2, category: undefined },
      { n: 3, category: 'APP' as const },
      { n: 4, category: 'KU' as const },
      { n: 5, category: 'COM' as const },
    ]
    expect(sortBySection(items, (x) => x).map((x) => x.n)).toEqual([2, 4, 3, 1, 5])
    expect(sectionOf({})).toBe('KU')
  })
})
