import { describe, expect, it } from 'vitest'
import { courses, lessonKey, skillKey, unitKey, courseKey } from '../../content'
import { PAGE_KINDS, cleanTuple, torontoHour, type StatsTuple } from './contract'
import { deviceOf, pageEvents, sourceOf } from './pages'

const NOW = Date.parse('2026-11-17T20:15:00Z') // 15:15 Eastern
const HOUR = torontoHour(NOW)
const course = courses[0]
const unit = course.units[0]
const lesson = unit.lessons[0]
const skill = lesson.skills[0]

const kindOf = (path: string, search = '') => pageEvents(path, search, NOW)?.kind ?? null
const eventsOf = (path: string, search = '') => pageEvents(path, search, NOW)?.events ?? []
const extras = (path: string, search = '') => eventsOf(path, search).slice(2)

describe('pageEvents: every route in App.tsx', () => {
  it('maps each page to its kind, with the page count and the Eastern-time hour', () => {
    const cases: [string, string, string][] = [
      ['/', '', 'home'],
      ['/units', '', 'units'],
      [`/course/${course.slug}/${unit.slug}`, '', 'unit'],
      [`/course/${course.slug}/${unit.slug}/${lesson.slug}`, '', 'lesson'],
      [`/practice/${lessonKey(lesson.id)}`, '', 'practice'],
      [`/practice/${lessonKey(lesson.id)}`, `?skill=${skillKey(skill)}`, 'skill-practice'],
      [`/test/${unitKey(unit.id)}`, '', 'test'],
      [`/test/${unitKey(unit.id)}`, '?mode=untimed', 'test'],
      [`/exam/${courseKey(course.id)}`, '', 'exam'],
      [`/challenge/${courseKey(course.id)}`, '', 'challenge'],
      ['/settings', '', 'settings'],
      ['/review', '', 'review'],
      ['/progress', '', 'progress'],
      ['/account', '', 'account'],
      ['/privacy', '', 'privacy'],
      [`/worksheet/${lessonKey(lesson.id)}`, '?seed=4', 'worksheet'],
      [`/print/notes/${lessonKey(lesson.id)}`, '?v=filled', 'notes-print'],
      [`/print/unit/${unitKey(unit.id)}`, '?kind=notes', 'unit-print'],
      ['/no/such/page', '', 'not-found'],
    ]
    for (const [path, search, kind] of cases) {
      const view = pageEvents(path, search, NOW)
      expect(view?.kind, path + search).toBe(kind)
      expect(view?.events.slice(0, 2), path).toEqual([
        ['page', kind, 0, 1],
        ['page.hour', '', HOUR, 1],
      ])
    }
    // every kind the contract lists is reachable from a route
    expect(new Set(cases.map(([, , k]) => k))).toEqual(new Set(PAGE_KINDS))
  })

  it('returns null for the routes that only redirect', () => {
    for (const path of ['/courses', `/course/${course.slug}`, `/quiz/${lessonKey(lesson.id)}`, '/search']) expect(kindOf(path), path).toBeNull()
  })

  it('never counts the admin dashboard, in any letter case or encoding', () => {
    for (const path of ['/admin', '/admin/', '/ADMIN', '/Admin', '/%61dmin', '/admin/anything']) expect(pageEvents(path, '', NOW), path).toBeNull()
    // a page whose name only starts with "admin" is not the dashboard
    expect(kindOf('/administrator')).toBe('not-found')
  })

  it('counts a lesson page: a view, the once and daily marks, the journey and its unit', () => {
    expect(extras(`/course/${course.slug}/${unit.slug}/${lesson.slug}`)).toEqual([
      ['lesson.view', lesson.id, 0, 1],
      ['lesson.open', lesson.id, 0, 1],
      ['lesson.day', lesson.id, 0, 1],
      ['journey', '', 2, 1],
      ['unit.reach', unit.id, 0, 1],
    ])
  })

  it('files a lesson under the unit it sits in, even when its id names another unit', () => {
    const moved = courses.flatMap((c) => c.units.flatMap((u) => u.lessons.filter((l) => !l.id.startsWith(`${u.id}.`)).map((l) => ({ u, l }))))[0]
    if (!moved) return
    const events = extras(`/course/${course.slug}/${moved.u.slug}/${moved.l.slug}`)
    expect(events).toContainEqual(['unit.reach', moved.u.id, 0, 1])
  })

  it('counts prints by lesson or unit', () => {
    expect(extras(`/worksheet/${lessonKey(lesson.id)}`)).toEqual([['print', lesson.id, 0, 1]])
    expect(extras(`/print/notes/${lessonKey(lesson.id)}`)).toEqual([['print', lesson.id, 1, 1]])
    expect(extras(`/print/unit/${unitKey(unit.id)}`)).toEqual([['print', unit.id, 2, 1]])
    // old links that carry the id still resolve
    expect(extras(`/worksheet/${encodeURIComponent(lesson.id)}`)).toEqual([['print', lesson.id, 0, 1]])
  })

  it('sends no id that does not resolve to a published lesson, unit or skill', () => {
    expect(kindOf(`/course/${course.slug}/${unit.slug}/not-a-lesson`)).toBe('not-found')
    expect(kindOf(`/course/${course.slug}/not-a-unit`)).toBe('not-found')
    expect(extras('/worksheet/not-a-lesson')).toEqual([])
    expect(extras('/print/unit/not-a-unit')).toEqual([])
    expect(kindOf(`/practice/${lessonKey(lesson.id)}`, '?skill=not-a-skill')).toBe('practice')
    for (const path of ['/practice/nope', '/test/nope', '/exam/nope', '/challenge/nope', '/review']) expect(extras(path), path).toEqual([])
  })

  it('only produces counts the contract accepts', () => {
    const paths = [`/course/${course.slug}/${unit.slug}/${lesson.slug}`, `/worksheet/${lessonKey(lesson.id)}`, `/print/unit/${unitKey(unit.id)}`, '/']
    for (const t of paths.flatMap((p) => eventsOf(p))) expect(cleanTuple(t), JSON.stringify(t)).toEqual(t as StatsTuple)
  })

  it('treats a search parameter change on the same page as the same view, and a new skill as a new one', () => {
    const a = pageEvents(`/worksheet/${lessonKey(lesson.id)}`, '', NOW)
    const b = pageEvents(`/worksheet/${lessonKey(lesson.id)}`, '?seed=12', NOW)
    expect(a?.id).toBe(b?.id)
    const plain = pageEvents(`/practice/${lessonKey(lesson.id)}`, '', NOW)
    const bySkill = pageEvents(`/practice/${lessonKey(lesson.id)}`, `?skill=${skillKey(skill)}`, NOW)
    expect(plain?.id).not.toBe(bySkill?.id)
    expect(pageEvents('/test/x', '', NOW)?.id).not.toBe(pageEvents('/test/x', '?mode=untimed', NOW)?.id)
    // trailing slashes and letter case don't make a different page
    expect(kindOf('/Units/')).toBe('units')
  })
})

describe('sourceOf and deviceOf', () => {
  it('reduces the referrer to a class', () => {
    expect(sourceOf('', 'site.example')).toBe('direct')
    expect(sourceOf('https://site.example/units', 'site.example')).toBe('direct')
    expect(sourceOf('https://www.google.com/', 'site.example')).toBe('search')
    expect(sourceOf('https://www.bing.com/search?q=x', 'site.example')).toBe('search')
    expect(sourceOf('https://duckduckgo.com/', 'site.example')).toBe('search')
    expect(sourceOf('https://classroom.google.com/c/abc', 'site.example')).toBe('school')
    expect(sourceOf('https://docs.google.com/document/d/x', 'site.example')).toBe('school')
    expect(sourceOf('https://myschool.instructure.com/courses/1', 'site.example')).toBe('school')
    expect(sourceOf('https://teams.microsoft.com/', 'site.example')).toBe('school')
    expect(sourceOf('https://t.co/abc', 'site.example')).toBe('social')
    expect(sourceOf('https://www.reddit.com/r/x', 'site.example')).toBe('social')
    expect(sourceOf('https://www.youtube.com/watch?v=x', 'site.example')).toBe('social')
    expect(sourceOf('https://blog.example.org/post', 'site.example')).toBe('other')
    expect(sourceOf('not a url', 'site.example')).toBe('other')
  })

  it('tells phones, tablets and desktops apart', () => {
    expect(deviceOf({ coarsePointer: true, shortSide: 390 })).toBe('phone')
    expect(deviceOf({ coarsePointer: true, shortSide: 820 })).toBe('tablet')
    expect(deviceOf({ coarsePointer: false, shortSide: 900 })).toBe('desktop')
    expect(deviceOf({ coarsePointer: false, shortSide: 900, mobileHint: true })).toBe('phone')
  })
})
