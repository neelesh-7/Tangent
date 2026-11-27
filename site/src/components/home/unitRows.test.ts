/**
 * The units list (UnitsOverview, on the home and Units pages) rendered to static markup: the text
 * column beside the ring's array, each unit with a modest title and its published lessons listed
 * as compact rows (number, title linking through `paths`, minutes), a coming-soon lesson not a link,
 * and the facts reading right.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import type { Course, Lesson } from '../../content/types'
import { createEmptyProgress } from '../../lib/progress/state'
import { paths, unitLabel } from '../course/courseHelpers'
import { UnitsOverview } from '../course/UnitsOverview'
import { unitFacts, unitStatus } from './unitFacts'

const course = getCourse(DEFAULT_COURSE_SLUG) as Course

function render(c: Course, headingLevel: 1 | 2 = 2): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(UnitsOverview, { course: c, headingLevel })))
}

const hrefs = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1])

describe('the units list', () => {
  const html = render(course)

  it('found the published course', () => {
    expect(course.units.length).toBeGreaterThan(0)
  })

  it('links every unit to its page and every published lesson to its page, through paths', () => {
    const links = hrefs(html)
    for (const unit of course.units) {
      expect(links).toContain(paths.unit(course, unit))
      for (const lesson of unit.lessons) {
        expect(lesson.status).toBe('ready')
        expect(links, lesson.title).toContain(paths.lesson(course, unit, lesson))
      }
    }
    // nothing else is linked, and no address carries an internal id
    const expected = course.units.flatMap((u) => [paths.unit(course, u), ...u.lessons.map((l) => paths.lesson(course, u, l))])
    expect([...links].sort()).toEqual([...expected].sort())
    for (const href of links) expect(href.toLowerCase()).not.toContain('mcv4u')
  })

  it('lists each unit’s lessons under it, shown (no disclosure), one compact row each', () => {
    expect(html).not.toContain('<button')
    expect(html).not.toContain('hidden=""')
    for (const unit of course.units) {
      const list = new RegExp(`<ol [^>]*aria-label="Lessons in ${unitLabel(unit)}: ${unit.title.replace(/&/g, '&amp;')}"[^>]*>(.*?)</ol>`).exec(html)
      expect(list, unit.title).not.toBeNull()
      const rows = [...(list?.[1] ?? '').matchAll(/<li [^>]*data-lesson-row="([^"]+)"[^>]*>(.*?)<\/li>/g)]
      expect(rows.map((r) => r[1])).toEqual(unit.lessons.map((l) => l.id))
      rows.forEach((row, i) => {
        const lesson = unit.lessons[i]
        // number, title (the link), minutes
        expect(row[2]).toContain(`>${unit.number}.${i + 1}</span>`)
        expect(row[2]).toContain(`href="${paths.lesson(course, unit, lesson)}"`)
        expect(row[2]).toMatch(/<span class="text-sm whitespace-nowrap text-ink">\d+ min</)
      })
    }
  })

  it('keeps unit titles small: medium at most, never the huge size', () => {
    for (const unit of course.units) {
      const title = new RegExp(`<h3 class="([^"]*)"><a [^>]*href="${paths.unit(course, unit)}"`).exec(html)
      expect(title, unit.title).not.toBeNull()
      const cls = (title?.[1] ?? '').split(' ')
      expect(cls).toContain('text-medium')
      expect(cls.some((c) => /text-(large|huge)$/.test(c))).toBe(false)
    }
    expect(html).not.toMatch(/md:text-huge/)
  })

  it('keeps the text in the left column, beside the ring’s array, and starts with no lesson active', () => {
    expect(html).toContain('tg-units-column')
    expect(html).not.toContain('data-active')
  })

  it('keeps the curriculum note, the counts, the strands and the one coming-soon line', () => {
    expect(html).toContain('>Units</h2>')
    expect(html).toContain('Built for the Ontario curriculum, in the order your school teaches it.')
    expect(html).toContain('so what you watch tonight matches what you saw in class today.')
    expect(html).toContain(`${course.units.length} units ·</span> <span class="whitespace-nowrap">${course.units.flatMap((u) => u.lessons).length} lessons`)
    for (const strand of ['Rate of Change', 'Derivatives and Their Applications', 'Geometry and Algebra of Vectors']) expect(html).toContain(strand)
    expect(html).toContain('Built for Ontario high-school students')
    expect(html.match(/Coming soon: /g)).toHaveLength(1)
    expect(html).toContain('Coming soon: Vectors')
  })

  it('is the page heading on the Units page', () => {
    const page = render(course, 1)
    expect(page).toContain('>Units</h1>')
    expect(page).toMatch(/<h2 [^>]*>Built for the Ontario curriculum/)
    expect(page).not.toContain('</h3>')
  })

  it('shows each unit’s lesson count, minutes of video and status', () => {
    const unit = course.units[0]
    const fresh = createEmptyProgress('t', 0)
    const facts = unitFacts(fresh, unit)
    expect(facts).toMatch(new RegExp(`^${unit.lessons.length} lessons · \\d+ min · Open$`))
    expect(html).toContain(facts)
    expect(unitStatus(fresh, unit)).toBe('Open')
  })

  it('never links a lesson whose video is coming soon', () => {
    const unit = course.units[0]
    const soon: Lesson = { ...unit.lessons[0], id: 'soon.lesson', slug: 'not-recorded-yet', title: 'A Lesson Still Being Recorded', status: 'coming-soon' }
    const withSoon: Course = { ...course, units: [{ ...unit, lessons: [...unit.lessons, soon] }] }
    const page = render(withSoon)
    expect(page).toContain('A Lesson Still Being Recorded')
    expect(page).toContain('Video coming soon')
    expect(page).not.toContain(soon.slug)
    expect(hrefs(page)).toHaveLength(1 + unit.lessons.length)
    // its lesson counts in the unit, its minutes do not
    expect(unitFacts(createEmptyProgress('t', 0), withSoon.units[0])).toMatch(new RegExp(`^${unit.lessons.length + 1} lessons · `))
  })
})
