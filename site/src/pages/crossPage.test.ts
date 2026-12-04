/**
 * Things that only show when the redesigned pages are seen together (docs/REDESIGN.md sections 3
 * and 6), pinned after the integration pass:
 * - a page-level state (nothing to review, a missing test or exam, practice that
 *   is not ready) is a page like the 404 and the start screens: the icon in the left column and a
 *   page-sized (text-large) h1, never the small centred EmptyState panel;
 * - the lesson's breadcrumb matches the Unit page's: body text, every link a 44 by 44 px target;
 * - the pinned Up next bar steps aside for the footer, and toasts sit above it;
 * - the admin's range and source pills are 44 px wide on touch, like their height.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { StateScreen } from '../components/assessment/introParts'
import { ExamLocked, UnitTestLocked } from '../components/assessment/LockedScreens'
import { LessonBreadcrumb } from '../components/course/LessonBreadcrumb'
import { testRows } from '../components/home/testRows'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { courses } from '../content'
import type { Course, Lesson, Unit } from '../content/types'
import { createEmptyProgress } from '../lib/progress/state'
import breadcrumbSource from '../components/course/LessonBreadcrumb.tsx?raw'
import upNextSource from '../components/lesson/UpNextBar.tsx?raw'
import toasterSource from '../components/account/Toaster.tsx?raw'
import filtersSource from '../admin/analytics/Filters.tsx?raw'
import unitPageSource from './UnitPage.tsx?raw'

const html = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))
const classesOf = (markup: string, tag: string) => [...markup.matchAll(new RegExp(`<${tag}[^>]*class="([^"]*)"`, 'g'))].map((m) => m[1].split(/\s+/))

const pages = import.meta.glob<string>('./{Practice,UnitTest,Exam,Review}Page.tsx', { query: '?raw', import: 'default', eager: true })

describe('page-level states on practice, tests, the exam and review', () => {
  it('found the four pages (the mastery challenge was removed)', () => {
    expect(Object.keys(pages).sort()).toEqual(['./ExamPage.tsx', './PracticePage.tsx', './ReviewPage.tsx', './UnitTestPage.tsx'])
  })

  it('never use the small EmptyState panel for the whole page', () => {
    for (const [file, text] of Object.entries(pages)) expect(text, file).not.toMatch(/<EmptyState\b/)
  })

  it('show a page-sized h1 with the icon in the left column, the reason and the buttons', () => {
    const markup = html(
      createElement(
        StateScreen,
        {
          icon: createElement('svg', { 'data-icon': 'lock' }),
          title: 'This unit test isn’t open yet',
          actions: createElement('a', { href: '/units' }, 'Keep practicing'),
        },
        'The unit test opens once a lesson in this unit has practice questions.',
      ),
    )
    const [h1] = classesOf(markup, 'h1')
    expect(h1).toContain('text-large')
    expect(h1).not.toContain('text-huge')
    expect(markup).toContain('This unit test isn’t open yet')
    expect(markup).toContain('The unit test opens once a lesson in this unit has practice questions.')
    expect(markup).toContain('Keep practicing')
    expect(markup).toContain('data-icon="lock"')
    // the eyebrow (the icon) sits in the left column on wide screens
    expect(markup).toMatch(/<p class="[^"]*text-label[^"]*"><span class="[^"]*size-12/)
    expect(markup).not.toContain('text-center')
  })

  it('make a unit test or exam with no questions a page too, saying why: a recorded lesson with no practice yet is not “nothing recorded”', () => {
    // a unit whose only recorded lesson was published from the admin dashboard: a video, no practice
    const course = courses[0]
    const published: Lesson = { id: 'test.cross.published', slug: 'published', title: 'A Published Lesson', summary: '', status: 'ready', skills: [], video: { src: '/v.mp4', durationSec: 600, chapters: [] } }
    const unit: Unit = { ...course.units[0], id: 'test.cross.unit', lessons: [published] }
    const recorded: Course = { ...course, id: 'test.cross.course', units: [unit] }
    const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
    const unitTest = html(createElement(UnitTestLocked, { course: recorded, unit }))
    const exam = html(createElement(ExamLocked, { course: recorded }))
    for (const markup of [unitTest, exam]) {
      expect(classesOf(markup, 'h1')[0]).toContain('text-large')
      expect(markup).not.toContain('text-center')
      expect(text(markup)).not.toMatch(/when lessons are recorded|has a video yet/i)
    }
    expect(text(unitTest)).toContain(`The unit test opens once a lesson in Unit ${unit.number}: ${unit.title} has practice questions.`)
    expect(text(exam)).toContain(`The exam opens once a lesson in ${course.title} has practice questions.`)
    // the home page's row for the same unit and exam says the same (home/testRows.ts)
    const [row, examRow] = testRows(recorded, createEmptyProgress('t', 0), 0)
    expect(row.status).toBe('The unit test opens once a lesson in this unit has practice questions.')
    expect(examRow.status).toBe(`The exam opens once a lesson in ${course.title} has practice questions.`)
  })

  it('promise the untimed unit test what practice gives now: no second try, the full solution at once', () => {
    // the untimed unit test runs in PracticeRunner, where a miss shows what went wrong, why and the worked solution at once
    expect(pages['./UnitTestPage.tsx']).toContain('Miss one and you’ll see what went wrong and why, with the full solution step by step.')
    for (const [file, text] of Object.entries(pages)) {
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
      expect(code, file).not.toMatch(/one more try|another try|second try|probably went wrong|before the full solution/i)
    }
  })

  it('call a missing exam the final exam, in the title and the tab, never the course exam', () => {
    const exam = pages['./ExamPage.tsx']
    expect(exam).toContain('title="We couldn’t find that final exam"')
    expect(exam).toContain("useDocumentTitle(course ? EXAM_NAME : 'Final exam')")
    // the code without its comments never says "course exam"
    expect(exam.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')).not.toMatch(/course exam/i)
  })

  it('make practice that is not ready a page, but keep the worksheet’s panel inside its print frame', () => {
    const practice = html(createElement(LessonUnavailable, { loc: undefined, what: 'practice' }))
    expect(classesOf(practice, 'h1')[0]).toContain('text-large')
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
