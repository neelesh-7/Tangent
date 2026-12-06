/**
 * The progress tags are the redesign's outline tags (docs/REDESIGN.md section 3: no grey-filled
 * pills): the home page's weekly streak beside the white review pill, a practice row's "Review"
 * and "Bonus earned", and a mistake's "To fix". White text at 4.5:1 and a form-field border at 3:1
 * on the page and both panels, in both themes. The streak is no link: no hover look, only the
 * keyboard focus ring. Rendered to static markup (the tests run without a DOM).
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import css from '../../index.css?raw'
import { createEmptyProgress } from '../../lib/progress/state'
import type { Attempt, SessionRecord } from '../../lib/progress/types'
import { MistakeCard } from './MistakeCard'
import { PracticeHistory } from './SessionHistory'
import { WeeklyStreakChip } from './WeeklyStreak'

const render = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))
const classesOf = (s: string) => s.split(/\s+/).filter(Boolean)

// ---------------------------------------------------------------------------
// Tokens and contrast (as ui/kit.test.ts reads them)
// ---------------------------------------------------------------------------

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
function block(opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  if (start < 0) throw new Error(`index.css has no "${opener}" block`)
  const body = css.slice(start, css.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}
const LIGHT = block('@theme {')
const THEMES = [
  { name: 'grey', colours: LIGHT },
  { name: 'graphite', colours: { ...LIGHT, ...block(":root[data-theme='dark'] {") } },
  { name: 'graphite (device setting)', colours: { ...LIGHT, ...block(":root:not([data-theme='light']) {") } },
]
const PAGE = ['canvas', 'surface', 'surface-2']

/** Low pairs of an outline tag: its text on the page and panels (4.5:1) and its border there (3:1). */
function outlineProblems(name: string, classes: string[]): string[] {
  const token = (utility: string) => classes.map((c) => new RegExp(`^${utility}-([a-z][\\w-]*)$`).exec(c)?.[1]).find((t) => t !== undefined && t in LIGHT)
  const text = token('text')
  const border = token('border')
  if (!text || !border) return [`${name}: no text or border colour`]
  const low: string[] = []
  for (const theme of THEMES) {
    for (const bg of PAGE) {
      const t = contrast(theme.colours[text], theme.colours[bg])
      const b = contrast(theme.colours[border], theme.colours[bg])
      if (t < 4.5) low.push(`${theme.name}: ${name} text-${text} on ${bg} is ${t.toFixed(2)}:1`)
      if (b < 3) low.push(`${theme.name}: ${name} border-${border} on ${bg} is ${b.toFixed(2)}:1`)
    }
  }
  return low
}

/** The outline Badge's tone (ui/Badge.tsx), without a fill of its own. */
function expectOutlineTag(name: string, classes: string[]) {
  expect(classes, name).toEqual(expect.arrayContaining(['rounded-full', 'border', 'border-field', 'text-ink']))
  expect(classes.filter((c) => /^bg-(?!transparent$)/.test(c) || /^shadow/.test(c)), name).toEqual([])
  expect(outlineProblems(name, classes)).toEqual([])
}

// ---------------------------------------------------------------------------

describe('the home page’s weekly streak', () => {
  const now = Date.now()
  const state = createEmptyProgress('t', 0)
  state.sessions = [{ id: 's1', mode: 'practice', lessonId: 'L1', startedAt: now - 120_000, finishedAt: now - 60_000, total: 1, correct: 1, attemptIds: ['a1'] }]
  const html = render(createElement(WeeklyStreakChip, { state }))
  const button = /<button [^>]*class="([^"]*)"[^>]*>(.*?)<\/button>/.exec(html)

  it('is an outline tag, as tall as the white review pill beside it', () => {
    expect(button?.[2].replace(/<[^>]+>/g, '')).toBe('1-week streak')
    const classes = classesOf(button?.[1] ?? '')
    expectOutlineTag('streak', classes)
    for (const c of ['min-h-11', 'px-4', 'py-1.5', 'text-sm', 'font-medium']) expect(classes, c).toContain(c)
  })

  it('has no hover look (it isn’t a link), only the keyboard focus ring', () => {
    const classes = classesOf(button?.[1] ?? '')
    expect(classes.filter((c) => c.startsWith('hover:') || c.startsWith('active:'))).toEqual([])
    expect(classes).toEqual(expect.arrayContaining(['focus-visible:outline-2', 'focus-visible:outline-offset-2', 'focus-visible:outline-brand-500']))
  })

  it('shows nothing before the first counted week', () => {
    expect(render(createElement(WeeklyStreakChip, { state: createEmptyProgress('t', 0) }))).toBe('')
  })
})

describe('a practice row’s tags', () => {
  const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.practice)!
  const session = (id: string, over: Partial<SessionRecord>): SessionRecord => ({
    id,
    mode: 'practice',
    lessonId: lesson.id,
    startedAt: 1_000,
    finishedAt: 2_000,
    total: 5,
    correct: 5,
    attemptIds: [],
    ...over,
  })
  const html = render(
    createElement(PracticeHistory, {
      sessions: [session('r', { mode: 'review' }), session('b', { bonusRedeemed: true })],
      practiceSec: new Map(),
    }),
  )
  const tag = (label: string) => classesOf(new RegExp(`<span [^>]*class="([^"]*)"[^>]*>${label}</span>`).exec(html)?.[1] ?? '')

  it('draws "Review" and "Bonus earned" as outline pills, not grey-filled ones', () => {
    expect(tag('Review').length).toBeGreaterThan(0)
    expect(tag('Bonus earned').length).toBeGreaterThan(0)
    expectOutlineTag('Review', tag('Review'))
    expectOutlineTag('Bonus earned', tag('Bonus earned'))
  })
})

describe('a mistake’s "To fix" tag', () => {
  const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.practice && l.skills.length > 0)!
  const attempt: Attempt = {
    id: 'm1',
    ts: 1_000,
    sessionId: 's1',
    mode: 'practice',
    lessonId: lesson.id,
    skillId: lesson.skills[0],
    seed: 1,
    difficulty: 1,
    correct: false,
    timeSec: 20,
    parts: [{ partId: 'a', promptSnapshot: 'Differentiate.', correct: false, response: { kind: 'expression', latex: 'x' }, responseLatex: 'x', correctLatex: '2x' }],
    stemSnapshot: 'Let $f(x) = x^2$.',
  }

  it('is an outline pill like a practice row’s "Review", only on a mistake still to fix', () => {
    const html = render(createElement(MistakeCard, { attempt, toFix: true }))
    const tag = classesOf(/<span [^>]*class="([^"]*)"[^>]*>To fix<\/span>/.exec(html)?.[1] ?? '')
    expect(tag.length).toBeGreaterThan(0)
    expectOutlineTag('To fix', tag)
    expect(render(createElement(MistakeCard, { attempt }))).not.toContain('To fix')
  })
})
