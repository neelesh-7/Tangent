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
import type { Problem, ProblemResult } from '../../engine/types'
import { sampleProblems } from './__fixtures__/sampleProblems'
import { FeedbackPanel, RewatchLink } from './FeedbackPanel'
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

  it('points to the steps once a question, not once a part, and keeps every part’s own named or general mistake', () => {
    // /practice/power-rule with 7 in every part showed "Compare your work with the steps below…" three times
    const panel = (parts: ProblemResult['parts']) =>
      words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(FeedbackPanel, { problem: vectors, result: { correct: false, parts }, responses: {} }))))
    const plain = panel([
      { partId: 'a', correct: false },
      { partId: 'b', correct: false },
    ])
    expect(count(plain, FALLBACK_MISTAKE_COPY)).toBe(1)
    // on the first part, above its steps (each part still has its own "How to solve it")
    expect(plain.indexOf(FALLBACK_MISTAKE_COPY)).toBeLessThan(plain.indexOf('Part (b)'))
    expect(count(plain, 'How to solve it')).toBe(2)
    // a part with its own general mistake keeps it, and the pointer goes on the part with nothing else to say
    const general = panel([
      { partId: 'a', correct: false, generic: 'sign' },
      { partId: 'b', correct: false },
    ])
    expect(general).toContain(GENERIC_MISTAKE_COPY.sign)
    expect(count(general, FALLBACK_MISTAKE_COPY)).toBe(1)
    expect(general.indexOf(FALLBACK_MISTAKE_COPY)).toBeGreaterThan(general.indexOf('Part (b)'))
    // general mistakes are said for each part they belong to
    expect(count(panel([{ partId: 'a', correct: false, generic: 'sign' }, { partId: 'b', correct: false, generic: 'sign' }]), GENERIC_MISTAKE_COPY.sign)).toBe(2)
    // a right part needs no pointer
    expect(count(panel([{ partId: 'a', correct: true }, { partId: 'b', correct: false }]), FALLBACK_MISTAKE_COPY)).toBe(1)
  })

  it('after "Show me how" says nothing was entered once, in the headline, not again on every part', () => {
    // "Show me how" on /practice/power-rule put "No answer this time…" under "Here’s how to do it" on all 3 parts
    const panel = (problem: Problem, result: ProblemResult, variant?: 'practice' | 'results') =>
      words(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(FeedbackPanel, { problem, result, responses: {}, variant }))))
    const shown = check(vectors, {})
    expect(shown.parts.map((p) => p.generic)).toEqual(['blank', 'blank'])
    const text = panel(vectors, shown)
    expect(text).toContain('Here’s how to do it')
    expect(count(text, GENERIC_MISTAKE_COPY.blank)).toBe(0)
    expect(count(text, FALLBACK_MISTAKE_COPY)).toBe(0)
    // every part still has its steps
    expect(count(text, 'How to solve it')).toBe(2)
    // one part, and a test question left blank in the results ("Not answered"): the same
    expect(count(panel(powerRule, check(powerRule, {})), GENERIC_MISTAKE_COPY.blank)).toBe(0)
    const results = panel(vectors, shown, 'results')
    expect(results).toContain('Not answered')
    expect(count(results, GENERIC_MISTAKE_COPY.blank)).toBe(0)
    // a part left blank beside an answered one still says so: the headline is "Not quite"
    const mixed = panel(vectors, {
      correct: false,
      parts: [
        { partId: 'a', correct: false, generic: 'sign' },
        { partId: 'b', correct: false, generic: 'blank' },
      ],
    })
    expect(mixed).toContain('Not quite')
    expect(count(mixed, GENERIC_MISTAKE_COPY.blank)).toBe(1)
    expect(mixed.indexOf(GENERIC_MISTAKE_COPY.blank)).toBeGreaterThan(mixed.indexOf('Part (b)'))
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

describe('how the checker read the answer', () => {
  const panel = (result: ProblemResult) =>
    renderToStaticMarkup(createElement(MemoryRouter, null, createElement(FeedbackPanel, { problem: powerRule, result, responses: {} })))
  // the checker's other reading of "3\ln 7(7^{3x+2})" (engine/lnReadings.ts)
  const LN_READ = '3\\ln(7)(7^{3x+2})'

  it('says how it read a number after ln run into a bracket: ln 7(…) as ln 7 times the bracket, as the lessons write it', () => {
    expect(messages.lnReadNote(LN_READ)).toBe('We read your answer as $3\\ln(7)(7^{3x+2})$: $\\ln 7$ times the bracket after it, the way the lessons write it.')
    // two numbers: one line for both
    expect(messages.lnReadNote('\\ln(2)(2^{x})+\\ln(5)(5^{x})')).toBe(
      'We read your answer as $\\ln(2)(2^{x})+\\ln(5)(5^{x})$: the $\\ln$ of each number, times the bracket after it, the way the lessons write it.',
    )
  })

  it('shows that note in the feedback, on a right answer and on a wrong one (the checker read it so)', () => {
    const right = words(panel({ correct: true, parts: [{ partId: 'a', correct: true, lnReadAs: LN_READ }] }))
    expect(right).toContain('We read your answer as')
    expect(right).toContain('times the bracket after it, the way the lessons write it.')
    const wrong = words(panel({ correct: false, parts: [{ partId: 'a', correct: false, lnReadAs: LN_READ, misconception: powerRule.parts[0]!.misconceptions[0] }] }))
    expect(wrong).toContain('the way the lessons write it.')
    expect(wrong).toContain('Forgot to multiply by the power')
    // nothing to say when it read the answer as the box shows it
    expect(words(panel({ correct: true, parts: [{ partId: 'a', correct: true }] }))).not.toContain('We read your answer as')
  })

  it('keeps the power note as it was, and gives one note when one reading changed both', () => {
    expect(messages.readNote({})).toBeNull()
    expect(messages.readNote({ readAs: '3^{2x}' })).toBe(messages.powerReadNote('3^{2x}'))
    expect(messages.powerReadNote('3^{2x}')).toBe('We read your answer as $3^{2x}$. Next time, put the power in brackets, like 3^(2x), then press → to leave the power.')
    const both = messages.readNote({ readAs: LN_READ, lnReadAs: LN_READ }) ?? ''
    expect(both.startsWith(messages.lnReadNote(LN_READ))).toBe(true)
    expect(both).toContain('Next time, put the power in brackets')
    expect(both.match(/We read your answer as/g)).toHaveLength(1)
    expect(words(panel({ correct: true, parts: [{ partId: 'a', correct: true, readAs: '3^{2x}' }] }))).toContain('Next time, put the power in brackets')
  })
})

describe('the Rewatch link', () => {
  const link = (label: string) =>
    renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(RewatchLink, { video: { lessonId: 'mcv4u.u3.derivative-of-b-to-the-x', t: 21.9, label } })),
    )

  it('raises the powers a chapter title types with ^, as the lesson shows them, and reads them out as one name', () => {
    const html = link('a^x is multiplied by a factor, ln a')
    // shown raised: no caret left on screen
    expect(html).toContain('<sup>x</sup>')
    expect(words(html.replace(/<span class="sr-only">[^<]*<\/span>/g, ''))).not.toContain('^')
    // one name for the whole link, in words
    expect(html).toContain('aria-label="Rewatch “a to the power x is multiplied by a factor, ln a” (0:21)"')
    // the words on screen, in one piece in the link (not split into flex items around the raised power)
    expect(html).toMatch(/<\/span><span>Rewatch “.*<sup>x<\/sup>.* is multiplied by a factor, ln a” \((<!-- -->)?0:21(<!-- -->)?\)<\/span><\/a>/)
  })

  it('names a title without powers as it shows it, and a moment without a title as before', () => {
    expect(link('Multiplied by a factor: ln a')).toContain('aria-label="Rewatch “Multiplied by a factor: ln a” (0:21)"')
    const plain = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(RewatchLink, { video: { lessonId: 'mcv4u.u3.derivative-of-b-to-the-x', t: 21.9 } })),
    )
    expect(plain).not.toContain('aria-label')
    expect(words(plain)).toContain('Rewatch how it’s done (0:21)')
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
