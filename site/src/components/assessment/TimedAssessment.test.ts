/**
 * The running test's sticky status bar: once Start is pressed it holds the only visible copy of the
 * title (the h1 is sr-only), so the title is never cut off. On a phone it takes a row of its own
 * ("Unit 3 test · Derivatives of ..."), wrapping as needed, above the timer and Hand in; from sm up
 * the label sits over it beside them. The question anchor's scroll margin follows the bar's
 * measured height, so a taller bar still leaves the question below it.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { courses } from '../../content/index'
import { buildUnitTest } from '../../engine/assessments'
import { assessmentKeys, type AssessmentActiveState } from './storage'
import { TimedAssessment } from './TimedAssessment'

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v))
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
}

const course = courses[0]
const unit = course?.units.find((u) => u.id === 'mcv4u.u1')
const LONG = 'Derivatives of Exponential & Logarithmic Functions'

let local: MemoryStorage
beforeEach(() => {
  local = new MemoryStorage()
  vi.stubGlobal('window', { localStorage: local, sessionStorage: new MemoryStorage() })
})
afterEach(() => vi.unstubAllGlobals())

/** Renders a unit test that is already running (saved as active, as after Start). */
function runningBar(label: string, title: string) {
  if (!unit) throw new Error('unit 1 is missing')
  const key = assessmentKeys.unitTest(unit.id)
  const refs = buildUnitTest(unit)
  const now = Date.now()
  const state: AssessmentActiveState = {
    v: 1,
    phase: 'active',
    key,
    sessionId: 'session-1',
    refs,
    responses: refs.map(() => ({})),
    flags: refs.map(() => false),
    current: 0,
    startedAt: now,
    timeLimitSec: 45 * 60,
    timeSpent: refs.map(() => 0),
    currentSince: now,
  }
  local.setItem(`tangent.assessment.v1.${key}`, JSON.stringify(state))
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(TimedAssessment, {
        storageKey: key,
        mode: 'unit-test',
        scope: { kind: 'unit', id: unit.id },
        build: () => buildUnitTest(unit),
        minutes: 45,
        noun: 'test',
        label,
        title,
        course,
        back: { to: '/units', label: 'Back to Unit 1' },
        renderIntro: () => null,
      }),
    ),
  )
  const bar = /<div class="sticky top-\(--app-header-h\)[^"]*">([\s\S]*?)<\/button><\/div><\/div>/.exec(html)?.[1] ?? ''
  const titleP = /<p data-status-title="true" class="([^"]*)">([\s\S]*?)<\/p>/.exec(bar)
  return { html, bar, titleClass: titleP?.[1] ?? '', titleHtml: titleP?.[2] ?? '' }
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, '’')
    .replace(/\s+/g, ' ')
    .trim()

describe('running test status bar', () => {
  it('shows the whole title with its label, and never truncates it', () => {
    const { bar, titleClass, titleHtml } = runningBar('Unit 3 test', LONG)
    expect(bar).toContain('role="timer"')
    expect(bar).toContain('Hand in')
    expect(text(titleHtml)).toBe(`Unit 3 test · ${LONG}`)
    expect(bar).not.toMatch(/\btruncate\b|line-clamp|text-ellipsis/)
    // wraps (and breaks a word that is too long for a 320 px screen rather than running off it)
    expect(titleClass).toMatch(/\bbreak-words\b/)
  })

  it('gives the title its own row on a phone, above the timer and Hand in, and keeps one row from sm up', () => {
    const { bar, titleClass, titleHtml } = runningBar('Unit 1 test', 'Derivatives')
    expect(bar).toMatch(/class="[^"]*\bflex flex-wrap\b[^"]*\bsm:flex-nowrap\b[^"]*"/)
    expect(titleClass.split(' ')).toEqual(expect.arrayContaining(['w-full', 'sm:w-auto', 'sm:min-w-0', 'sm:flex-1']))
    // the timer starts the second row on a phone; Hand in keeps its 44 px pill and never shrinks
    expect(bar).toMatch(/role="timer"[^>]*class="[^"]*\bmax-sm:mr-auto\b/)
    expect(bar).toMatch(/<button[^>]*class="[^"]*\bh-11\b[^"]*\bshrink-0\b[^"]*"[^>]*>(?:<span[^>]*>)?Hand in/)
    // the label: inline before the title on a phone (the " · " is visual only), over it from sm up
    expect(titleHtml).toMatch(/^<span class="[^"]*\bsm:block\b[^"]*">Unit 1 test<\/span>/)
    expect(titleHtml).toMatch(/<span aria-hidden="true" class="[^"]*\bsm:hidden\b[^"]*"> · <\/span>Derivatives$/)
  })

  it('keeps the title for screen readers in the h1, and the question anchor below the bar at its measured height', () => {
    const { html } = runningBar('Unit 1 test', 'Derivatives')
    expect(html).toMatch(/<h1 class="sr-only">Unit 1 test: Derivatives<\/h1>/)
    expect(html).toContain('scroll-mt-[calc(var(--app-header-h,3.5rem)+var(--tg-status-h,4rem)+1rem)]')
    expect(html).toContain('[&amp;_:focus]:scroll-mt-(--tg-status-h)')
  })
})
