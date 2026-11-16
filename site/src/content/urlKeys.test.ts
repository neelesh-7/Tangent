import { describe, expect, it } from 'vitest'
import { paths } from '../components/course/courseHelpers'
import {
  allLessons,
  courseIdFromKey,
  courseKey,
  courses,
  lessonIdFromKey,
  lessonKey,
  skillIdFromKey,
  skillKey,
  unitIdFromKey,
  unitKey,
} from './index'

// Owner: no course codes anywhere, and the internal ids carry one ("mcv4u.…").
describe('web addresses use slugs, never internal ids', () => {
  it('every published lesson, unit and course round-trips through its address key', () => {
    for (const { lesson, unit, course } of allLessons()) {
      expect(lessonIdFromKey(lessonKey(lesson.id))).toBe(lesson.id)
      expect(lessonIdFromKey(lesson.id)).toBe(lesson.id) // old links
      expect(unitIdFromKey(unitKey(unit.id))).toBe(unit.id)
      expect(unitIdFromKey(unit.id)).toBe(unit.id)
      expect(courseIdFromKey(courseKey(course.id))).toBe(course.id)
      for (const skillId of lesson.skills) {
        expect(skillIdFromKey(lesson.id, skillKey(skillId))).toBe(skillId)
        expect(skillIdFromKey(lesson.id, skillId)).toBe(skillId)
      }
    }
  })

  it('lesson slugs are unique across the course, and skill keys within a lesson', () => {
    const slugs = allLessons().map((l) => l.lesson.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const { lesson } of allLessons()) {
      const keys = lesson.skills.map(skillKey)
      expect(new Set(keys).size).toBe(keys.length)
    }
  })

  it('no link the site builds contains an internal id', () => {
    for (const { lesson, unit, course } of allLessons()) {
      const hrefs = [
        paths.practice(lesson.id),
        paths.review(lesson.id),
        paths.worksheet(lesson.id),
        paths.notesPrint(lesson.id),
        paths.unitTest(unit.id),
        paths.unitPrint(unit.id, 'workbook'),
        paths.exam(course.id),
        paths.challenge(course.id),
        ...lesson.skills.map((s) => paths.skillPractice(lesson.id, s)),
      ]
      for (const href of hrefs) expect(href.toLowerCase(), href).not.toMatch(/mcv4u/)
    }
    expect(courses.length).toBeGreaterThan(0)
  })

  // The check above only covers `paths`. A link hand-built in a page (`/worksheet/${lesson.id}`) skips it and put
  // "mcv4u" in the address bar twice, so pages and components must build every route address through `paths`
  // (or the print helpers on top of it). Vite's ?raw glob keeps this free of node:fs.
  it('pages and components build route addresses only through paths', () => {
    const sources = import.meta.glob<string>(
      ['../App.tsx', '../pages/**/*.tsx', '../components/**/*.{ts,tsx}', '../lib/**/*.ts', '!../**/*.test.ts'],
      { query: '?raw', import: 'default', eager: true },
    )
    const allowed = new Set([
      '../components/course/courseHelpers.ts', // `paths` itself
      '../App.tsx', // the old /quiz/ redirect, which goes through lessonKey
    ])
    const handBuilt = /[`'"]\/(?:practice|quiz|worksheet|test|exam|challenge|print\/notes|print\/unit|course)\/\$\{|\/review\?lessonId=\$\{/
    expect(Object.keys(sources)).toContain('../pages/PracticePage.tsx')
    const offenders = Object.entries(sources)
      .filter(([file]) => !allowed.has(file))
      .flatMap(([file, text]) =>
        text
          .split('\n')
          .map((line, i) => ({ line, at: `${file}:${i + 1}` }))
          .filter(({ line }) => handBuilt.test(line))
          .map(({ line, at }) => `${at}  ${line.trim()}`),
      )
    expect(offenders).toEqual([])
  })
})
