/**
 * My progress, Settings, Account, Privacy, the 404 and the route error screen in the new look
 * (docs/REDESIGN.md section 6), rendered to static markup (the tests run without a DOM): one huge
 * title each, the ways out of the error pages, 44 px choices with a tick on the chosen one, lesson
 * rows whose link covers the row, errors in words with an icon, no em dashes, and no focus outline
 * taken away without a replacement.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { RouteError } from '../components/layout/RouteError'
import { CourseMasteryCard } from '../components/progress/CourseMasteryCard'
import { PracticeHistory } from '../components/progress/SessionHistory'
import { WeakSpots } from '../components/progress/WeakSpots'
import * as syncStatus from '../components/account/syncStatus'
import { courses } from '../content'
import { createEmptyProgress } from '../lib/progress/state'
import type { SessionRecord } from '../lib/progress/types'
import AccountPage from './AccountPage'
import NotFoundPage from './NotFoundPage'
import PrivacyPage from './PrivacyPage'
import ProgressPage from './ProgressPage'
import SettingsPage from './SettingsPage'

const EM_DASH = String.fromCharCode(0x2014)

const render = (page: ComponentType) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(page)))
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
/** The text of the page's h1, if it is in the huge size. */
const hugeTitle = (html: string) => /<h1[^>]*class="[^"]*\btext-huge\b[^"]*"[^>]*>([^<]*)<\/h1>/.exec(html)?.[1]

const PAGES: { name: string; page: ComponentType; title: string }[] = [
  { name: 'My progress', page: ProgressPage, title: 'My progress' },
  { name: 'Settings', page: SettingsPage, title: 'Settings' },
  { name: 'Account', page: AccountPage, title: 'Save your progress' },
  { name: 'Privacy', page: PrivacyPage, title: 'Privacy' },
  { name: '404', page: NotFoundPage, title: 'This page went off on a tangent.' },
]

describe('the pages', () => {
  for (const { name, page, title } of PAGES) {
    it(`${name}: one h1, in the huge size, and no em dashes`, () => {
      const html = render(page)
      expect(html.match(/<h1/g), name).toHaveLength(1)
      expect(hugeTitle(html), name).toBe(title)
      expect(textOf(html), name).not.toContain(EM_DASH)
    })
  }

  it('My progress, for a new student: the way to Settings and where to start', () => {
    const html = render(ProgressPage)
    expect(textOf(html)).toContain('Your progress shows up here')
    expect(html).toMatch(/<a [^>]*href="\/settings"[^>]*>.*Settings<\/a>/)
    expect(html).toMatch(/<a [^>]*href="\/units"[^>]*>All units<\/a>/)
  })
})

describe('the error pages', () => {
  it('the 404 says so in the label column and links home and to the units', () => {
    const html = render(NotFoundPage)
    expect(textOf(html)).toContain('Error 404')
    expect(textOf(html)).toContain('We couldn’t find what you were looking for.')
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>.*Back to home<\/a>/)
    expect(html).toMatch(/<a [^>]*href="\/units"[^>]*>.*All units.*<\/a>/)
  })

  it('the route error screen: a huge title, plain words, a reload and links home and to the units', async () => {
    const router = createMemoryRouter([
      {
        path: '/',
        loader: () => {
          throw new Error('test crash')
        },
        element: createElement('div'),
        errorElement: createElement(RouteError),
      },
    ])
    for (let i = 0; i < 50 && !router.state.initialized; i++) await new Promise((r) => setTimeout(r, 10))
    const html = renderToStaticMarkup(createElement(RouterProvider, { router }))
    router.dispose()
    expect(hugeTitle(html)).toBe('Something went wrong on this page.')
    const text = textOf(html)
    expect(text).toContain('Your progress is still saved on this device.')
    expect(text).toContain('Reload the page')
    expect(text).not.toContain('test crash')
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>.*Back to home<\/a>/)
    expect(html).toMatch(/<a [^>]*href="\/units"[^>]*>.*All units.*<\/a>/)
    expect(text).not.toContain(EM_DASH)
  })
})

describe('touch targets', () => {
  it('Settings: every choice is a 44 px pill, and the chosen one carries a tick as well as its fill', () => {
    const html = render(SettingsPage)
    const labels = [...html.matchAll(/<label class="([^"]*)"><input type="radio"[^>]*>(.*?)<\/label>/g)]
    // theme (3), reduce motion (2), video quality (3)
    expect(labels).toHaveLength(8)
    for (const [, classes] of labels) expect(classes.split(' ')).toEqual(expect.arrayContaining(['min-h-11', 'rounded-full']))
    const chosen = labels.filter(([, classes]) => classes.split(' ').includes('bg-brand-600'))
    expect(chosen).toHaveLength(3)
    for (const [, , inner] of chosen) expect(inner).toMatch(/^<svg /)
    for (const [, classes, inner] of labels) if (!classes.split(' ').includes('bg-brand-600')) expect(inner).not.toContain('<svg')
  })

  it('My progress: each lesson in course mastery is a row at least 48 px tall that its link covers', () => {
    const course = courses[0]
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CourseMasteryCard, { course, state: createEmptyProgress() })))
    const ready = course.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready'))
    // a lesson's row is a list item on the row grid (its unit's item holds the unit's title and bar)
    const rows = [...html.matchAll(/<li class="([^"]*\bgrid-row-cols\b[^"]*)">(?:(?!<\/li>).)*?<a [^>]*class="([^"]*)"[^>]*>([^<]*)<\/a>/g)]
    expect(rows.map((m) => m[3].replace(/&amp;/g, '&'))).toEqual(ready.map((l) => l.title))
    for (const [, li, link] of rows) {
      expect(li.split(' ')).toEqual(expect.arrayContaining(['relative', 'min-h-12']))
      expect(link.split(' ')).toEqual(expect.arrayContaining(['after:absolute', 'after:inset-0']))
    }
  })
})

describe('My progress rows', () => {
  const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.status === 'ready' && l.skills.length > 0)!
  const skillId = lesson.skills[0]

  it('weak spots: the ×N count on a mistake chip is drawn at full strength (80% fell under 4.5:1)', () => {
    const state = createEmptyProgress()
    state.skills[skillId] = {
      skillId,
      level: 'attempted',
      correct: 1,
      total: 4,
      streak: 0,
      lastSeen: 1,
      misconceptions: { 'test.open': 3, 'test.fixed': 2 },
      openMisconceptions: ['test.open'],
    }
    const weak = [
      {
        skillId,
        lessonId: lesson.id,
        accuracy: 0.25,
        wrong: 3,
        topMisconceptions: [
          { id: 'test.open', label: 'Open mistake', count: 3 },
          { id: 'test.fixed', label: 'Fixed mistake', count: 2 },
        ],
      },
    ]
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(WeakSpots, { state, weak })))
    const counts = [...html.matchAll(/<span aria-hidden="true" class="([^"]*)">×(\d+)<\/span>/g)]
    expect(counts.map((m) => m[2])).toEqual(['3', '2'])
    for (const [, classes] of counts) expect(classes).not.toMatch(/(^|\s)opacity-/)
  })

  it('practice history: the score says "right" and the time says what it is to a screen reader', () => {
    const session: SessionRecord = {
      id: 's1',
      mode: 'practice',
      lessonId: lesson.id,
      startedAt: Date.UTC(2026, 10, 2, 15),
      finishedAt: Date.UTC(2026, 10, 2, 15, 4),
      total: 7,
      correct: 6,
      attemptIds: [],
    }
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PracticeHistory, { sessions: [session], practiceSec: new Map([['s1', 240]]) })))
    const text = textOf(html)
    expect(text).toMatch(/6\/7 right/)
    expect(text).toMatch(/7 questions Time spent: 4 min/)
    expect(html).toContain('<span class="sr-only"> right</span>')
    expect(html).toContain('<span class="sr-only">Time spent: </span>')
  })
})

describe('the source of these pages', () => {
  const sources = import.meta.glob<string>(
    [
      './ProgressPage.tsx',
      './SettingsPage.tsx',
      './AccountPage.tsx',
      './PrivacyPage.tsx',
      '../components/progress/*.tsx',
      '../components/account/*.tsx',
      '../components/layout/NotFoundView.tsx',
      '../components/layout/RouteError.tsx',
    ],
    { query: '?raw', import: 'default', eager: true },
  )

  it('never takes the focus outline away without drawing one of its own', () => {
    const bad: string[] = []
    for (const [file, text] of Object.entries(sources)) {
      // class strings: quoted, on one line, no braces (so an apostrophe in a comment never starts one)
      for (const m of text.matchAll(/(['"`])([^'"`\n{}]*)\1/g)) {
        const classes = m[2].split(/\s+/)
        const removes = classes.some((c) => /(^|:)outline-(none|hidden)$/.test(c))
        const draws = classes.some((c) => /^(focus-visible:after:outline-2|focus-visible:after:outline)/.test(c))
        if (removes && !draws) bad.push(`${file}: ${m[2]}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('says every form error in words with an icon, not with a red border alone', () => {
    const files = ['../components/account/AccountForm.tsx', '../components/account/ChangePasswordForm.tsx', '../components/account/DeleteAccountPanel.tsx', '../components/progress/DataControls.tsx']
    for (const file of files) {
      const text = sources[file] ?? ''
      // an element whose text is in the danger colour (not text-danger-mark, the icons' own colour)
      const errors = [...text.matchAll(/className="[^"]*\btext-danger(?![\w-])[^"]*"[^>]*>\s*(<\w+)/g)]
      expect(errors.length, file).toBeGreaterThan(0)
      for (const m of errors) expect(m[1], file).toBe('<AlertIcon')
    }
  })

  it('keeps the toast’s dismiss button at 44 px, with a focus outline that shows on the white toast', () => {
    const toaster = sources['../components/account/Toaster.tsx'] ?? ''
    const button = /<button[\s\S]*?aria-label="Dismiss"/.exec(toaster)?.[0] ?? ''
    expect(button).toContain('size-11')
    expect(button).toContain('focus-visible:outline-on-brand')
  })

  it('moves focus on when a sign-up, sign-in or sign-out removes the control that was pressed', () => {
    // My progress: the banner's "Create a free account" unmounts once signed in, so the dialog needs a fallback
    const progress = sources['./ProgressPage.tsx'] ?? ''
    const dialogs = [...progress.matchAll(/<AccountDialog\b[\s\S]*?\/>/g)].map((m) => m[0])
    expect(dialogs.length).toBeGreaterThan(0)
    for (const d of dialogs) expect(d).toMatch(/finalFocus=\{\(\) => focusableTitle\(PAGE_TITLE_ID\)\}/)
    // Settings: "Sign out" swaps the Account group to its signed-out view, whose link then takes focus
    const settings = sources['./SettingsPage.tsx'] ?? ''
    expect(settings).toMatch(/<Link ref=\{signedOutLinkRef\} to="\/account"/)
    expect(settings).toMatch(/focusAfterSignOut\.current = true\s+try \{\s+await signOut\(\)/)
    expect(settings).toMatch(/signedOutLinkRef\.current\?\.focus\(\)/)
  })

  it('has no near-white sync dots left (the account chip and badge take the -mark colours)', () => {
    expect(Object.keys(syncStatus)).toEqual(['SYNC_LABEL'])
    const badge = sources['../components/account/SyncStatusBadge.tsx'] ?? ''
    for (const mark of ['bg-success-mark', 'bg-warning-mark', 'bg-danger-mark']) expect(badge).toContain(mark)
  })
})
