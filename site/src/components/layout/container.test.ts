/**
 * Page columns end where the header ends. A default page used to stop a few pixels short of the
 * header's right edge from 1435 to about 1500 px (4 px at 1440): its 72rem cap had just begun to
 * bite. It now spans the full grid like the header up to 1535 px and takes the 72rem cap from 2xl
 * (1536 px), where it ends 96 px or more short of the header, plainly a reading width.
 * (Static markup: the tests run without a DOM.)
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Container } from './Container'

const classOf = (size?: 'narrow' | 'default' | 'wide') =>
  (/class="([^"]*)"/.exec(renderToStaticMarkup(createElement(Container, { size })))?.[1] ?? '').split(' ')

/** --pad at a viewport width (index.css): clamp(1rem, -2.1rem + 12.2vw, 9rem) */
const pad = (vw: number) => Math.min(144, Math.max(16, -33.6 + 0.122 * vw))
/** the right edge of a column's content at a viewport width, for a content cap (px) or none */
const contentRight = (vw: number, cap: number | null) => (cap === null ? vw : Math.min(vw, cap + 2 * pad(vw))) - pad(vw)

describe('Container default', () => {
  it('spans the wide grid below 2xl and takes the 72rem cap from 2xl', () => {
    const def = classOf('default')
    expect(def).toEqual(expect.arrayContaining(['max-w-[calc(110rem+2*var(--pad))]', '2xl:max-w-[calc(72rem+2*var(--pad))]']))
    expect(def).not.toContain('max-w-[calc(72rem+2*var(--pad))]')
    expect(classOf()).toEqual(def)
    // still on the wide grid's left edge, not centred
    expect(def).toContain('mr-auto')
    expect(def).not.toContain('mx-auto')
  })

  it('ends exactly at the header’s edge below 1536 px and clearly short of it from there', () => {
    const header = (vw: number) => contentRight(vw, 1760)
    const page = (vw: number) => contentRight(vw, vw >= 1536 ? 1152 : 1760)
    for (let vw = 320; vw < 1536; vw += 1) expect(page(vw), `${vw}`).toBe(header(vw))
    for (let vw = 1536; vw <= 2400; vw += 8) expect(header(vw) - page(vw), `${vw}`).toBeGreaterThanOrEqual(96)
    // 1280 and 1600 as before
    expect(page(1280)).toBe(header(1280))
    expect(page(1600)).toBe(1296)
  })
})
