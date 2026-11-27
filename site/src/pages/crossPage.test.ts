/**
 * Things that only show when the redesigned pages are seen together (docs/REDESIGN.md sections 3
 * and 6), pinned after the integration pass:
 * - a page-level state (nothing to review, a locked challenge, a missing test or exam, practice that
 *   is not ready) is a page like the 404 and the start screens: the icon in the left column and a
 *   huge h1, never the small centred EmptyState panel;
 * - the lesson's breadcrumb matches the Unit page's: body text, every link a 44 by 44 px target;
 * - the pinned Up next bar steps aside for the footer, and toasts sit above it;
 * - the admin's range and source pills are 44 px wide on touch, like their height;
 * - a not-started mastery square (unit skills, lesson mastery, My progress, results) keeps an
 *   outline at 3:1 on the page and both panels, so an empty square still shows the skill is there.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { StateScreen } from '../components/assessment/introParts'
import { LessonBreadcrumb } from '../components/course/LessonBreadcrumb'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { LEVEL_SWATCH } from '../components/progress/masteryLevels'
import { courses } from '../content'
import breadcrumbSource from '../components/course/LessonBreadcrumb.tsx?raw'
import upNextSource from '../components/lesson/UpNextBar.tsx?raw'
import toasterSource from '../components/account/Toaster.tsx?raw'
import filtersSource from '../admin/analytics/Filters.tsx?raw'
import unitPageSource from './UnitPage.tsx?raw'
// vitest returns the stylesheet's real text only because vite.config.ts lists it under test.css.include
import css from '../index.css?raw'

const html = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))
const classesOf = (markup: string, tag: string) => [...markup.matchAll(new RegExp(`<${tag}[^>]*class="([^"]*)"`, 'g'))].map((m) => m[1].split(/\s+/))

const pages = import.meta.glob<string>('./{Practice,UnitTest,Exam,Challenge,Review}Page.tsx', { query: '?raw', import: 'default', eager: true })

describe('page-level states on practice, tests, the exam, challenges and review', () => {
  it('found the five pages', () => {
    expect(Object.keys(pages).sort()).toEqual(['./ChallengePage.tsx', './ExamPage.tsx', './PracticePage.tsx', './ReviewPage.tsx', './UnitTestPage.tsx'])
  })

  it('never use the small EmptyState panel for the whole page', () => {
    for (const [file, text] of Object.entries(pages)) expect(text, file).not.toMatch(/<EmptyState\b/)
  })

  it('show a huge h1 with the icon in the left column, the reason and the buttons', () => {
    const markup = html(
      createElement(
        StateScreen,
        {
          icon: createElement('svg', { 'data-icon': 'lock' }),
          title: 'Mastery challenge is locked',
          actions: createElement('a', { href: '/units' }, 'Keep practicing'),
        },
        'Unlocks when 3 skills are Familiar.',
      ),
    )
    const [h1] = classesOf(markup, 'h1')
    expect(h1).toContain('text-huge')
    expect(markup).toContain('Mastery challenge is locked')
    expect(markup).toContain('Unlocks when 3 skills are Familiar.')
    expect(markup).toContain('Keep practicing')
    expect(markup).toContain('data-icon="lock"')
    // the eyebrow (the icon) sits in the left column on wide screens
    expect(markup).toMatch(/<p class="[^"]*text-label[^"]*"><span class="[^"]*size-12/)
    expect(markup).not.toContain('text-center')
  })

  it('make practice that is not ready a page, but keep the worksheet’s panel inside its print frame', () => {
    const practice = html(createElement(LessonUnavailable, { loc: undefined, what: 'practice' }))
    expect(classesOf(practice, 'h1')[0]).toContain('text-huge')
    expect(practice).toContain('We couldn’t find that lesson')
    const worksheet = html(createElement(LessonUnavailable, { loc: undefined, what: 'worksheet' }))
    expect(classesOf(worksheet, 'h1')[0]).toContain('text-medium')
    expect(worksheet).toContain('We couldn’t find that lesson')
  })
})

describe('the lesson breadcrumb', () => {
  const course = courses[0]
  const unit = course.units[0]
  const markup = html(createElement(LessonBreadcrumb, { course, unit }))

  it('keeps both links, the unit’s number and title', () => {
    expect(markup).toContain('>Units<')
    expect(markup).toContain(`Unit ${unit.number}: ${unit.title}`)
  })

  it('makes every link 44 by 44 px at any pointer, underlined, like the Unit page’s', () => {
    const links = classesOf(markup, 'a')
    expect(links).toHaveLength(2)
    for (const c of links) {
      expect(c).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11', 'underline']))
      expect(c.some((x) => x.startsWith('pointer-coarse:'))).toBe(false)
    }
    // the same size and link classes as the Unit page's breadcrumb
    expect(unitPageSource).toContain('inline-flex min-h-11 min-w-11 items-center rounded-sm underline decoration-1 underline-offset-[0.22em] hover:decoration-2')
    expect(breadcrumbSource).toContain('inline-flex min-h-11 min-w-11 items-center rounded-sm underline decoration-1 underline-offset-[0.22em] hover:decoration-2')
    expect(markup).toMatch(/<ol class="[^"]*text-body[^"]*"/)
  })
})

describe('bars and toasts at the bottom of a phone screen', () => {
  it('unpins Up next once the end of the lesson is in view or above it, so it never covers the footer', () => {
    // the observer's root reaches far above the screen: "above" counts as in view, and a jump back up
    // past the end (from the footer to the notes) changes the state, so the bar pins again
    expect(upNextSource).toMatch(/setEndVisible\(e\.isIntersecting\), \{ threshold: 0, rootMargin: '\d{6,}px 0px 0px 0px' \}/)
  })

  it('lifts toasts above the tab bar and the pinned Up next bar', () => {
    expect(toasterSource).toContain('var(--app-tabbar-h, 0px) + var(--app-pinned-h, 0px)')
  })
})

describe('the admin analytics filters', () => {
  it('give the range and source pills a 44 px touch target in both directions', () => {
    const choice = /const choiceClass = '([^']*)'/.exec(filtersSource)?.[1].split(/\s+/) ?? []
    expect(choice).toEqual(expect.arrayContaining(['pointer-coarse:min-h-11', 'pointer-coarse:min-w-11']))
  })
})

describe('the not-started mastery square', () => {
  const block = (opener: string): Record<string, string> => {
    const start = css.indexOf(opener)
    if (start < 0) throw new Error(`index.css has no "${opener}" block`)
    const body = css.slice(start, css.indexOf('\n  }', start))
    return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
  }
  const light = block('@theme {')
  const themes = {
    grey: light,
    graphite: { ...light, ...block(":root[data-theme='dark'] {") },
    'graphite (device setting)': { ...light, ...block(":root:not([data-theme='light']) {") },
  }
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  it('draws its outline in a token that reaches 3:1 on the page and both panels, in every theme', () => {
    const border = /(?:^|\s)border-(?!\[)([a-z][\w-]*)/.exec(LEVEL_SWATCH['not-started'])?.[1] ?? ''
    expect(border).toBe('field')
    const low: string[] = []
    for (const [name, c] of Object.entries(themes))
      for (const bg of ['canvas', 'surface', 'surface-2']) {
        const r = ratio(c[border], c[bg])
        if (r < 3) low.push(`${name}: ${border} on ${bg} is ${r.toFixed(2)}:1`)
      }
    expect(low).toEqual([])
  })
})
