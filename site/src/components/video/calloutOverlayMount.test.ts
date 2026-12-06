import type { ReactElement, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CalloutOverlay, type CalloutOverlayProps } from './CalloutOverlay'
import { prepareCallouts } from './callouts'

/**
 * Opening a lesson mounts the player and, with it, the callout overlay, and that mount must not read
 * the layout. React runs layout effects (and the state updaters they call) inside the commit, before
 * the browser has laid the new page out, so a read there forces the whole page's first layout early,
 * inside the long task that opening a lesson already is (250 to 360 ms in the browser simulations).
 * The overlay's useVideoFrame used to measure the player that way, at mount.
 *
 * The tests run without a DOM, so for the overlay React's hooks are a small runner instead: it keeps
 * their state, runs an effect when its deps change, attaches refs as a commit does and renders again at
 * once after an update from a ref or a layout effect (React's sync re-render, still inside the
 * commit). The elements are stubs that log every layout read, and the test plays the
 * ResizeObserver, which the browser calls once the page is laid out.
 *
 * The same runner shows the caption's black box drawn around its lines (checks of Dec 6: on a player
 * under 576 px it stayed 90% wide around two or three short balanced lines), measured in the
 * observer's callback too, never inside the commit.
 */
const run = vi.hoisted(() => {
  type Cleanup = void | (() => void)
  type Deps = readonly unknown[] | undefined
  interface StateSlot {
    value: unknown
    set: (next: unknown) => void
  }
  interface EffectSlot {
    effect: true
    deps: Deps
    cleanup: Cleanup
  }
  interface MemoSlot {
    deps: Deps
    value: unknown
  }

  let slots: unknown[] = []
  let cursor = 0
  let dirty = false
  const layout: (() => void)[] = []
  const passive: (() => void)[] = []

  const same = (a: Deps, b: Deps) => a !== undefined && b !== undefined && a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
  const drain = (queue: (() => void)[]) => {
    for (const job of queue.splice(0)) job()
  }
  const effect = (queue: (() => void)[]) => (fn: () => Cleanup, deps?: Deps) => {
    const i = cursor++
    const prev = slots[i] as EffectSlot | undefined
    if (prev && same(prev.deps, deps)) return
    const slot: EffectSlot = { effect: true, deps, cleanup: undefined }
    slots[i] = slot
    queue.push(() => {
      if (typeof prev?.cleanup === 'function') prev.cleanup()
      slot.cleanup = fn()
    })
  }

  const hooks = {
    useState(init: unknown) {
      const i = cursor++
      if (!(i in slots)) {
        const slot: StateSlot = { value: typeof init === 'function' ? (init as () => unknown)() : init, set: () => {} }
        // React works an updater out at once when nothing else is queued, and otherwise in the
        // re-render that ends the commit: inside the commit either way
        slot.set = (next) => {
          const value = typeof next === 'function' ? (next as (prev: unknown) => unknown)(slot.value) : next
          if (Object.is(value, slot.value)) return
          slot.value = value
          dirty = true
        }
        slots[i] = slot
      }
      const slot = slots[i] as StateSlot
      return [slot.value, slot.set]
    },
    useRef(init: unknown) {
      const i = cursor++
      if (!(i in slots)) slots[i] = { current: init }
      return slots[i]
    },
    useMemo(fn: () => unknown, deps?: Deps) {
      const i = cursor++
      const prev = slots[i] as MemoSlot | undefined
      if (prev && same(prev.deps, deps)) return prev.value
      const slot: MemoSlot = { deps, value: fn() }
      slots[i] = slot
      return slot.value
    },
    useCallback(fn: unknown, deps?: Deps) {
      return hooks.useMemo(() => fn, deps)
    },
    useLayoutEffect: effect(layout),
    useEffect: effect(passive),
  }

  /** One commit as React makes it: render, attach refs, run layout effects (an update there renders again at once), then passive effects. */
  function render<T>(draw: () => T, attach: (tree: T) => void): T {
    let tree: T
    do {
      dirty = false
      cursor = 0
      tree = draw()
      attach(tree)
      drain(layout)
    } while (dirty)
    drain(passive)
    return dirty ? render(draw, attach) : tree
  }

  return {
    hooks,
    render,
    /** an update is waiting for the next render */
    get dirty() {
      return dirty
    },
    unmount() {
      for (const slot of slots) {
        const fx = slot as Partial<EffectSlot> | undefined
        if (fx?.effect && typeof fx.cleanup === 'function') fx.cleanup()
      }
      slots = []
      layout.length = 0
      passive.length = 0
      dirty = false
    },
  }
})

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...run.hooks }))

interface Read {
  /** 'commit' is inside React's commit (a forced layout); 'observer' is the ResizeObserver's callback, after layout */
  phase: 'commit' | 'observer'
  what: string
}
const reads: Read[] = []
let phase: Read['phase'] = 'commit'
const player = { w: 1280, h: 720 }
/** an element's own size where it isn't the player's (the caption's box) */
const boxes = new Map<string, { w: number; h: number }>()

function logRead<T>(name: string, what: string, value: T): T {
  reads.push({ phase, what: `${name}.${what}` })
  return value
}

/** A stand-in for an element: every layout read is logged with the phase it came in. */
function stubElement(name: string): object {
  const style: Record<string, string> = {}
  const rect = () => {
    const own = boxes.get(name) ?? player
    // a width of its own (an inline style.width) is the width the browser gives it
    const w = style.width ? parseFloat(style.width) : own.w
    const h = own.h
    return { x: 0, y: 0, left: 0, top: 0, width: w, height: h, right: w, bottom: h }
  }
  return {
    name,
    style,
    get clientWidth() {
      return logRead(name, 'clientWidth', player.w)
    },
    get clientHeight() {
      return logRead(name, 'clientHeight', player.h)
    },
    get offsetWidth() {
      return logRead(name, 'offsetWidth', player.w)
    },
    get offsetHeight() {
      return logRead(name, 'offsetHeight', player.h)
    },
    get scrollWidth() {
      return logRead(name, 'scrollWidth', player.w)
    },
    get scrollHeight() {
      return logRead(name, 'scrollHeight', player.h)
    },
    getBoundingClientRect: () => logRead(name, 'getBoundingClientRect()', rect()),
    getClientRects: () => logRead(name, 'getClientRects()', [rect()]),
  }
}

class FakeResizeObserver {
  static live = new Set<FakeResizeObserver>()
  readonly targets = new Set<object>()
  readonly callback: (entries: unknown[], observer: FakeResizeObserver) => void
  constructor(callback: (entries: unknown[], observer: FakeResizeObserver) => void) {
    this.callback = callback
    FakeResizeObserver.live.add(this)
  }
  observe(target: object) {
    this.targets.add(target)
  }
  unobserve(target: object) {
    this.targets.delete(target)
  }
  disconnect() {
    this.targets.clear()
    FakeResizeObserver.live.delete(this)
  }
}

const watching = (target: object) => [...FakeResizeObserver.live].filter((ro) => ro.targets.has(target))

/** What the browser does once it has laid the page out: each observer of the element gets its size. */
function layOut(target: object, w: number, h: number) {
  player.w = w
  player.h = h
  report(target, w, h)
}

/** Each observer of an element inside the player gets the element's size (the player's stays as it is). */
function report(target: object, w: number, h: number) {
  const size = [{ inlineSize: w, blockSize: h }]
  const entry = { target, contentRect: { x: 0, y: 0, left: 0, top: 0, width: w, height: h, right: w, bottom: h }, contentBoxSize: size, borderBoxSize: size, devicePixelContentBoxSize: size }
  phase = 'observer'
  try {
    for (const ro of watching(target)) ro.callback([entry], ro)
  } finally {
    phase = 'commit'
  }
}

interface Props {
  className?: string
  style?: Record<string, unknown>
  children?: ReactNode
  ref?: unknown
}
type Element = ReactElement<Props>

function isElement(node: unknown): node is Element {
  return typeof node === 'object' && node !== null && 'type' in node && 'props' in node
}

/** Every element of the overlay's own markup with its place in the tree (its components, TitleStrip and LowerThird, are not rendered). */
function* walk(node: ReactNode, path = 'root'): Generator<[string, Element]> {
  if (Array.isArray(node)) {
    for (const [i, child] of node.entries()) yield* walk(child as ReactNode, `${path}.${i}`)
    return
  }
  if (!isElement(node)) return
  yield [path, node]
  if (typeof node.type === 'string') yield* walk(node.props.children, `${path}>`)
}

const NAMES: [string, string][] = [
  ['z-20', 'overlay'],
  ['flex-col', 'lower stack'],
  ['justify-center', 'caption'],
]
const nameOf = (el: Element) => NAMES.find(([cls]) => el.props.className?.split(' ').includes(cls))?.[1] ?? String(el.type)

const setRef = (ref: unknown, node: object | null) => {
  if (typeof ref === 'function') ref(node)
  else (ref as { current: unknown }).current = node
}

/** Refs as a commit attaches them: a new or changed ref gets its element (a stub), a gone one gets null. */
const attached = new Map<string, { ref: unknown; node: object }>()
function attach(tree: ReactNode) {
  const seen = new Set<string>()
  for (const [path, el] of walk(tree)) {
    const ref = el.props.ref
    if (typeof el.type !== 'string' || !ref) continue
    seen.add(path)
    const prev = attached.get(path)
    if (prev?.ref === ref) continue
    if (prev) setRef(prev.ref, null)
    const node = prev?.node ?? stubElement(nameOf(el))
    setRef(ref, node)
    attached.set(path, { ref, node })
  }
  for (const [path, prev] of attached) {
    if (seen.has(path)) continue
    setRef(prev.ref, null)
    attached.delete(path)
  }
}

let props: CalloutOverlayProps
let tree: ReactNode = null
function show(next: Partial<CalloutOverlayProps> = {}) {
  props = { ...props, ...next }
  tree = run.render(() => CalloutOverlay(props) as ReactNode, attach)
}
const find = (test: (el: Element) => boolean) => [...walk(tree)].find(([, el]) => test(el))?.[1]
const stack = () => find((el) => nameOf(el) === 'lower stack')
/** the box the title strip is drawn in (the frame, once known) */
const titleBox = () => find((el) => el.props.className === '@container absolute')
const overlayNode = () => {
  const node = attached.get('root')?.node
  if (!node) throw new Error('the overlay root has no element')
  return node
}
const commitReads = () => reads.filter((r) => r.phase === 'commit').map((r) => r.what)

/** A loaded lesson video, paused at the start (Html5Player hands the overlay its element). */
function fakeVideo(): HTMLVideoElement {
  return { readyState: 1, currentTime: 0, videoWidth: 1920, videoHeight: 1080, addEventListener() {}, removeEventListener() {} } as unknown as HTMLVideoElement
}
// First Principles opens on a title callout from 0 s
const TITLE_AT_START = prepareCallouts([{ t: 0, until: 8.6, kind: 'title', text: 'Derivatives Using First Principles' }])

beforeEach(() => {
  reads.length = 0
  phase = 'commit'
  player.w = 1280
  player.h = 720
  boxes.clear()
  attached.clear()
  FakeResizeObserver.live.clear()
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.stubGlobal('getComputedStyle', (el: { name?: string }) =>
    logRead(el.name ?? 'element', 'getComputedStyle()', { rowGap: '8px', paddingLeft: '12px', paddingRight: '12px' }),
  )
  // as Html5Player mounts it on a lesson page: before the first play nothing is on (overlayOn), the
  // control bar is up and there is no caption or paused Play yet
  props = { video: fakeVideo(), callouts: TITLE_AT_START, enabled: false, controlsShown: true, caption: '', pausedPlay: null }
  tree = null
})

afterEach(() => {
  run.unmount()
  vi.unstubAllGlobals()
})

describe('the callout overlay on opening a lesson', () => {
  it('mounts without reading the layout, and takes the player size from the observer that reports after layout', () => {
    show()
    // the old mount measured at once: overlay.clientWidth and overlay.clientHeight inside the commit
    expect(commitReads()).toEqual([])
    expect(reads).toEqual([])
    expect(watching(overlayNode())).toHaveLength(1)
    // no frame yet: the lower stack spans the player, and nothing is up before the first play
    expect(stack()?.props.style).toBeUndefined()
    expect(stack()?.props.className).toContain('inset-x-0')
    expect(titleBox()).toBeUndefined()

    layOut(overlayNode(), 1280, 720)
    expect(run.dirty).toBe(true)
    show()
    expect(stack()?.props.style).toEqual({ left: 0, width: 1280 })
    expect(stack()?.props.className).not.toContain('inset-x-0')
    expect(commitReads()).toEqual([])
  })

  it('shows the title from 0 s at the first play, in the frame the observer gave (letterboxed fullscreen on a 16:10 screen)', () => {
    show()
    layOut(overlayNode(), 1280, 800)
    show()
    // the first play (Html5Player's overlayOn)
    show({ enabled: true })
    expect(titleBox()?.props.style).toEqual({ left: 0, top: 40, width: 1280, height: 720 })
    expect(stack()?.props.style).toEqual({ left: 0, width: 1280 })
    expect(commitReads()).toEqual([])
  })

  it('fills the player before the first callback, the frame of a 16:9 video in the 16:9 player', () => {
    // never the case on a lesson page (the overlay is off until the first play, long after the
    // first frame), but it holds if the overlay were on before the observer reported
    show({ enabled: true })
    expect(titleBox()?.props.style).toEqual({ inset: 0 })
    expect(stack()?.props.style).toBeUndefined()
    expect(reads).toEqual([])
  })

  it('follows the player size through fullscreen and back, and a callback with the same size changes nothing', () => {
    show({ enabled: true })
    const root = overlayNode()
    layOut(root, 1280, 720)
    show()
    expect(titleBox()?.props.style).toEqual({ left: 0, top: 0, width: 1280, height: 720 })

    // an ultrawide screen pillarboxes the picture
    layOut(root, 2560, 1080)
    show()
    expect(titleBox()?.props.style).toEqual({ left: 320, top: 0, width: 1920, height: 1080 })
    expect(stack()?.props.style).toEqual({ left: 320, width: 1920 })

    layOut(root, 2560, 1080)
    expect(run.dirty).toBe(false)

    // back from fullscreen on a phone, at the fractional size the layout gives (the entry's own size)
    layOut(root, 343.5, 193.21875)
    show()
    const style = stack()?.props.style ?? {}
    expect(style.left).toBeCloseTo(0, 6)
    expect(style.width).toBeCloseTo(343.5, 6)
    expect(commitReads()).toEqual([])
  })

  it('without a ResizeObserver reads nothing and keeps to the whole player', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    show({ enabled: true })
    expect(reads).toEqual([])
    expect(titleBox()?.props.style).toEqual({ inset: 0 })
  })

  it('stops observing when the player goes', () => {
    show()
    const root = overlayNode()
    expect(watching(root)).toHaveLength(1)
    run.unmount()
    expect(watching(root)).toHaveLength(0)
  })
})

describe("the caption's box", () => {
  interface Stub {
    name: string
    style: Record<string, string>
  }
  /** the widths of the caption's lines as the browser laid them out (a Range over its text gives one rect a line) */
  let lines: number[] = []
  /**
   * The box's own width each time its lines were read. The stub's lines don't wrap to it, so this is
   * what shows a measure taken inside the last width: a browser would wrap the lines in that box.
   */
  let linesReadIn: string[] = []
  beforeEach(() => {
    lines = []
    linesReadIn = []
    vi.stubGlobal('document', {
      createRange: () => {
        let node: Partial<Stub> = {}
        return {
          selectNodeContents: (n: Partial<Stub>) => {
            node = n
          },
          getClientRects: () => {
            linesReadIn.push(node.style?.width ?? '')
            return logRead(node.name ?? 'node', 'range.getClientRects()', lines.map((width) => ({ width })))
          },
        }
      },
    })
  })
  const nodeNamed = (name: string): Stub => {
    const hit = [...attached.values()].find((a) => (a.node as Partial<Stub>).name === name)
    if (!hit) throw new Error(`no ${name} element`)
    return hit.node as Stub
  }
  const boxReads = (inPhase?: Read['phase']) => reads.filter((r) => r.what.startsWith('p.') && (!inPhase || r.phase === inPhase))
  /** a 600 px window: a 521 px player, its lower stack 497 px wide inside its padding, the controls up */
  const STACK = { w: 497, h: 197 }

  it('is drawn around two balanced lines, not left 90% of the player wide (checks of Dec 6)', () => {
    // a first-principles cue at 0:11: two balanced lines of 226 and 232 px in a 440 px box, 184 px of it empty black
    show({ enabled: true, caption: 'so the derivative of f at x is the limit as h goes to 0 of the slope of the secant' })
    const box = nodeNamed('p')
    boxes.set('p', { w: 439.9, h: 50.5 })
    lines = [226.4, 231.6]
    // laid out first with no width of its own, and nothing of it read inside the commit
    expect(box.style.width).toBe('')
    expect(boxReads()).toEqual([])
    report(nodeNamed('lower stack'), STACK.w, STACK.h)
    // the widest line, a pixel to spare and its 12 px padding each side
    expect(box.style.width).toBe('257px')
    expect(boxReads('observer').map((r) => r.what)).toEqual(expect.arrayContaining(['p.range.getClientRects()', 'p.getBoundingClientRect()']))
    expect(boxReads('commit')).toEqual([])
  })

  it('lays each new cue out with no width of its own, then draws the box around its lines', () => {
    show({ enabled: true, caption: 'so the derivative of f at x is the limit as h goes to 0 of the slope of the secant' })
    const box = nodeNamed('p')
    const stack = nodeNamed('lower stack')
    boxes.set('p', { w: 439.9, h: 50.5 })
    lines = [226.4, 231.6]
    report(stack, STACK.w, STACK.h)
    expect(box.style.width).toBe('257px')

    // the next cue: the last one's width goes before the browser lays it out, or its lines would wrap in it
    lines = [180.2, 171]
    show({ caption: 'and that limit, if it exists, is the derivative' })
    expect(nodeNamed('p')).toBe(box)
    expect(box.style.width).toBe('')
    expect(boxReads('commit')).toEqual([])
    report(stack, STACK.w, STACK.h)
    expect(box.style.width).toBe('206px')
  })

  it('leaves a box that is already around its text: a cue on one line', () => {
    show({ enabled: true, caption: 'the limit as h goes to 0' })
    const box = nodeNamed('p')
    boxes.set('p', { w: 199.3, h: 31.25 })
    lines = [175.3]
    report(nodeNamed('lower stack'), STACK.w, STACK.h)
    expect(box.style.width).toBe('')
  })

  it('measures again for a new player width, not for the stack following the control bar', () => {
    show({ enabled: true, caption: 'so the derivative of f at x is the limit as h goes to 0 of the slope of the secant' })
    const box = nodeNamed('p')
    const stack = nodeNamed('lower stack')
    boxes.set('p', { w: 439.9, h: 50.5 })
    lines = [226.4, 231.6]
    report(stack, STACK.w, STACK.h)
    const measured = boxReads().length
    // the controls hide: the stack grows taller over 200 ms, its width the same
    report(stack, STACK.w, STACK.h + 40)
    report(stack, STACK.w, STACK.h + 80)
    expect(boxReads()).toHaveLength(measured)
    expect(box.style.width).toBe('257px')
    // the phone turns: a 343 px player, its stack 319 px wide inside its padding
    boxes.set('p', { w: 287.1, h: 69.4 })
    lines = [140.5, 150.2, 120]
    report(stack, 319, 97)
    expect(boxReads().length).toBeGreaterThan(measured)
    expect(box.style.width).toBe('176px')
    // and back to the wider player: measured in the 176 px box, the box would look already fitted
    // (no narrower than its lines) and stay narrow, its lines wrapped as they were on the narrow player
    boxes.set('p', { w: 439.9, h: 50.5 })
    lines = [226.4, 231.6]
    report(stack, STACK.w, STACK.h)
    expect(box.style.width).toBe('257px')
    // each measure cleared the last width first, so the lines were laid out for the player they were read on
    expect(linesReadIn).toEqual(['', '', ''])
  })

  it('without a ResizeObserver reads nothing and leaves the box as it is', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    show({ enabled: true, caption: 'the limit as h goes to 0' })
    expect(nodeNamed('p').style.width).toBeUndefined()
    expect(reads).toEqual([])
  })
})
