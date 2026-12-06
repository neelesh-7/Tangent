/**
 * A line of maths wider than its box scrolls inside the box, and phones show no scroll bar there:
 * the box's right edge fades while more of the line is hidden (phones-layout/display-math-cut-no-cue,
 * w0-practice-content/cars-mistake-work-cut-on-phone). No DOM here: a stand-in box and a stand-in
 * ResizeObserver drive scrollCue.ts, and the CSS is read as text.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import mathTextSource from './MathText.tsx?raw'
import texSource from './Tex.tsx?raw'
import indexCss from '../../index.css?raw'
import { SCROLL_BOXES, SCROLL_CUE_ATTR, scrollBoxesAround, scrollCueFor, watchScrollCue } from './scrollCue'

// scroll-cue.css is handed over empty by vitest (vite.config.ts), so it is read from disk; src is
// type-checked with vite/client's types only, so fs loads untyped (as in homePage.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const cueCss = fs.readFileSync(new URL('./scroll-cue.css', import.meta.url), 'utf8')

/** A box with a line of maths in it: 300 px wide, the line 400 px. */
class Box {
  scrollWidth = 400
  clientWidth = 300
  scrollLeft = 0
  isConnected = true
  classes: string[]
  children: Box[] = []
  parentElement: Box | null = null
  private attrs = new Map<string, string>()
  readonly listeners = new Map<string, (e: Event) => void>()

  constructor(classes = 'katex-display', parent?: Box) {
    this.classes = classes.split(' ')
    if (parent) {
      this.parentElement = parent
      parent.children.push(this)
    }
  }
  hasAttribute(name: string) {
    return this.attrs.has(name)
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value)
  }
  removeAttribute(name: string) {
    this.attrs.delete(name)
  }
  addEventListener(type: string, fn: (e: Event) => void) {
    this.listeners.set(type, fn)
  }
  removeEventListener(type: string, fn: (e: Event) => void) {
    if (this.listeners.get(type) === fn) this.listeners.delete(type)
  }
  matches(selector: string) {
    return selector.split(',').some((s) => this.classes.includes(s.trim().replace(/^\./, '')))
  }
  closest(selector: string): Box | null {
    return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null)
  }
  /** the student swipes the line */
  scrollTo(left: number) {
    this.scrollLeft = left
    this.listeners.get('scroll')?.({ currentTarget: this } as unknown as Event)
  }
  get cue() {
    return this.getAttribute(SCROLL_CUE_ATTR)
  }
}

const observed = new Set<Box>()
let report: (entries: { target: Box }[]) => void = () => {}
class FakeResizeObserver {
  constructor(callback: (entries: { target: Box }[]) => void) {
    report = callback
  }
  observe(box: Box) {
    observed.add(box)
  }
  unobserve(box: Box) {
    observed.delete(box)
  }
  disconnect() {}
}
/** The ResizeObserver reports every box it watches (as it does straight after observe, or on a resize). */
const resize = () => report([...observed].map((target) => ({ target })))
const watch = (box: Box) => watchScrollCue(box as unknown as HTMLElement)
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeAll(() => vi.stubGlobal('ResizeObserver', FakeResizeObserver))
afterAll(() => vi.unstubAllGlobals())

describe('when a line of maths shows its scroll cue', () => {
  it('"more" while some of the line is hidden to the right, "end" at the end, none when it fits', () => {
    expect(scrollCueFor({ scrollWidth: 425, clientWidth: 358, scrollLeft: 0 })).toBe('more')
    expect(scrollCueFor({ scrollWidth: 425, clientWidth: 358, scrollLeft: 30 })).toBe('more')
    expect(scrollCueFor({ scrollWidth: 425, clientWidth: 358, scrollLeft: 67 })).toBe('end')
    // a phone may stop a fraction of a pixel short of the end
    expect(scrollCueFor({ scrollWidth: 425, clientWidth: 358, scrollLeft: 66.4 })).toBe('end')
    expect(scrollCueFor({ scrollWidth: 358, clientWidth: 358, scrollLeft: 0 })).toBeNull()
    // a pixel of rounding is not a hidden line
    expect(scrollCueFor({ scrollWidth: 359, clientWidth: 358, scrollLeft: 0 })).toBeNull()
  })

  it('marks a wide line, follows the swipe to the end and back, and clears once the line fits', () => {
    const box = new Box()
    const stop = watch(box)
    expect(observed.has(box)).toBe(true)
    resize()
    expect(box.cue).toBe('more')
    box.scrollTo(100)
    expect(box.cue).toBe('end')
    box.scrollTo(40)
    expect(box.cue).toBe('more')
    // the phone turns sideways: the line fits
    box.clientWidth = 500
    resize()
    expect(box.cue).toBeNull()
    stop()
  })

  it('stops listening once nothing shows the box, and takes the cue off', async () => {
    const box = new Box()
    const stopA = watch(box)
    const stopB = watch(box) // two formulas in one answer choice
    resize()
    expect(box.cue).toBe('more')
    stopA()
    expect(observed.has(box)).toBe(true)
    expect(box.listeners.has('scroll')).toBe(true)
    stopB()
    expect(observed.has(box)).toBe(false)
    expect(box.listeners.has('scroll')).toBe(false)
    await tick()
    expect(box.cue).toBeNull()
  })

  it('keeps the cue while React swaps one watch for the next (the maths changed), so the fade does not flash', async () => {
    const box = new Box()
    const stop = watch(box)
    resize()
    stop()
    const again = watch(box)
    await tick()
    expect(box.cue).toBe('more')
    again()
  })

  it('finds the boxes a formula sits in: its own, KaTeX’s display box inside it, and an answer choice around it', () => {
    const choice = new Box('tg-math-scroll flex-1')
    const text = new Box('tg-mathtext', choice)
    const inline = new Box('tg-tex', text)
    expect(scrollBoxesAround(inline as unknown as Element)).toEqual([choice])
    const step = new Box('space-y-2')
    const display = new Box('tg-tex-display tg-tex-left', step)
    const katex = new Box('katex-display', display)
    expect(scrollBoxesAround(display as unknown as Element)).toEqual([display, katex])
  })
})

describe('the scroll cue’s look', () => {
  const boxes = SCROLL_BOXES.split(',').map((s) => s.trim())
  /** the declarations of the rule for each selector (they all share one :is() list) */
  const rule = (suffix: string, within = cueCss) =>
    new RegExp(`:is\\(${boxes.map((b) => b.replace('.', '\\.')).join(', ')}\\)${suffix.replace(/[[\]'=:-]/g, '\\$&')} \\{([^}]*)\\}`).exec(within)?.[1] ?? ''

  it('covers every box that scrolls a line of maths: KaTeX’s display box, Tex’s display box and .tg-math-scroll', () => {
    expect(boxes).toEqual(['.katex-display', '.tg-tex-display', '.tg-math-scroll'])
    // the boxes that scroll sideways (index.css) are the ones that get the cue
    expect(indexCss).toMatch(/\.katex-display \{[^}]*overflow-x: auto/)
    expect(indexCss).toMatch(/\.tg-math-scroll \{[^}]*overflow-x: auto/)
    expect(texSource).toMatch(/tg-tex-display [^']*overflow-x-auto/)
  })

  it('fades the right edge with a mask (any background, both themes) while more is hidden, and not at the end', () => {
    const cue = rule('[data-scroll-cue]')
    expect(cue).toMatch(/(?<!-)mask-image: linear-gradient\(to right, #000 calc\(100% - var\(--tg-scroll-fade\)\), transparent\)/)
    expect(cue).toMatch(/-webkit-mask-image: linear-gradient\(to right/)
    expect(rule("[data-scroll-cue='more']")).toMatch(/--tg-scroll-fade: 2rem/)
    // "end": the fade is 0, its registered start value
    expect(cueCss).toMatch(/@property --tg-scroll-fade \{[^}]*syntax: '<length>';[^}]*initial-value: 0px;/)
    expect(cueCss).not.toMatch(/\[data-scroll-cue='end'\]/)
    // no colours: nothing to get wrong in the dark theme
    expect(cueCss.replace(/#000/g, '')).not.toMatch(/#[0-9a-f]{3,6}\b|rgb|hsl|var\(--color/i)
  })

  it('eases the fade in and out, at once with reduced motion, and never prints it', () => {
    expect(rule('[data-scroll-cue]')).toMatch(/transition: --tg-scroll-fade 200ms/)
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(cueCss)?.[1] ?? ''
    expect(rule('[data-scroll-cue]', reduced)).toMatch(/transition: none/)
    const print = /@media print \{([\s\S]*?)\n\}/.exec(cueCss)?.[1] ?? ''
    expect(rule('[data-scroll-cue]', print)).toMatch(/(?<!-)mask-image: none/)
  })

  it('is loaded with the maths, and every formula watches its boxes', () => {
    // Tex renders every formula (MathText and the lesson notes through renderInline, the rest directly)
    expect(mathTextSource).toContain("export { Tex, type TexProps } from './Tex'")
    expect(texSource).toContain("import './scroll-cue.css'")
    expect(texSource).toMatch(/export function Tex\([\s\S]*?useScrollCue\(ref, html\)/)
    expect(texSource.match(/ref=\{ref\}/g)).toHaveLength(2)
  })
})
