import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { DEFAULT_COURSE_SLUG } from '../../config'
import { getCourse } from '../../content'
import { mcv4u } from '../../content/mcv4u/course'
import type { Course, Unit } from '../../content/types'
import { strandUnits } from './courseHelpers'
import { UnitsOverview } from './UnitsOverview'

const unit = (number: number, ready: boolean): Unit =>
  ({
    id: `u${number}`,
    slug: `u${number}`,
    number,
    title: `Unit ${number}`,
    summary: '',
    lessons: [{ id: `l${number}`, slug: `l${number}`, title: 'L', summary: '', status: ready ? 'ready' : 'coming-soon', skills: [] }],
  }) as unknown as Unit

describe('strandUnits: the strand list names only published units', () => {
  it('reads the live course', () => {
    expect(strandUnits(mcv4u, 1, 1)).toBe('Unit 1')
    expect(strandUnits(mcv4u, 2, 5.5)).toBe('Units 2 and 3')
    // no published unit: no label at all (the site's only "coming soon" is "Coming soon: Vectors")
    expect(strandUnits(mcv4u, 6, 9)).toBe('')
  })

  it('lists three or more with commas, and skips units with no lesson yet', () => {
    const course = { units: [unit(2, true), unit(3, true), unit(4, false), unit(5, true), unit(5.5, true)] } as unknown as Course
    expect(strandUnits(course, 2, 5.5)).toBe('Units 2, 3, 5 and 5.5')
    expect(strandUnits(course, 4, 4)).toBe('')
    expect(strandUnits(course, 7, 9)).toBe('')
  })

  it('leaves the label out of an empty strand’s row, so the one "coming soon" is the Vectors line', () => {
    // the course as the site shows it (published lessons only), as on / and /units
    const published = getCourse(DEFAULT_COURSE_SLUG) as Course
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(UnitsOverview, { course: published })))
    // strand C ends with its title: no label and no empty slot after it
    expect(html).toMatch(/<li [^>]*><span [^>]*>C<\/span><span [^>]*>Geometry and Algebra of Vectors<\/span><\/li>/)
    expect(html).toMatch(/<span [^>]*>A<\/span><span [^>]*>Rate of Change<\/span><span [^>]*>Unit 1<\/span><\/li>/)
    expect(html.match(/coming soon/gi)).toEqual(['Coming soon'])
    expect(html).toContain('Coming soon: Vectors')
  })
})
