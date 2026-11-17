/**
 * The line chart's hover point when its data changes under the pointer: a point picked on the
 * 30-day view must not be read on the 7-day view (it used to throw and blank the dashboard).
 * Rendered to static markup, since the tests run without a DOM; the labels are made up.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LinePlot, type LineChartProps } from './charts'
import { hoverIndex } from './chartMath'

const labels = (n: number) => Array.from({ length: n }, (_, i) => `Day ${i + 1}`)
const props = (n: number): LineChartProps => ({
  labels: labels(n),
  series: [
    { label: 'Visitors', values: labels(n).map((_, i) => i) },
    { label: 'First visits', values: labels(n).map(() => 1) },
  ],
  ariaLabel: 'Visitors per day',
  table: false,
})
const draw = (n: number, hover: number | null) => renderToStaticMarkup(createElement(LinePlot, { ...props(n), hover, onHover: () => {} }))
/** the crosshair line, drawn only while a point is hovered */
const CROSSHAIR = 'bg-line-strong'

describe('the line chart under the pointer', () => {
  it('drops a point picked from longer data instead of reading past the end', () => {
    // the pointer rests on the last of 30 days, then the range shrinks to 7
    const picked = { i: 29, n: 30 }
    expect(draw(30, hoverIndex(picked, 30))).toContain(CROSSHAIR)
    expect(hoverIndex(picked, 7)).toBeNull()
    expect(() => draw(7, hoverIndex(picked, 7))).not.toThrow()
    expect(draw(7, hoverIndex(picked, 7))).not.toContain(CROSSHAIR)
  })

  it('ignores an out-of-range index handed straight to the drawing', () => {
    for (const bad of [29, 7, -1, 2.5]) {
      expect(() => draw(7, bad), String(bad)).not.toThrow()
      expect(draw(7, bad), String(bad)).not.toContain(CROSSHAIR)
    }
    const html = draw(7, 3)
    expect(html).toContain(CROSSHAIR)
    expect(html).toContain('Day 4')
  })

  it('hoverIndex keeps a point only for data of the length it was picked from', () => {
    expect(hoverIndex(null, 7)).toBeNull()
    expect(hoverIndex({ i: 3, n: 7 }, 7)).toBe(3)
    // same index, other data: dropped, so a crosshair doesn't jump to another day
    expect(hoverIndex({ i: 3, n: 30 }, 7)).toBeNull()
    expect(hoverIndex({ i: 7, n: 7 }, 7)).toBeNull()
    expect(hoverIndex({ i: 0, n: 0 }, 0)).toBeNull()
  })
})
