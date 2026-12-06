/**
 * Old id links (an internal id carries the course code) open their page and then show only slugs in
 * the address bar (docs/HANDOFF.md, non-negotiable 4: no course code in a web address). Simulations
 * on Dec 5 found the old id left in the address on practice, the worksheet, both print pages, review,
 * the unit test and the exam; the unit and lesson pages kept a course id in place of its slug the same
 * way. Every page that accepts an old id renders useSlugRedirect's <Navigate replace> in place of
 * itself, to its slug address with the query and the hash kept (a lesson's ?t= start time too).
 * Rendered to static markup (no DOM): Navigate is swapped for an element that shows where it goes.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { courses, getSkill, lessonKey, skillKey } from '../content'
import { paths } from '../components/course/courseHelpers'
import { notesPrintHref, unitPrintHref, UNIT_PRINT_KINDS, worksheetHref } from '../components/print/printPaths'
import ExamPage from './ExamPage'
import LessonPage from './LessonPage'
import NotesPrintPage from './NotesPrintPage'
import PracticePage from './PracticePage'
import ReviewPage from './ReviewPage'
import { slugAddress, slugFor, type Address } from './slugRedirect'
import UnitPage from './UnitPage'
import UnitPrintPage from './UnitPrintPage'
import UnitTestPage from './UnitTestPage'
import WorksheetPage from './WorksheetPage'

// <Navigate> does its work in an effect, which static markup never runs: show its target instead
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  const react = await import('react')
  return {
    ...actual,
    Navigate: ({ to, replace }: { to: string; replace?: boolean }) => react.createElement('a', { 'data-redirect': to, 'data-replace': String(Boolean(replace)) }),
  }
})
// the lesson's player needs a browser (fullscreen checks); only the lesson page uses it
vi.mock('../components/video/VideoPlayer', async () => {
  const react = await import('react')
  return { VideoPlayer: () => react.createElement('div', { 'data-player': '' }) }
})

const course = courses[0]
const unit = course.units.find((u) => u.lessons.some((l) => l.status === 'ready' && (l.practice?.items.length ?? 0) > 0 && (l.notesDoc?.length ?? 0) > 0))
const lesson = unit?.lessons.find((l) => l.status === 'ready' && (l.practice?.items.length ?? 0) > 0 && (l.notesDoc?.length ?? 0) > 0 && l.skills.some((s) => getSkill(s)))
if (!unit || !lesson) throw new Error('no ready lesson with practice, notes and a skill')
const skillId = lesson.skills.find((s) => getSkill(s)) as string
/** The lesson page's route (App.tsx). */
const LESSON_ROUTE = '/course/:courseSlug/:unitSlug/:lessonSlug'

/** An href as the location the router would hold for it. */
function at(href: string): Address {
  const url = new URL(href, 'https://site.test')
  return { pathname: url.pathname, search: url.search, hash: url.hash }
}

function render(pattern: string, page: ComponentType, url: string): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [url] }, createElement(Routes, null, createElement(Route, { path: pattern, element: createElement(page) }))),
  )
}

/** Where the page sends this address: the redirect's target, or null when it shows itself. */
function redirectOf(pattern: string, page: ComponentType, url: string): { to: string; replace: boolean } | null {
  const html = render(pattern, page, url)
  const m = /^<a data-redirect="([^"]*)" data-replace="(true|false)"><\/a>$/.exec(html)
  if (!m) {
    expect(html, url).not.toContain('data-redirect')
    return null
  }
  return { to: m[1].replace(/&amp;/g, '&'), replace: m[2] === 'true' }
}

describe('slugFor', () => {
  it('turns every old id into its slug and leaves slugs and unknown keys alone', () => {
    for (const c of courses) {
      expect(slugFor('course', c.id)).toBe(c.slug)
      expect(slugFor('course', c.slug)).toBe(c.slug)
      for (const u of c.units) {
        expect(slugFor('unit', u.id)).toBe(u.slug)
        expect(slugFor('unit', u.slug)).toBe(u.slug)
        for (const l of u.lessons) {
          expect(slugFor('lesson', l.id)).toBe(l.slug)
          expect(slugFor('lesson', l.slug)).toBe(l.slug)
          for (const s of l.skills.filter((id) => getSkill(id))) {
            expect(slugFor('skill', s)).toBe(skillKey(s))
            expect(slugFor('skill', skillKey(s))).toBe(skillKey(s))
          }
        }
      }
    }
    for (const kind of ['lesson', 'unit', 'course', 'skill'] as const) expect(slugFor(kind, 'no-such-thing')).toBe('no-such-thing')
  })
})

describe('slugAddress', () => {
  it('leaves every address the site builds alone (no redirect, so no loop)', () => {
    for (const c of courses) {
      expect(slugAddress(at(paths.exam(c.id)), paths.exam(c.id))).toBeNull()
      for (const u of c.units) {
        expect(slugAddress(at(paths.unit(c, u)), paths.unit(c, u))).toBeNull()
        for (const untimed of [false, true]) expect(slugAddress(at(paths.unitTest(u.id, untimed)), paths.unitTest(u.id))).toBeNull()
        for (const kind of UNIT_PRINT_KINDS) {
          for (const href of [unitPrintHref(u.id, kind), unitPrintHref(u.id, kind, 77)]) expect(slugAddress(at(href), paths.unitPrint(u.id, kind)), href).toBeNull()
        }
        for (const l of u.lessons) {
          for (const href of [paths.lesson(c, u, l), `${paths.lesson(c, u, l)}?t=90`]) expect(slugAddress(at(href), paths.lesson(c, u, l)), href).toBeNull()
          expect(slugAddress(at(paths.practice(l.id)), paths.practice(l.id), { skill: 'skill' })).toBeNull()
          for (const s of l.skills) expect(slugAddress(at(`${paths.practice(l.id)}?skill=${skillKey(s)}`), paths.practice(l.id), { skill: 'skill' })).toBeNull()
          expect(slugAddress(at(paths.review(l.id)), undefined, { lessonId: 'lesson' })).toBeNull()
          for (const href of [worksheetHref(l.id), worksheetHref(l.id, { seed: 9, solutions: true })]) expect(slugAddress(at(href), paths.worksheet(l.id)), href).toBeNull()
          for (const v of ['blank', 'filled'] as const) expect(slugAddress(at(notesPrintHref(l.id, v)), paths.notesPrint(l.id))).toBeNull()
        }
      }
    }
    expect(slugAddress(at('/review?focus=due'), undefined, { lessonId: 'lesson' })).toBeNull()
  })

  it('takes a trailing slash or a percent-encoded slug as the same address', () => {
    expect(slugAddress(at(`${paths.practice(lesson.id)}/`), paths.practice(lesson.id))).toBeNull()
    const encoded = paths.practice(lesson.id).replace(/-/g, '%2D')
    expect(slugAddress(at(encoded), paths.practice(lesson.id))).toBeNull()
  })

  it('moves an old id in the path to the slug, keeping the query and the hash as they were', () => {
    const old = at(`/worksheet/${lesson.id}?v=solutions&seed=12#q3`)
    expect(slugAddress(old, paths.worksheet(lesson.id))).toBe(`/worksheet/${lessonKey(lesson.id)}?v=solutions&seed=12#q3`)
    // only the path of the page's own address counts: the notes' ?v= is the visitor's
    expect(slugAddress(at(`/print/notes/${lesson.id}?v=blank`), paths.notesPrint(lesson.id, 'filled'))).toBe(`/print/notes/${lessonKey(lesson.id)}?v=blank`)
  })

  it('turns old ids in the named query parameters into slugs, in place, and leaves the others alone', () => {
    expect(slugAddress(at(`/review?focus=due&lessonId=${lesson.id}&x=${lesson.id}`), undefined, { lessonId: 'lesson' })).toBe(
      `/review?focus=due&lessonId=${lessonKey(lesson.id)}&x=${encodeURIComponent(lesson.id)}`,
    )
    expect(slugAddress(at(`${paths.practice(lesson.id)}?skill=${skillId}`), paths.practice(lesson.id), { skill: 'skill' })).toBe(
      `${paths.practice(lesson.id)}?skill=${skillKey(skillId)}`,
    )
  })

  it('never moves a page that found nothing, or a key nothing has', () => {
    expect(slugAddress(at('/practice/no-such-lesson'), undefined)).toBeNull()
    expect(slugAddress(at('/review?lessonId=no-such-lesson'), undefined, { lessonId: 'lesson' })).toBeNull()
    expect(slugAddress(at(`${paths.practice(lesson.id)}?skill=no.such.skill`), paths.practice(lesson.id), { skill: 'skill' })).toBeNull()
  })
})

describe('the pages that accept an old id', () => {
  // [route pattern, page, old link, slug address it moves to]
  const cases: [string, ComponentType, string, string][] = [
    ['/practice/:lessonId', PracticePage, `/practice/${lesson.id}?skill=${skillId}#top`, `${paths.practice(lesson.id)}?skill=${skillKey(skillId)}#top`],
    ['/worksheet/:lessonId', WorksheetPage, `/worksheet/${lesson.id}?v=solutions&seed=12`, `${paths.worksheet(lesson.id)}?v=solutions&seed=12`],
    ['/print/notes/:lessonId', NotesPrintPage, `/print/notes/${lesson.id}?v=blank#end`, `${notesPrintHref(lesson.id, 'blank')}#end`],
    ['/print/unit/:unitId', UnitPrintPage, `/print/unit/${unit.id}?kind=workbook&seed=5`, unitPrintHref(unit.id, 'workbook', 5)],
    ['/test/:unitId', UnitTestPage, `/test/${unit.id}?mode=untimed`, paths.unitTest(unit.id, true)],
    ['/exam/:courseId', ExamPage, `/exam/${course.id}`, paths.exam(course.id)],
    ['/review', ReviewPage, `/review?lessonId=${lesson.id}&focus=due`, `${paths.review(lesson.id)}&focus=due`],
    ['/course/:courseSlug/:unitSlug', UnitPage, `/course/${course.id}/${unit.slug}`, paths.unit(course, unit)],
    // a shared link to a moment in the video keeps its start time (?t=) and the hash
    [LESSON_ROUTE, LessonPage, `/course/${course.id}/${unit.slug}/${lesson.slug}?t=90#notes`, `${paths.lesson(course, unit, lesson)}?t=90#notes`],
  ]

  for (const [pattern, page, oldLink, slug] of cases) {
    it(`${pattern}: an old link moves to ${slug}, replacing the history entry`, () => {
      expect(redirectOf(pattern, page, oldLink)).toEqual({ to: slug, replace: true })
      expect(slug).not.toContain(course.id)
    })
  }

  it('shows the page itself on its slug address, and on an unknown key (no redirect)', () => {
    expect(redirectOf('/practice/:lessonId', PracticePage, `${paths.practice(lesson.id)}?skill=${skillKey(skillId)}`)).toBeNull()
    expect(render('/practice/:lessonId', PracticePage, paths.practice(lesson.id))).toContain(`Practice: ${lesson.title}`)
    expect(redirectOf('/review', ReviewPage, `${paths.review(lesson.id)}&focus=due`)).toBeNull()
    expect(redirectOf('/practice/:lessonId', PracticePage, '/practice/no-such-lesson')).toBeNull()
    expect(redirectOf('/test/:unitId', UnitTestPage, '/test/no-such-unit')).toBeNull()
  })

  it('shows the lesson itself on its slug address (with ?t=), and on a lesson nothing has', () => {
    const slugLink = `${paths.lesson(course, unit, lesson)}?t=90`
    expect(redirectOf(LESSON_ROUTE, LessonPage, slugLink)).toBeNull()
    expect(render(LESSON_ROUTE, LessonPage, slugLink)).toContain(lesson.title)
    // the course id with a lesson slug nothing has: the not-found page, where the address stays
    const missing = `/course/${course.id}/${unit.slug}/no-such-lesson`
    expect(redirectOf(LESSON_ROUTE, LessonPage, missing)).toBeNull()
    expect(render(LESSON_ROUTE, LessonPage, missing)).toContain('We couldn’t find that lesson.')
  })
})
