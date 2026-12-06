/**
 * Practice, unit tests, the exam and review in the grey and graphite themes (docs/REDESIGN.md
 * sections 3 and 6): right, partly right and wrong take the mark colours with near-black text and
 * always an icon or words; the score ring, the timer and the graph keep 3:1 against
 * what they sit on; every focus target shows a ring; the dev pages load the site's fonts; and the
 * start screens keep every fact and rule as rows.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
// vitest returns these stylesheets' real text only because vite.config.ts lists them under test.css.include
import mathCss from '../math/math-input.css?raw'
import css from '../../index.css?raw'
import { checkProblem } from '../../engine/api'
import type { Problem } from '../../engine/types'
import { AssessmentIntro } from '../assessment/AssessmentIntro'
import { keepTogether, timedRules, timeNote } from '../assessment/copy'
import { keepTogether as rowsKeepTogether } from '../home/testRows'
import { formatDuration } from '../course/assessmentInfo'
import { sampleProblems } from './__fixtures__/sampleProblems'
import { FeedbackPanel } from './FeedbackPanel'
import { TEST_INSTRUCTIONS } from './ontario'
import { QuizTimer } from './QuizTimer'
import { normaliseResponses, type Responses } from './responses'
import { ScoreHeader } from './ScoreHeader'

// graph.css, worksheet.css and the dev pages are handed over empty by vitest (vite.config.ts), so
// they are read from disk; src is type-checked with vite/client's types only, so fs loads untyped
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')

// ---------------------------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------------------------

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
/** The `--color-*: #hex` values in the first block of `source` that opens with `opener`. */
function block(source: string, opener: string): Record<string, string> {
  const start = source.indexOf(opener)
  if (start < 0) throw new Error(`no "${opener}" block`)
  const body = source.slice(start, source.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}
const LIGHT = block(css, '@theme {')
const THEMES = [
  { name: 'grey', colours: LIGHT },
  { name: 'graphite', colours: { ...LIGHT, ...block(css, ":root[data-theme='dark'] {") } },
  { name: 'graphite (device setting)', colours: { ...LIGHT, ...block(css, ":root:not([data-theme='light']) {") } },
]
type Theme = (typeof THEMES)[number]
function colour(theme: Theme, name: string): string {
  const hex = theme.colours[name]
  if (!hex) throw new Error(`--color-${name} is not a hex token in index.css`)
  return hex
}
/** Every pair under `min` in every theme, named, so one failure lists them all. */
function below(min: number, pairs: [fg: string, bg: string][], themes: Theme[] = THEMES): string[] {
  return themes.flatMap((theme) =>
    pairs.flatMap(([fg, bg]) => {
      const ratio = contrast(colour(theme, fg), colour(theme, bg))
      return ratio < min ? [`${theme.name}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1`] : []
    }),
  )
}

/** The token names a source file uses with a utility prefix ("bg-", "border-", "text-"), from its class literals. */
function tokens(source: string, prefix: string): string[] {
  return [...new Set([...source.matchAll(new RegExp(`(?<![\\w:-])${prefix}([a-z][\\w-]*?)(?=[\\s'"\`/]|$)`, 'g'))].map((m) => m[1]))]
}

const sources = import.meta.glob<string>(['./*.tsx', '../assessment/*.tsx', '../math/*.tsx', '../graph/*.tsx', '../../pages/{Practice,UnitTest,Exam,Review}Page.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const src = (file: string) => {
  const text = sources[file]
  if (text === undefined) throw new Error(`${file} was not loaded`)
  return text
}

const MARKS = ['success-mark', 'danger-mark', 'warning-mark']
const SURFACES = ['canvas', 'surface', 'surface-2']

// ---------------------------------------------------------------------------------------------

describe('right, partly right and wrong', () => {
  it('fill the feedback band, the timer warnings and the result dots with a mark under near-black text (4.5:1)', () => {
    expect(below(4.5, MARKS.map((m) => ['on-mark', m]))).toEqual([])
  })

  it('keep every mark at 3:1 against the page, both panels and its own tint', () => {
    expect(below(3, MARKS.flatMap((m) => SURFACES.map((bg): [string, string] => [m, bg])))).toEqual([])
    expect(below(3, MARKS.map((m) => [m, m.replace('-mark', '-soft')]))).toEqual([])
  })

  it('use only those marks for the band, the dots and the borders that say right or wrong', () => {
    // the files that draw right and wrong as a fill or a border
    for (const file of ['./FeedbackPanel.tsx', './SessionProgress.tsx', './ProblemCard.tsx', './ChoiceInput.tsx', '../assessment/AssessmentResults.tsx', './QuizTimer.tsx']) {
      const text = src(file)
      const hue = [...tokens(text, 'bg-'), ...tokens(text, 'border-')].filter((t) => /^(success|danger|warning)(-|$)/.test(t))
      // a hue drawn as a fill or a border is a mark (3:1) or a tint behind text; never the pale text colour
      expect(hue.filter((t) => !/-(mark|soft)$/.test(t)), file).toEqual([])
      expect(hue.some((t) => t.endsWith('-mark')), file).toBe(true)
    }
  })

  const [powerRule, , , vectors] = sampleProblems as [Problem, Problem, Problem, Problem]
  const panel = (problem: Problem, responses: Responses) =>
    renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(FeedbackPanel, { problem, result: checkProblem(problem, normaliseResponses(problem, responses)), responses })),
    )
  const band = (html: string) => /<p class="([^"]*)"[^>]*>([\s\S]*?)<\/p>/.exec(html) ?? []

  it('say which in words and with an icon on the band, whatever the colour', () => {
    const cases: [string, string, string, string][] = [
      [panel(powerRule, { a: { kind: 'expression', latex: '12x^2-10x+7' } }), 'correct', 'bg-success-mark', ''],
      [panel(vectors, { a: { kind: 'tuple', latex: ['3', '3', '1'] }, b: { kind: 'tuple', latex: ['2', '1'] } }), 'partial', 'bg-warning-mark', 'Not quite: 1 of 2 parts correct'],
      [panel(powerRule, { a: { kind: 'expression', latex: '4x^2-5x+7' } }), 'wrong', 'bg-danger-mark', 'Not quite'],
      [panel(powerRule, {}), 'blank', 'bg-surface-2', 'Here’s how to do it'],
    ]
    for (const [html, outcome, fill, words] of cases) {
      expect(html, outcome).toContain(`data-outcome="${outcome}"`)
      const [, classes = '', inner = ''] = band(html)
      expect(classes, outcome).toContain(fill)
      if (fill !== 'bg-surface-2') expect(classes, outcome).toContain('text-on-mark')
      expect(inner, outcome).toContain('<svg')
      expect(inner.replace(/<[^>]+>/g, '').trim().length, outcome).toBeGreaterThan(3)
      if (words) expect(inner, outcome).toContain(words)
    }
  })

  it('keep "why it’s wrong", the answers side by side and the worked solution', () => {
    const html = panel(powerRule, { a: { kind: 'expression', latex: '4x^2-5x+7' } })
    for (const text of ['Forgot to multiply by the power', 'Your answer', 'Correct answer', 'How to solve it', 'Put it together.']) expect(html).toContain(text)
  })
})

describe('not answered, not chosen and second lines', () => {
  it('ring a question still to come, a not-answered question and its legend swatch with the field border (3:1 on the page)', () => {
    expect(below(3, [['field', 'canvas']])).toEqual([])
    // the strip's dot for a question still to come has no fill: the ring is its only mark
    expect(/s === 'pending' && !isCurrent && '([^']*)'/.exec(src('./SessionProgress.tsx'))?.[1]).toContain('border-field')
    const nav = src('./QuizNavigator.tsx')
    expect(nav).not.toContain('border-line-strong')
    expect(/<span className="([^"]*)" \/> Not answered/.exec(nav)?.[1]).toContain('border-field')
  })

  it('cut the current question’s "partly answered" dashes in the page colour, so they show on its white fill', () => {
    expect(src('./QuizNavigator.tsx')).toContain("partial && !answered ? 'border-dashed border-on-brand' : 'border-brand-600'")
    expect(below(3, [['on-brand', 'brand-600']])).toEqual([])
  })

  it('keep the options not chosen readable after checking: quieter text, never see-through (4.5:1)', () => {
    const choice = src('./ChoiceInput.tsx')
    expect(choice).not.toMatch(/(?<![\w-])opacity-\d/)
    expect(choice).toContain("state === 'dim' ? 'text-muted' : 'text-ink'")
    expect(below(4.5, [['muted', 'surface']])).toEqual([])
  })

  it('give the Up next button’s second line the pill’s own text colour, never see-through (4.5:1)', () => {
    const button = /export function UpNextButton[\s\S]*?\n\}/.exec(src('../assessment/resultsParts.tsx'))?.[0] ?? ''
    expect(button).toContain('{step.meta}')
    expect(button).not.toMatch(/(?<![\w-])opacity-\d/)
    expect(below(4.5, [['on-brand', 'brand-600']])).toEqual([])
  })
})

describe('the timer', () => {
  const timer = (remainingSec: number) => renderToStaticMarkup(createElement(QuizTimer, { remainingSec, limitSec: 1200 }))

  it('turns to the warning mark at 5 minutes and the danger mark at 1, with a warning sign instead of the clock', () => {
    const normal = timer(812)
    const warning = timer(271)
    const danger = timer(44)
    expect(normal).toContain('data-level="normal"')
    expect(warning).toContain('data-level="warning"')
    expect(warning).toContain('bg-warning-mark text-on-mark')
    expect(danger).toContain('data-level="danger"')
    expect(danger).toContain('bg-danger-mark text-on-mark')
    // a different icon (the clock's circle has no path for the sign's "!"), so the change is not colour alone
    const icon = (html: string) => /<svg[\s\S]*?<\/svg>/.exec(html)?.[0]
    expect(icon(warning)).not.toEqual(icon(normal))
    expect(icon(danger)).toEqual(icon(warning))
    expect(normal).toContain('role="timer"')
  })
})

describe('the score ring and the graph', () => {
  it('draw the results score ring at 3:1 against its track, the page and both panels, at every score band', () => {
    const ring = (pct: number) => renderToStaticMarkup(createElement(ScoreHeader, { eyebrow: 'Practice', correct: pct, total: 100, timeSec: 60 }))
    const fails = [100, 90, 70, 69, 64, 40, 39, 10, 1].flatMap((pct) => {
      const html = ring(pct)
      const track = /<circle[^>]*class="stroke-([\w-]+)"/.exec(html)?.[1]
      const arc = /<circle(?=[^>]*stroke="currentColor")[^>]*class="(?:[^"]*\s)?text-([\w-]+)/.exec(html)?.[1]
      expect(track, `${pct}%`).toBe('line-strong')
      expect(arc, `${pct}%`).toBeTruthy()
      return below(3, [track as string, ...SURFACES].map((bg): [string, string] => [arc as string, bg])).map((f) => `${pct}%: ${f}`)
    })
    expect(fails).toEqual([])
    // the ring takes the mark colours: the success mark from 70%, the warning mark from 40%
    expect(ring(70)).toContain('text-success-mark')
    expect(ring(69)).toContain('text-warning-mark')
    expect(ring(40)).toContain('text-warning-mark')
    expect(ring(39)).toContain('text-brand-500')
  })

  const graphCss = read('../graph/graph.css')
  const vars = (body: string) => Object.fromEntries([...body.matchAll(/--(graph-[\w-]+):\s*var\(--color-([\w-]+)\)/g)].map((m) => [m[1], m[2]]))
  const screen = vars(/\.tg-graph \{([^}]*)\}/.exec(graphCss)?.[1] ?? '')

  it('draws its five curves at 3:1 on the plot’s surface and labels them at 4.5:1, in every theme', () => {
    const graph = src('../graph/Graph.tsx')
    for (let i = 1; i <= 5; i++) {
      expect(graph).toContain(`stroke-(--graph-${i})`)
      expect(graph).toContain(`fill-(--graph-label-${i})`)
    }
    const curves = [1, 2, 3, 4, 5].map((i) => screen[`graph-${i}`] as string)
    const labels = [1, 2, 3, 4, 5].map((i) => screen[`graph-label-${i}`] as string)
    expect(curves.every(Boolean) && labels.every(Boolean)).toBe(true)
    // the second to fourth curves are the marks: apart in hue from white, not more white lines in grey
    expect(curves.slice(1, 4)).toEqual(['success-mark', 'danger-mark', 'warning-mark'])
    expect(below(3, curves.map((c) => [c, 'surface']))).toEqual([])
    expect(below(4.5, labels.map((l) => [l, 'surface']))).toEqual([])
  })

  it('keeps its pen colours on a printable sheet (unchanged on paper)', () => {
    const sheet = read('./worksheet.css')
    const paper = block(sheet, '.tg-worksheet,\n.tg-sheet {')
    const pens = vars(/\.tg-worksheet \.tg-graph,\s*\.tg-sheet \.tg-graph \{([^}]*)\}/.exec(sheet)?.[1] ?? '')
    // black, black, green, red, blue: the colours the sheets printed before the redesign
    expect([1, 2, 3, 4, 5].map((i) => pens[`graph-${i}`])).toEqual(['brand-600', 'accent-500', 'success', 'danger', 'graph-blue'])
    for (let i = 1; i <= 5; i++) {
      const hex = paper[pens[`graph-${i}`] as string] as string
      expect(contrast(hex, paper.surface as string), `curve ${i} on paper`).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('focus', () => {
  it('rings the math input: a 2 px outline in the focus colour while it has focus (the field had none)', () => {
    const rule = /math-field\.tg-math-field:focus-within,\s*math-field\.tg-math-field:focus-visible \{([^}]*)\}/.exec(mathCss)?.[1] ?? ''
    expect(rule).toMatch(/outline:\s*2px solid var\(--color-brand-500\)/)
    expect(rule).toMatch(/outline-offset:\s*2px/)
    // and the plain-text stand-in used when MathLive fails to load
    expect(src('../math/MathInput.tsx')).toMatch(/focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-brand-500/)
  })

  it('keeps keyboard focus clear of the pinned Check row and of the test’s status bar', () => {
    // while pinned (phones) the row publishes its height, which index.css adds to the scroll padding
    const bar = src('./ActionBar.tsx')
    expect(bar).toContain("if (pinned.matches) root.style.setProperty('--app-pinned-h', `${bar.offsetHeight}px`)")
    expect(bar).toContain("root.style.removeProperty('--app-pinned-h')")
    expect(css).toMatch(/scroll-padding-bottom:[^;]*var\(--app-pinned-h\b/)
    // so does practice's sticky row from sm up, while it is held over the bottom of the screen, under its
    // own name: the scroll padding takes it, but the layout keeps no room for it under the footer (a held
    // row is still in the page flow; a 77 px band of page colour showed there at the page end)
    expect(bar).toContain("if (held && !pinned.matches) root.style.setProperty('--app-held-h', `${bar.offsetHeight}px`)")
    expect(bar).toContain("root.style.removeProperty('--app-held-h')")
    expect(bar).not.toMatch(/pinned\.matches \|\| held/)
    expect(css).toMatch(/scroll-padding-bottom:[^;]*var\(--app-held-h\b/)
    const layout = read('../layout/AppLayout.tsx')
    expect(layout).toContain('var(--app-pinned-h,0px)')
    expect(layout).not.toContain('--app-held-h')
    // a toast still stands above the held row, as it did when the row published --app-pinned-h
    expect(read('../account/Toaster.tsx')).toContain('var(--app-pinned-h, 0px) + var(--app-held-h, 0px)')
    // a math box brought up over the on-screen keyboard clears the row on top of it, pinned or held
    expect(src('../math/MathInput.tsx')).toMatch(/getPropertyValue\('--app-pinned-h'\)\)[^\n]*getPropertyValue\('--app-held-h'\)\)/)
    // a running test gives whatever has focus a scroll margin of its sticky status bar's height
    const run = src('../assessment/TimedAssessment.tsx')
    expect(run).toContain('[&_:focus]:scroll-mt-(--tg-status-h)')
    expect(run).toContain("run.style.setProperty('--tg-status-h', `${bar.offsetHeight}px`)")
  })

  it('brings a math box into view when focus reaches it from the keyboard, and never scrolls for a box that has lost it', () => {
    const input = src('../math/MathInput.tsx')
    expect(input).toMatch(/mf\.onScrollIntoView = \(\) => \{\s*if \(mf\.hasFocus\(\)\) revealField\(mf\)/)
    expect(input).toContain("mf.addEventListener('focusin', onFocusIn)")
  })

  it('keeps the button focus moves to after Check on screen with the verdict, and moves focus onto the hint it opens', () => {
    // the action row stays on screen (pinned on phones, sticky from sm up), so the page never scrolls to
    // the button at the cost of the feedback's top (feedbackScroll.test.ts)
    const runner = src('./PracticeRunner.tsx')
    expect(runner).toContain('<ActionBar sticky>')
    expect(runner).toMatch(/revealFeedback\(panel, button\?\.closest<HTMLElement>\('\[data-action-row\]'\) \?\? null, scrollBehavior\(\)\)/)
    expect(runner).not.toMatch(/button\.scrollIntoView|viaKeyboard/)
    const bar = src('./ActionBar.tsx')
    expect(bar).toContain("sticky ? cx('mb-0 sm:sticky sm:px-0', !held && 'sm:border-transparent')")
    // "held" is judged against where the row really sticks: above the on-screen keyboard, or above the
    // tab bar below md (the review page), so its line and scroll padding come with it
    expect(bar).toContain('const above = parseFloat(getComputedStyle(bar).bottom) || 0')
    // the observer's area reaches far above the screen, so a jump of any length past the row's own place
    // (a fast scrollbar drag, Home or End with no smooth scrolling) still crosses its edge: with the screen
    // alone, a line carried from below it to above it in one frame was never reported, and the row stayed held
    expect(bar).toContain('{ rootMargin: `${PASSED_REACH}px 0px ${-above}px 0px` }')
    expect(Number(/const PASSED_REACH = ([\d_]+)/.exec(bar)?.[1]?.replace(/_/g, ''))).toBeGreaterThanOrEqual(1_000_000)
    // held only while the line is below where the row is held; passed (above the screen) is not held
    expect(bar).toContain('setHeld(!e.isIntersecting && e.boundingClientRect.top >= (e.rootBounds?.bottom ?? window.innerHeight - above))')
    // a new observer when the tab bar comes or goes (md) and when the line itself shows or hides (sm)
    expect(bar).toContain('[window.matchMedia(TAB_BAR), window.matchMedia(PINNED)]')
    expect(bar).toMatch(/for \(const q of media\) q\.addEventListener\('change', watch\)/)
    expect(src('./ProblemCard.tsx')).toMatch(/ref=\{focusHint\}\s*tabIndex=\{-1\}/)
  })

  it('never removes an outline without a ring in its place, anywhere in practice, tests, the exam or review', () => {
    const uncommented = (text: string) => text.replace(/\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
    const offenders = Object.entries(sources).flatMap(([file, text]) =>
      [...uncommented(text).matchAll(/(?<![\w-])(focus:|focus-visible:)?outline-none(?![\w-])/g)].map(() => file),
    )
    expect(offenders).toEqual([])
  })
})

describe('start screens', () => {
  const intro = (element: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, element))
  const html = intro(
    createElement(AssessmentIntro, {
      back: { to: '/units', label: 'Unit 1: Derivatives' },
      eyebrow: 'Unit 1 test · practice version',
      title: 'Derivatives',
      lead: 'Lead line.',
      notice: 'This test was handed in in another tab.',
      questions: 26,
      marks: 74,
      minutes: 45,
      coverage: { heading: 'Covers all 5 lessons in this unit', lessons: [{ id: 'a', title: 'The Power Rule', href: '/x' }], note: 'A note.' },
      sections: [{ key: 'ku', letter: 'A', title: 'Knowledge/Understanding', questions: 15, marks: 48 }],
      rules: timedRules('test'),
      startLabel: 'Start unit test',
      onStart: () => {},
      error: 'We couldn’t build this test right now.',
    }),
  )
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

  it('keep every fact, the test’s own instructions, every rule, the notice, the error and Start', () => {
    for (const line of [
      'Unit 1: Derivatives',
      'This test was handed in in another tab.',
      'Derivatives',
      'Lead line.',
      'Time limit',
      'Questions',
      'Marks',
      TEST_INSTRUCTIONS,
      'Time limit: 45 min · Total: 74 marks',
      'Covers all 5 lessons in this unit',
      'The Power Rule',
      'A note.',
      'Knowledge/Understanding',
      '15 questions',
      '48 marks',
      'Before you start',
      ...timedRules('test'),
      'We couldn’t build this test right now.',
      'Start unit test',
    ]) {
      expect(text, line).toContain(line)
    }
    expect(html).toContain('role="alert"')
    expect(html).toContain('role="status"')
  })

  it('set the facts as rows like the homepage’s tests: the value in the left column, what it is beside it', () => {
    expect(html).toMatch(/<ul class="border-t border-line[^"]*" aria-label="Unit 1 test · practice version: at a glance">/)
    // "45 min" kept on one line in the narrow column (a no-break space)
    expect(html).toMatch(/grid-row-cols[^>]*><div class="[^"]*text-label[^"]*">45 min<\/div>/)
    expect(html).toMatch(/text-label[^"]*">26<\/div>/)
    expect(html).toMatch(/text-label[^"]*">74<\/div>/)
  })

  it('give the time the same way in the facts, the instructions and the note under them', () => {
    const exam = intro(
      createElement(AssessmentIntro, {
        back: { to: '/units', label: 'Course' },
        eyebrow: 'Course exam',
        title: 'Exam',
        lead: 'Lead line.',
        questions: 72,
        marks: 216,
        minutes: 135,
        rules: timedRules('exam'),
        startLabel: 'Start exam',
        onStart: () => {},
      }),
    )
    const said = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    const time = formatDuration(135)
    expect(time).toBe('2 h 15 min')
    // no-break spaces inside "2 h" and "15 min" (keepTogether), so the narrow column breaks only between them
    expect(exam).toMatch(/grid-row-cols[^>]*><div class="[^"]*text-label[^"]*">2 h 15 min<\/div>/)
    expect(said(exam)).toContain(`Time limit: ${time} · Total: 216 marks`)
    // longer than the target: coverage set the length
    expect(said(timeNote(135, 90, 'exam', false, true) ?? '')).toBe(`This exam runs ${time} instead of the usual 1 h 30 min so that it covers every part of each lesson.`)
    // shorter: only some lessons are recorded
    expect(said(timeNote(30, 45, 'test', true, false) ?? '')).toBe('Shorter than the usual 45 min because only some lessons are recorded so far.')
    expect(timeNote(45, 45, 'test', true, true)).toBeNull()
  })

  it('keep the limit and the total each on one line in the instructions row, so a phone wraps between them only', () => {
    // never "Total: 206" / "marks" or "Total:" / "206 marks"; the dot ends the first line (keepSeparator's no-break space)
    expect(html).toMatch(/<span class="whitespace-nowrap">Time limit: (?:<!-- -->)?45 min<\/span> · <span class="whitespace-nowrap">Total: (?:<!-- -->)?74 marks<\/span>/)
  })

  it('format a time with the homepage rows’ own keepTogether (one copy, so the two never drift apart)', () => {
    expect(keepTogether).toBe(rowsKeepTogether)
  })

  it('never start a wrapped eyebrow with the " · " separator', () => {
    expect(html).toContain('Unit 1 test · practice version')
  })

  it('show no scroll effects: the title is there at once (no reveal)', () => {
    for (const file of ['../assessment/AssessmentIntro.tsx', '../../pages/PracticePage.tsx', '../../pages/ReviewPage.tsx']) {
      const page = src(file)
      expect(page, file).not.toMatch(/use(Reveal|StaggerIn|Parallax|FadeIn|Expand|StagePage|StageSection)\b/)
      for (const header of page.match(/<PageHeader[\s\S]*?\/>/g) ?? []) expect(header, file).toContain('reveal={false}')
    }
  })
})

describe('the dev pages', () => {
  it('load the site’s fonts (Inter Tight and JetBrains Mono), as index.html does', () => {
    for (const page of ['./__dev__/gallery.html', './__dev__/ontario.html']) {
      const html = read(page)
      expect(html, page).toContain('family=Inter+Tight')
      expect(html, page).toContain('family=JetBrains+Mono')
      expect(html, page).not.toMatch(/Figtree|Bricolage/)
    }
  })
})
