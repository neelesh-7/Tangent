/**
 * Typing tips (how to type an answer in the box) are for the screen only: ProblemCard shows the
 * problem's tip right under the stem and a part's tip under its prompt, in the same type as the text
 * they belong to, and leaves them out where there is no box to type in. Paper (the printable
 * worksheet) prints the stem and the prompts, never a tip.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { Problem } from '../../engine/types'
import { ProblemCard } from './ProblemCard'
import worksheetSrc from '../print/WorksheetSheet.tsx?raw'

const problem: Problem = {
  skillId: 'fixture.tips',
  seed: 1,
  difficulty: 1,
  stem: 'Differentiate. Simplify final answers.',
  tip: 'Type $\\ln 3$ as $\\ln(3)$ and $\\ln 7$ as $\\ln(7)$.',
  parts: [
    {
      id: 'a',
      prompt: 'Find the derivative of $y = 3^{x}$.',
      answer: { kind: 'expression', latex: '3^{x}\\ln 3', vars: ['x'], prefixLatex: "y' =" },
      misconceptions: [],
      steps: [{ text: 'Keep $3^{x}$ and multiply by $\\ln 3$.' }],
    },
    {
      id: 'b',
      prompt: 'You will have $\\lim_{h \\to 0}\\left(\\ \\ldots\\ \\right)$.',
      tip: 'Enter just what goes inside the brackets.',
      answer: { kind: 'expression', latex: '2x + h', vars: ['x', 'h'] },
      misconceptions: [],
      steps: [{ text: 'Divide one $h$ out of every term.' }],
    },
  ],
  estSeconds: 60,
}

const card = (props: { hideInputs?: boolean } = {}) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProblemCard, { problem, responses: {}, ...props })))
const words = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const count = (html: string, s: string) => html.split(s).length - 1

/** The whole <div> element that starts at `start`, nested divs included. */
function divAt(html: string, start: number): string {
  let depth = 0
  const re = /<div\b|<\/div>/g
  re.lastIndex = start
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0] === '</div>' ? -1 : 1
    if (depth === 0) return html.slice(start, m.index + m[0].length)
  }
  return html.slice(start)
}

describe('typing tips', () => {
  it("shows the problem's tip right under the stem, in the stem's type", () => {
    const html = card()
    const text = words(html)
    const stem = text.indexOf('Differentiate. Simplify final answers.')
    const tip = text.indexOf('Type')
    expect(stem).toBeGreaterThanOrEqual(0)
    expect(tip).toBeGreaterThan(stem)
    // nothing between them, and both before the first part's question
    expect(text.slice(stem + 'Differentiate. Simplify final answers.'.length, tip).trim()).toBe('')
    expect(text.indexOf('Find the derivative')).toBeGreaterThan(tip)
    // the tip is set in the stem's own type: two blocks with the stem's classes, one when the tip is hidden
    const stemClass = /<div class="(tg-mathtext space-y-3 [^"]+)"><p>Differentiate/.exec(html)?.[1] ?? 'missing'
    expect(count(html, `class="${stemClass}"`)).toBe(2)
    expect(count(card({ hideInputs: true }), `class="${stemClass}"`)).toBe(1)
  })

  it("shows a part's tip under its prompt, inside the prompt the answer box is labelled by", () => {
    const html = card()
    const text = words(html)
    expect(text.indexOf('Enter just what goes inside the brackets.')).toBeGreaterThan(text.indexOf('You will have'))
    const promptB = divAt(html, html.search(/<div id="[^"]+-prompt-b"/))
    expect(words(promptB)).toContain('You will have')
    expect(words(promptB)).toContain('Enter just what goes inside the brackets.')
    // part (a) has no tip
    expect(words(divAt(html, html.search(/<div id="[^"]+-prompt-a"/)))).not.toContain('Enter just')
  })

  it('leaves the tips out where there is no box to type in', () => {
    const text = words(card({ hideInputs: true }))
    expect(text).toContain('Differentiate. Simplify final answers.')
    expect(text).toContain('You will have')
    expect(text).not.toContain('Type')
    expect(text).not.toContain('Enter just')
  })

  it('is never printed: the worksheet prints the stem and the prompts only', () => {
    // (how the sheet prints the stem is the print code's own business; it must never reach for a tip)
    expect(worksheetSrc).toMatch(/\bproblem\.stem\b/)
    expect(worksheetSrc).not.toMatch(/\.tip\b/)
  })
})
