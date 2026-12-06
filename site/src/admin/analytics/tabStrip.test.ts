import { describe, expect, it } from 'vitest'
import pageSource from './AnalyticsPage.tsx?raw'
import { TAB_MARGIN, revealScrollLeft, type StripBox, type TabBox } from './tabStrip'

/** The strip measured in a browser at 320 px: 240 px wide from x = 72, about 458 px of tabs. */
const PHONE: StripBox = { left: 72, scrollLeft: 0, clientWidth: 240, scrollWidth: 458 }

/** Where the tab sits on screen once the strip is scrolled to `scrollLeft`. */
function after(strip: StripBox, tab: TabBox, scrollLeft: number): TabBox {
  return { left: tab.left - (scrollLeft - strip.scrollLeft), width: tab.width }
}

describe('revealScrollLeft', () => {
  it('brings the last tab into view at 320 px, with the margin to its right', () => {
    const site: TabBox = { left: 454, width: 44 }
    const left = revealScrollLeft(PHONE, site)
    expect(left).toBe(202)
    const shown = after(PHONE, site, left!)
    expect(shown.left).toBeGreaterThanOrEqual(PHONE.left + TAB_MARGIN)
    expect(shown.left + shown.width + TAB_MARGIN).toBeLessThanOrEqual(PHONE.left + PHONE.clientWidth)
  })

  it('leaves the strip alone when the tab is already in view', () => {
    expect(revealScrollLeft(PHONE, { left: 76, width: 82 })).toBeNull()
    expect(revealScrollLeft(PHONE, { left: 160, width: 70 })).toBeNull()
  })

  it('scrolls back left for a tab off to the left, stopping at the start', () => {
    const scrolled = { ...PHONE, scrollLeft: 218 }
    // Overview, 4 px into the content: now 214 px to the left of the strip
    expect(revealScrollLeft(scrolled, { left: 72 + 4 - 218, width: 82 })).toBe(0)
    // a middle tab just off the left edge: moves only far enough, plus the margin
    expect(revealScrollLeft(scrolled, { left: 60, width: 70 })).toBe(218 - 12 - TAB_MARGIN)
  })

  it('never scrolls past the end of the strip', () => {
    const last: TabBox = { left: 72 + 450, width: 8 }
    expect(revealScrollLeft(PHONE, last)).toBe(PHONE.scrollWidth - PHONE.clientWidth)
  })

  it('nudges a tab that is in view but flush against an edge', () => {
    const flush: TabBox = { left: 72 + 240 - 60, width: 60 }
    expect(revealScrollLeft(PHONE, flush)).toBe(TAB_MARGIN)
  })

  it('shows the start of a tab wider than the strip', () => {
    const wide: TabBox = { left: 72 + 100, width: 300 }
    expect(revealScrollLeft({ ...PHONE, scrollWidth: 600 }, wide)).toBe(100 - TAB_MARGIN)
  })

  it('does nothing when the tabs fit or the move is under a pixel', () => {
    const roomy: StripBox = { left: 72, scrollLeft: 0, clientWidth: 900, scrollWidth: 900 }
    expect(revealScrollLeft(roomy, { left: 454, width: 44 })).toBeNull()
    // already at the end (fractional scrollLeft from a zoomed page): no further move
    const atEnd = { ...PHONE, scrollLeft: 217.6 }
    expect(revealScrollLeft(atEnd, { left: 454 - 217.6, width: 44 })).toBeNull()
  })
})

describe('the strip', () => {
  it('wraps instead of scrolling below lg, where a tablet column is about as wide as the tabs', () => {
    // measured at 768 px beside the expanded sidebar, back when there were six tabs: 464 px of column,
    // 472 px of tabs at gap-6, so a strip that scrolled there cut Overview or Site with nothing to say
    // so (no-scrollbar)
    const nav = /<nav\s[^>]*className="([^"]*)"/.exec(pageSource)?.[1].split(' ') ?? []
    expect(nav).toContain('no-scrollbar')
    expect(nav).toEqual(expect.arrayContaining(['max-lg:flex-wrap', 'max-lg:overflow-visible']))
    expect(nav.filter((c) => c.startsWith('max-sm:') || c.startsWith('max-md:'))).toEqual([])
  })
})
