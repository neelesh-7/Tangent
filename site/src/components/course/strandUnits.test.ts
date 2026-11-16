import { describe, expect, it } from 'vitest'
import { mcv4u } from '../../content/mcv4u/course'
import type { Course, Unit } from '../../content/types'
import { strandUnits } from './courseHelpers'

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
    expect(strandUnits(mcv4u, 6, 9)).toBe('Coming soon')
  })

  it('lists three or more with commas, and skips units with no lesson yet', () => {
    const course = { units: [unit(2, true), unit(3, true), unit(4, false), unit(5, true), unit(5.5, true)] } as unknown as Course
    expect(strandUnits(course, 2, 5.5)).toBe('Units 2, 3, 5 and 5.5')
    expect(strandUnits(course, 4, 4)).toBe('Coming soon')
  })
})
