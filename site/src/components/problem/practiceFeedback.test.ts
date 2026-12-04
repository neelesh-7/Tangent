/**
 * Practice tells a learner right away what they got wrong, why, and the correct solution worked
 * step by step (owner, message 1). The first wrong answer shows all of it at once: there is no hint
 * tier before it and no second try after it (with the answer and the steps on screen, another go
 * would only copy them). The one Check is what counts for the score and for review, and the bonus
 * question and "Practice my mistakes" bring back fresh questions of the same kind.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { checkProblem } from '../../engine/api'
import type { Problem } from '../../engine/types'
import { sampleProblems } from './__fixtures__/sampleProblems'
import { FeedbackPanel } from './FeedbackPanel'
import * as messages from './messages'
import { ProblemCard } from './ProblemCard'
import { normaliseResponses, type Responses } from './responses'
import panelSrc from './FeedbackPanel.tsx?raw'
import cardSrc from './ProblemCard.tsx?raw'
import runnerSrc from './PracticeRunner.tsx?raw'

const [powerRule, tangentSlope, , vectors] = sampleProblems as [Problem, Problem, Problem, Problem]
const WRONG_POWER: Responses = { a: { kind: 'expression', latex: '4x^2-5x+7' } }

const check = (problem: Problem, responses: Responses) => checkProblem(problem, normaliseResponses(problem, responses))
/** The question as the practice runner shows it once checked (ProblemCard with its practice feedback). */
const checkedCard = (problem: Problem, responses: Responses) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ProblemCard, { problem, responses, result: check(problem, responses) })))
const { FALLBACK_MISTAKE_COPY, GENERIC_MISTAKE_COPY, resultAnnouncement } = messages
const words = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ')
const count = (html: string, s: string) => html.split(s).length - 1

describe('practice: the first wrong answer', () => {
  it('shows at once that it is wrong, the answer beside the correct one, why, and every step of the solution', () => {
    const html = checkedCard(powerRule, WRONG_POWER)
    const text = words(html)
    expect(html).toContain('data-outcome="wrong"')
    expect(text).toContain('Not quite')
    // what they got wrong: their answer and the correct one, side by side
    expect(text).toContain('Your answer')
    expect(text).toContain('Correct answer')
    // why: the mistake this answer comes from, named and explained
    expect(text).toContain('Forgot to multiply by the power')
    expect(text).toContain('bring the power')
    // the correct solution, step by step, open (not behind a click)
    expect(text).toContain('How to solve it')
    expect(html).not.toContain('<details')
    const steps = powerRule.parts[0]?.steps ?? []
    expect(steps.length).toBeGreaterThan(1)
    const list = /<ol role="list"[^>]*>([\s\S]*?)<\/ol>/.exec(html)?.[1] ?? ''
    expect(count(list, '<li')).toBe(steps.length)
    for (let i = 1; i <= steps.length; i++) expect(words(list)).toContain(`Step ${i}:`)
    expect(words(list)).toContain('Put it together.')
  })

  it('says why even when no named mistake matches: the general pattern, or where to compare with the steps', () => {
    const responses: Responses = { a: { kind: 'numeric', latex: '7' } }
    const result = check(tangentSlope, responses)
    const part = result.parts[0]
    expect(part?.correct).toBe(false)
    expect(part?.misconception).toBeFalsy()
    const text = words(checkedCard(tangentSlope, responses))
    expect(text).toContain(part?.generic ? GENERIC_MISTAKE_COPY[part.generic] : FALLBACK_MISTAKE_COPY)
    expect(text).toContain('Correct answer')
    expect(text).toContain('How to solve it')
  })

  it('on a question with parts, works the wrong part in full and keeps the right part’s solution folded', () => {
    const html = checkedCard(vectors, { a: { kind: 'tuple', latex: ['3', '3', '1'] }, b: { kind: 'tuple', latex: ['2', '1'] } })
    const text = words(html)
    expect(html).toContain('data-outcome="partial"')
    expect(text).toContain('Not quite: 1 of 2 parts correct')
    expect(count(text, 'Your answer')).toBe(1)
    expect(count(text, 'Correct answer')).toBe(1)
    expect(count(text, 'How to solve it')).toBe(1)
    expect(count(html, '<details')).toBe(1)
  })

  it('leaves out the old hint tier’s words: no self-check, no "Try again", no "Fix it and check again"', () => {
    for (const [problem, responses] of [
      [powerRule, WRONG_POWER],
      [vectors, { a: { kind: 'tuple', latex: ['3', '3', '1'] }, b: { kind: 'tuple', latex: ['2', '1'] } }],
    ] as [Problem, Responses][]) {
      const text = words(checkedCard(problem, responses))
      for (const gone of ['Check yourself', 'Try again', 'Fix it and check again', 'still counts as missed', 'Something went off track']) {
        expect(text, gone).not.toContain(gone)
      }
    }
    for (const name of ['SELF_CHECK_COPY', 'HINT_FALLBACK_COPY', 'TRY_AGAIN_NOTE', 'RETRY_CORRECT_LINE']) expect(Object.keys(messages), name).not.toContain(name)
  })

  it('never asks for another go at the same question: no "why" line says to try or type it again', () => {
    for (const [mistake, copy] of Object.entries(GENERIC_MISTAKE_COPY)) expect(copy, mistake).not.toMatch(/\b(try|typ\w*|check) (it )?again\b/i)
    expect(FALLBACK_MISTAKE_COPY).not.toMatch(/again/i)
    // an answer the checker can't read still gets the correct answer and the steps at once
    const responses: Responses = { a: { kind: 'expression', latex: '4x^{' } }
    const part = check(powerRule, responses).parts[0]
    expect(part?.generic).toBe('unparseable')
    const text = words(checkedCard(powerRule, responses))
    expect(text).toContain(GENERIC_MISTAKE_COPY.unparseable)
    expect(text).toContain('Correct answer')
    expect(text).toContain('How to solve it')
  })

  it('has no hint tier or second-try result in the panel or the card', () => {
    expect(panelSrc).not.toMatch(/\btier\b|HintTier|\bretry\b/)
    expect(cardSrc).not.toMatch(/feedbackTier|feedbackRetry/)
    // the card shows the panel as it is, with no tier or retry switch: a direct render is the card's own
    const direct = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(FeedbackPanel, { problem: powerRule, result: check(powerRule, WRONG_POWER), responses: WRONG_POWER })),
    )
    expect(words(direct)).toContain('How to solve it')
    expect(checkedCard(powerRule, WRONG_POWER)).toContain(direct)
  })
})

describe('what a screen reader hears after Check', () => {
  it('names the miss and its mistake, then says the correct answer and the worked solution are below', () => {
    expect(resultAnnouncement(powerRule, check(powerRule, WRONG_POWER))).toBe(
      'Not quite. Forgot to multiply by the power. The correct answer and the worked solution are below.',
    )
    const partial = resultAnnouncement(vectors, check(vectors, { a: { kind: 'tuple', latex: ['3', '3', '1'] }, b: { kind: 'tuple', latex: ['2', '1'] } }))
    expect(partial).toMatch(/^Not quite: 1 of 2 parts right\./)
    expect(partial).toMatch(/The correct answer and the worked solution are below\.$/)
    expect(partial).not.toMatch(/Try again|Show me how/)
  })

  it('says "Correct." for a right answer and points to the solution after "Show me how"', () => {
    expect(resultAnnouncement(powerRule, check(powerRule, { a: { kind: 'expression', latex: '12x^2-10x+7' } }))).toBe('Correct.')
    expect(resultAnnouncement(powerRule, check(powerRule, {}))).toBe('Here’s how to do it. The worked solution is below.')
  })
})

describe('the practice runner', () => {
  it('goes from answering straight to the full feedback: no hint stage and no second try', () => {
    expect(runnerSrc).toMatch(/type Stage = 'answer' \| 'done'\n/)
    expect(runnerSrc).not.toMatch(/'hint'|'retry'|submitRetry|tryAgain|retryResult|Second try|feedbackTier|feedbackRetry/)
    // the only "Try again" left is for a set that fails to load (its button and its message)
    const loadFailed = runnerSrc.slice(runnerSrc.indexOf('if (entries.length === 0) {'), runnerSrc.indexOf('if (finished) {'))
    expect(loadFailed).toMatch(/<Button variant="secondary" onClick=\{onRestart\}>\s*Try again\s*<\/Button>/)
    expect(runnerSrc.match(/Try again/g)?.length).toBe(loadFailed.match(/Try again/g)?.length)
    // every Check (right, wrong or "Show me how") ends in the done stage with its announcement
    const submit = runnerSrc.slice(runnerSrc.indexOf('const submitFirst = useCallback('), runnerSrc.indexOf('const finish = useCallback('))
    expect(submit).toContain('setAnnouncement(resultAnnouncement(entry.problem, checked))')
    expect(submit).toMatch(/setStage\('done'\)\n\s*\},\n\s*\[entry,/)
    expect(runnerSrc).toContain('const shown = stage === \'done\' ? result : null')
  })

  it('records one attempt per question, on its Check: the score and review keep counting the first answer', () => {
    expect(runnerSrc.match(/recordAttempt\(/g)).toHaveLength(1)
    const submit = runnerSrc.slice(runnerSrc.indexOf('const submitFirst = useCallback('), runnerSrc.indexOf('const finish = useCallback('))
    expect(submit).toContain('recordAttempt(')
    expect(submit).toContain('if (!entry || recorded.current.has(index)) return')
    expect(submit).toContain('recorded.current.add(index)')
  })

  it('keeps focus, the live region and Enter: focus moves to Next once the feedback shows, and the result is announced', () => {
    expect(runnerSrc).toMatch(/if \(stage !== 'done'\) return\n\s*const button = nextRef\.current\n\s*button\?\.focus\(\{ preventScroll: true \}\)/)
    expect(runnerSrc).toMatch(/<p role="status" aria-live="polite" aria-atomic="true" className="sr-only">\s*\{stage === 'done' \? announcement : ''\}/)
    expect(runnerSrc).toMatch(/if \(stage === 'answer'\) submitFirst\(\)\n\s*else next\(\)/)
    expect(runnerSrc).toMatch(/<Button ref=\{nextRef\}/)
  })
})
