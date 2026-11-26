/**
 * The units list (UnitsOverview, on the home and Units pages) as rows whose lessons slide down,
 * rendered to static markup: every published lesson is a link built with `paths`, a coming-soon
 * lesson is not, each unit has a disclosure button for its lessons, and the facts read right.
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

  it('gives each unit a button that shows and hides its lessons', () => {
    const buttons = [...html.matchAll(/<button ([^>]*)>/g)].map((m) => m[1])
    expect(buttons).toHaveLength(course.units.length)
    course.units.forEach((unit, i) => {
      const b = buttons[i]
      expect(b).toContain('aria-expanded="false"')
      expect(b).toContain(`aria-label="Lessons in ${unitLabel(unit)}: ${unit.title.replace(/&/g, '&amp;')}"`)
      const id = /aria-controls="([^"]+)"/.exec(b)?.[1]
      expect(id).toBeTruthy()
      // the panel is the unit's lesson list, in the markup but hidden until opened
      const panel = new RegExp(`<ol id="${id}" hidden=""[^>]*>(.*?)</ol>`).exec(html)
      expect(panel, unit.title).not.toBeNull()
      for (const lesson of unit.lessons) expect(panel?.[1]).toContain(`href="${paths.lesson(course, unit, lesson)}"`)
    })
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
