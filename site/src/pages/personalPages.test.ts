/**
 * My progress, Settings, Account, Privacy, the 404 and the route error screen in the new look
 * (docs/REDESIGN.md section 6), rendered to static markup (the tests run without a DOM): one title
 * each, in the large size (owner, Nov 28: much smaller than the huge one it was), the ways out of the error pages, 44 px choices with a tick on the chosen one, lesson
 * rows whose link covers the row, errors in words with an icon, no em dashes, and no focus outline
 * taken away without a replacement.
 */
import { createElement, type ComponentType, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { RouteError } from '../components/layout/RouteError'
import { CourseLessons } from '../components/progress/CourseLessons'
import { PageSection, SideSection } from '../components/progress/PageSections'
import { PracticeHistory } from '../components/progress/SessionHistory'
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
/** The text of the page's h1, if it is in the large size. */
const pageTitle = (html: string) => /<h1[^>]*class="[^"]*\btext-large\b[^"]*"[^>]*>([^<]*)<\/h1>/.exec(html)?.[1]

const PAGES: { name: string; page: ComponentType; title: string }[] = [
  { name: 'My progress', page: ProgressPage, title: 'My progress' },
  { name: 'Settings', page: SettingsPage, title: 'Settings' },
  { name: 'Account', page: AccountPage, title: 'Save your progress' },
  { name: 'Privacy', page: PrivacyPage, title: 'Privacy' },
  { name: '404', page: NotFoundPage, title: 'This page went off on a tangent.' },
]

describe('the pages', () => {
  for (const { name, page, title } of PAGES) {
    it(`${name}: one h1, in the large size (never the huge one), and no em dashes`, () => {
      const html = render(page)
      expect(html.match(/<h1/g), name).toHaveLength(1)
      expect(pageTitle(html), name).toBe(title)
      expect(html, name).not.toMatch(/<h1[^>]*\btext-huge\b/)
      expect(textOf(html), name).not.toContain(EM_DASH)
    })
  }

  it('My progress, for a new student: the way to Settings and where to start, and no line under the title', () => {
    const html = render(ProgressPage)
    expect(textOf(html)).toContain('Your progress shows up here')
    expect(textOf(html)).not.toContain('What you’ve watched, practiced and tested')
    expect(html).toMatch(/<a [^>]*href="\/settings"[^>]*>.*Settings<\/a>/)
    expect(html).toMatch(/<a [^>]*href="\/units"[^>]*>All units<\/a>/)
  })
})

describe('Settings', () => {
  it('says once, under the title, that settings are saved on this device', () => {
    const text = textOf(render(SettingsPage))
    expect(text).toContain('Settings are saved on this device. You don’t need an account for any of them.')
    expect(text.match(/Settings are saved on this device/g)).toHaveLength(1)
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

  it('the route error screen: a large title, plain words, a reload and links home and to the units', async () => {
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
    expect(pageTitle(html)).toBe('Something went wrong on this page.')
    const text = textOf(html)
    expect(text).toContain('Your progress is still saved on this device.')
    expect(text).toContain('Reload the page')
    expect(text).not.toContain('test crash')
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>.*Back to home<\/a>/)
    expect(html).toMatch(/<a [^>]*href="\/units"[^>]*>.*All units.*<\/a>/)
    expect(text).not.toContain(EM_DASH)
  })
})

/** Every h2 with its own classes, its parent's tag and classes, and every ancestor's classes (a small tag walk over the markup). */
function h2Context(html: string): { cls: string[]; parent: string; parentCls: string[]; ancestorCls: string[] }[] {
  const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'source', 'col', 'area', 'wbr'])
  const unescape = (s: string) => s.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')
  const stack: { tag: string; cls: string[] }[] = []
  const out: { cls: string[]; parent: string; parentCls: string[]; ancestorCls: string[] }[] = []
  for (const [, close, tag, attrs, self] of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
    if (close) {
      const i = stack.map((s) => s.tag).lastIndexOf(tag)
      if (i >= 0) stack.length = i
      continue
    }
    const cls = unescape(/\bclass="([^"]*)"/.exec(attrs)?.[1] ?? '')
      .split(/\s+/)
      .filter(Boolean)
    if (tag === 'h2') out.push({ cls, parent: stack.at(-1)?.tag ?? '', parentCls: stack.at(-1)?.cls ?? [], ancestorCls: stack.flatMap((s) => s.cls) })
    if (!self && !VOID.has(tag)) stack.push({ tag, cls })
  }
  return out
}

/** A font-size utility at any breakpoint or variant: text-medium, md:text-label, sm:text-2xl, text-[1.375rem]... */
const SIZE_CLASS = /^(?:[^:]+:)*text-(?:huge|large|medium|label|body|xs|sm|base|lg|\d?xl|\[[\d.]+(?:rem|px|em)\])$/
/** An ancestor's arbitrary variant that reaches into a section's title or grid ([&>section>h2]:..., [&>section]:grid-cols-...). */
const REACHES_IN = /\[&[^\]]*(?:h2|section)[^\]]*\]:/

describe('section titles', () => {
  // every section title is in the medium size at every width (owner, Nov 28) by its own classes alone:
  // one size class, text-medium, with no smaller or larger size at any breakpoint, and no page reaching in
  // to change it. A SideSection's title sits above its group below 85rem and in the left label column
  // from 85rem, where "Anonymous" fits it in that size; never in that column from 768 px.
  const LEFT_FROM_85REM = 'min-[85rem]:grid-cols-[var(--left-col)_minmax(0,1fr)]'
  const pages = PAGES
  for (const { name, page } of pages) {
    it(`${name}: every h2 is a section title in the medium size at every width`, () => {
      const headings = h2Context(render(page))
      if (name === 'Settings' || name === 'Privacy') expect(headings.length, name).toBeGreaterThanOrEqual(4)
      for (const h of headings) {
        expect(h.cls.filter((c) => SIZE_CLASS.test(c)), name).toEqual(['text-medium'])
        expect(h.ancestorCls.filter((c) => REACHES_IN.test(c)), name).toEqual([])
      }
    })
  }

  for (const { name, page } of PAGES.filter((p) => p.name === 'Settings' || p.name === 'Privacy')) {
    it(`${name}: each group's title is above it below 85rem and in the left column from 85rem`, () => {
      for (const h of h2Context(render(page))) {
        expect(h.parent, name).toBe('section')
        expect(h.parentCls, name).toEqual(expect.arrayContaining(['grid', 'grid-cols-1', LEFT_FROM_85REM]))
        // a column layout at any smaller breakpoint would squeeze a medium title into the narrow column
        expect(h.parentCls.filter((c) => /grid-cols-/.test(c) && c !== 'grid-cols-1' && c !== LEFT_FROM_85REM), name).toEqual([])
      }
    })
  }

  it('SideSection and PageSection title in the medium size on their own, wherever they are used', () => {
    // (children as createElement's own argument; the cast is only for the props type, which lists them)
    const titled = (title: string) => ({ title }) as { title: string; children: ReactNode }
    const html = renderToStaticMarkup(
      createElement('div', null, createElement(SideSection, titled('Anonymous counts'), 'x'), createElement(PageSection, titled('Lessons'), 'y')),
    )
    const headings = h2Context(html)
    expect(headings).toHaveLength(2)
    for (const h of headings) expect(h.cls.filter((c) => SIZE_CLASS.test(c))).toEqual(['text-medium'])
    expect(headings[0].parentCls).toEqual(expect.arrayContaining(['grid-cols-1', LEFT_FROM_85REM]))
  })

  it('the size check itself sees the sizes it must reject', () => {
    for (const c of ['md:text-label', 'text-label', 'sm:text-2xl', 'text-[1.375rem]', 'min-[85rem]:text-large', 'text-sm']) expect(SIZE_CLASS.test(c), c).toBe(true)
    for (const c of ['text-ink', 'text-muted', 'text-brand-ink', 'text-left']) expect(SIZE_CLASS.test(c), c).toBe(false)
    // (written in two parts so Tailwind, which scans this file too, doesn't build CSS for them)
    expect(REACHES_IN.test('md:[&>section>h2]' + ':text-medium')).toBe(true)
    expect(REACHES_IN.test('min-[85rem]:[&>section]' + ':grid-cols-1')).toBe(true)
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

  it('My progress: each lesson in Lessons is a row at least 48 px tall that its link covers', () => {
    const course = courses[0]
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CourseLessons, { course, state: createEmptyProgress() })))
    const ready = course.units.flatMap((u) => u.lessons.filter((l) => l.status === 'ready'))
    // a lesson's row is a list item on the row grid (its unit's item holds the unit's title and counts)
    const rows = [...html.matchAll(/<li class="([^"]*\bgrid-row-cols\b[^"]*)">(?:(?!<\/li>).)*?<a [^>]*class="([^"]*)"[^>]*>([^<]*)<\/a>/g)]
    expect(rows.map((m) => m[3].replace(/&amp;/g, '&'))).toEqual(ready.map((l) => l.title))
    for (const [, li, link] of rows) {
      expect(li.split(' ')).toEqual(expect.arrayContaining(['relative', 'min-h-12']))
      expect(link.split(' ')).toEqual(expect.arrayContaining(['after:absolute', 'after:inset-0']))
    }
  })
})

describe('My progress rows', () => {
  const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.status === 'ready')!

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
