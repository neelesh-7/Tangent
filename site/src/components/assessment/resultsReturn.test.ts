/**
 * When a unit test's or the exam's results come back, and what the start screen does after Retake.
 *
 * Browser check of a production build, Dec 4: after handing in the exam and leaving by a full page
 * load in the same tab (a typed address, a bookmark), "Take the exam again" on the home page, or the
 * Unit 1 test link after the same with Unit 1, opened the old results again: sessionStorage still
 * held them, as only the unmount cleanup (leaving by a link) cleared them. Results now come back on
 * a reload of the test's own page only. And after "Retake with new questions" the start screen kept
 * the scroll of the results and left focus on the page: it now opens at the top with focus on its
 * title (or on the notice above it, after a run handed in in another tab).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { courses } from '../../content/index'
import { checkProblem } from '../../engine/api'
import { buildUnitTest } from '../../engine/assessments'
import { generateEntries } from '../problem/problemSet'
import { normaliseResponses } from '../problem/responses'
import introSrc from './AssessmentIntro.tsx?raw'
import { focusIntroTitle } from './introFocus'
import introPartsSrc from './introParts.tsx?raw'
import { assessmentKeys, isReloadOfThisPage, type AssessmentActiveState, type AssessmentRef, type AssessmentResultsState } from './storage'
import { TimedAssessment } from './TimedAssessment'
import timedSrc from './TimedAssessment.tsx?raw'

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

const ORIGIN = 'https://stayonthetangent.ca'
const TEST_PATH = '/test/derivatives'

let local: MemoryStorage
let session: MemoryStorage

/**
 * This tab: the page it is on now (`here`), and how the browser loaded the document (`type`, at the
 * address `loaded`); `discarded` is a phone bringing back a tab it had discarded.
 */
function tab({ here = TEST_PATH, type, loaded = here, discarded }: { here?: string; type?: string; loaded?: string; discarded?: boolean }) {
  vi.stubGlobal('window', { localStorage: local, sessionStorage: session, location: { pathname: here } })
  vi.stubGlobal('performance', {
    getEntriesByType: (kind: string) => (kind === 'navigation' && type ? [{ type, name: `${ORIGIN}${loaded}` }] : []),
  })
  vi.stubGlobal('document', discarded === undefined ? {} : { wasDiscarded: discarded })
}

beforeEach(() => {
  local = new MemoryStorage()
  session = new MemoryStorage()
})
afterEach(() => vi.unstubAllGlobals())

describe('isReloadOfThisPage', () => {
  it('is true for a refresh of the page the learner is on, with or without a closing slash', () => {
    tab({ type: 'reload' })
    expect(isReloadOfThisPage()).toBe(true)
    tab({ type: 'reload', loaded: `${TEST_PATH}/` })
    expect(isReloadOfThisPage()).toBe(true)
  })

  it('is false once the learner left by a full page load and came back by any way but a reload', () => {
    // a typed address or a bookmark, then a link back here inside the app
    tab({ type: 'navigate', loaded: '/' })
    expect(isReloadOfThisPage()).toBe(false)
    // that other page refreshed, then a link here: the reload was of another page
    tab({ type: 'reload', loaded: '/progress' })
    expect(isReloadOfThisPage()).toBe(false)
    // this page's address typed again, or Back to it after leaving
    tab({ type: 'navigate' })
    expect(isReloadOfThisPage()).toBe(false)
    tab({ type: 'back_forward' })
    expect(isReloadOfThisPage()).toBe(false)
  })

  it('is true when a phone brings back a tab it discarded on this page, and only on this page', () => {
    tab({ type: 'navigate', discarded: true })
    expect(isReloadOfThisPage()).toBe(true)
    tab({ type: 'navigate', loaded: '/', discarded: true })
    expect(isReloadOfThisPage()).toBe(false)
  })

  it('keeps the results, as before, where the browser keeps no record of how the page loaded', () => {
    tab({})
    expect(isReloadOfThisPage()).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// The test page itself
// ---------------------------------------------------------------------------

const course = courses[0]
const unit = course?.units.find((u) => u.id === 'mcv4u.u1')
const KEY = assessmentKeys.unitTest('mcv4u.u1')
const INTRO = 'START SCREEN'

function savedResults(): AssessmentResultsState {
  if (!unit) throw new Error('unit 1 is missing')
  const refs = buildUnitTest(unit)
  const { entries } = generateEntries(refs)
  return {
    v: 1,
    phase: 'results',
    key: KEY,
    sessionId: 'session-1',
    refs,
    responses: refs.map(() => ({})),
    results: entries.map((e) => checkProblem(e.problem, normaliseResponses(e.problem, {}))),
    startedAt: 1_000,
    submittedAt: 61_000,
    timeLimitSec: 30 * 60,
    timedOut: false,
  }
}

function savedRun(): AssessmentActiveState {
  if (!unit) throw new Error('unit 1 is missing')
  const refs: AssessmentRef[] = buildUnitTest(unit)
  const now = Date.now()
  return {
    v: 1,
    phase: 'active',
    key: KEY,
    sessionId: 'session-2',
    refs,
    responses: refs.map(() => ({})),
    flags: refs.map(() => false),
    current: 0,
    startedAt: now,
    timeLimitSec: 30 * 60,
    timeSpent: refs.map(() => 0),
    currentSince: now,
  }
}

/** The unit test page's text, as it first renders in this tab. */
function page(): string {
  if (!unit) throw new Error('unit 1 is missing')
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [TEST_PATH] },
      createElement(TimedAssessment, {
        storageKey: KEY,
        mode: 'unit-test',
        scope: { kind: 'unit', id: unit.id },
        build: () => buildUnitTest(unit),
        minutes: 30,
        noun: 'test',
        label: 'Unit 1 test',
        title: 'Derivatives',
        course,
        back: { to: '/course/calculus-and-vectors/derivatives', label: 'Back to Unit 1' },
        renderIntro: () => createElement('h1', null, INTRO),
      }),
    ),
  )
}

describe('a finished test’s results', () => {
  const RESULTS_H1 = '<h1 class="sr-only">Unit 1 test results: Derivatives</h1>'

  it('stay on screen through a refresh of the results page', () => {
    session.setItem(`tangent.assessment.v1.${KEY}`, JSON.stringify(savedResults()))
    tab({ type: 'reload' })
    const html = page()
    expect(html).toContain(RESULTS_H1)
    expect(html).not.toContain(INTRO)
  })

  it('are gone when the test is opened again after leaving by a full page load: the start screen opens', () => {
    for (const how of [{ type: 'navigate', loaded: '/' }, { type: 'reload', loaded: '/course/calculus-and-vectors/derivatives' }, { type: 'navigate' }, { type: 'back_forward' }]) {
      session.setItem(`tangent.assessment.v1.${KEY}`, JSON.stringify(savedResults()))
      tab(how)
      const html = page()
      expect(html, JSON.stringify(how)).toContain(`<h1>${INTRO}</h1>`)
      expect(html, JSON.stringify(how)).not.toContain(RESULTS_H1)
    }
  })

  it('never stop a running test from coming back, after a refresh or any other way back', () => {
    for (const how of [{ type: 'reload' }, { type: 'navigate', loaded: '/' }]) {
      local.setItem(`tangent.assessment.v1.${KEY}`, JSON.stringify(savedRun()))
      tab(how)
      const html = page()
      expect(html, JSON.stringify(how)).toContain('role="timer"')
      expect(html, JSON.stringify(how)).not.toContain(INTRO)
    }
  })

  it('are cleared from the tab when they are not shown (the persist effect clears a key with no state)', () => {
    const src = timedSrc.replace(/\/\/[^\n]*/g, '')
    expect(src).toMatch(/if \(saved\.phase === 'results' && !isReloadOfThisPage\(\)\) return null/)
    expect(src).toMatch(/if \(state\) saveAssessment\(state\)\s*else clearAssessment\(storageKey\)/)
  })
})

describe('the start screen after “Retake with new questions”', () => {
  /**
   * A stand-in for the start screen (its title, and a notice above or below it) and the window's
   * scroll, recording what happens to them.
   */
  function fakeScreen(withTitle = true, notice: 'above' | 'below' | null = null) {
    const log: string[] = []
    const element = (name: string, role: string | null) => {
      const attrs = new Map<string, string>()
      return {
        role,
        attrs,
        tabIndex: 0,
        hasAttribute: (attr: string) => attrs.has(attr),
        focus: (opts?: FocusOptions) => log.push(`focus ${name}${opts?.preventScroll ? ' without scrolling' : ''}`),
      }
    }
    const title = element('title', null)
    const status = element('notice', 'status')
    const order = [notice === 'above' ? status : null, withTitle ? title : null, notice === 'below' ? status : null].filter((el) => el !== null)
    // as in the browser: the first element in the page's order that matches any selector in the list
    const matches = (el: typeof title, selector: string) => (selector === 'h1' && el === title) || (selector === '[role="status"]' && el.role === 'status')
    const root = {
      querySelector: (list: string) => order.find((el) => list.split(',').some((sel) => matches(el, sel.trim()))) ?? null,
    } as unknown as ParentNode
    const scrollTo = (opts: ScrollToOptions) => log.push(`scroll to ${opts.top}`)
    return { log, title, attrs: title.attrs, status, root, scrollTo }
  }

  it('opens at the top of the page with focus on its title, which Tab never stops on', () => {
    const s = fakeScreen()
    expect(focusIntroTitle(s.root, s.scrollTo)).toBe(s.title)
    expect(s.log).toEqual(['scroll to 0', 'focus title without scrolling'])
    expect(s.title.tabIndex).toBe(-1)
  })

  it('keeps a title’s own tabindex, and still goes to the top when the screen has no title', () => {
    const s = fakeScreen()
    s.attrs.set('tabindex', '0')
    focusIntroTitle(s.root, s.scrollTo)
    expect(s.title.tabIndex).toBe(0)
    const none = fakeScreen(false)
    expect(focusIntroTitle(none.root, none.scrollTo)).toBeNull()
    expect(none.log).toEqual(['scroll to 0'])
  })

  it('puts focus on the notice above the title when a run was handed in in another tab, so it is read first', () => {
    const s = fakeScreen(true, 'above')
    expect(focusIntroTitle(s.root, s.scrollTo)).toBe(s.status)
    expect(s.log).toEqual(['scroll to 0', 'focus notice without scrolling'])
    expect(s.status.tabIndex).toBe(-1)
    // a status line further down never pulls the focus past the title
    const below = fakeScreen(true, 'below')
    expect(focusIntroTitle(below.root, below.scrollTo)).toBe(below.title)
    expect(below.log).toEqual(['scroll to 0', 'focus title without scrolling'])
  })

  it('has the notice above the title on the start screen itself (AssessmentIntro)', () => {
    const intro = introSrc.replace(/\/\/[^\n]*/g, '')
    const notice = intro.indexOf('<IntroNotice')
    const header = intro.indexOf('<PageHeader')
    expect(notice).toBeGreaterThan(-1)
    expect(header).toBeGreaterThan(notice)
    expect(introPartsSrc).toMatch(/export function IntroNotice[\s\S]*?<p role="status"/)
  })

  it('is what Retake (and a run handed in in another tab) opens, never a first visit', () => {
    const src = timedSrc.replace(/\/\/[^\n]*/g, '')
    // Retake and "handed in in another tab" both go through toIntro, which asks for the focus
    expect(src).toContain('onRetake={() => toIntro()}')
    expect(src).toMatch(/const onFinishedElsewhere = useCallback\(\(\) => toIntro\(/)
    expect(src).toMatch(/const toIntro = useCallback\([\s\S]*?setIntroShown\(\(n\) => n \+ 1\)[\s\S]*?\[build\],/)
    // the first render (introShown 0) leaves the page as the browser opened it
    expect(src).toMatch(/useState\(0\)/)
    expect(src).toMatch(/useEffect\(\(\) => \{\s*if \(introShown > 0\) focusIntroTitle\(introRef\.current\)\s*\}, \[introShown\]\)/)
  })

  it('finds the title inside the start screen through a wrapper that adds no box', () => {
    tab({})
    const html = page()
    expect(html).toContain(`<div class="contents"><h1>${INTRO}</h1></div>`)
  })
})
