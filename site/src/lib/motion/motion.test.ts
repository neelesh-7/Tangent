/**
 * The motion kit in node (no DOM): the reduced-motion gate, useGsap's lifecycle driven through
 * startGsap with a fake GSAP, every hook rendering to static markup without a sound, the pure
 * helpers, and the rule that gsap never lands in the entry chunk.
 */
import { createElement, StrictMode, useRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { REDUCE_MOTION_ATTR } from '../progress/preferences'
import { motionAllowed, useMotionAllowed } from './gate'
import type { GsapKit } from './gsap'
import appLayoutSrc from '../../components/layout/AppLayout.tsx?raw'
import { fadeRule, reveal, routeFadePath, staggerIn, useExpand, useFadeIn, useParallax, useReveal, useStaggerIn } from './presets'
import { debounce, useScrolledPast, useScrollRefresh, watchLayout } from './scroll'
import { EASE_OUT_CSS, EASE_OUT_POINTS, MOTION, cubicBezier, parallaxRange, parseSpeed, triggerUnreachable } from './timing'
import presetsSrc from './presets.ts?raw'
import { PENDING_TIMEOUT_IN_VIEW_MS, PENDING_TIMEOUT_MS, afterNextPaint, startGsap, useGsap } from './useGsap'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

// ---------------------------------------------------------------------------
// The gate
// ---------------------------------------------------------------------------

function stubDom({ osReduce = false, settingReduce = false } = {}) {
  vi.stubGlobal('window', {
    matchMedia: (query: string) => ({
      matches: osReduce && query.includes('prefers-reduced-motion: reduce'),
      addEventListener() {},
      removeEventListener() {},
    }),
  })
  vi.stubGlobal('document', {
    documentElement: { hasAttribute: (name: string) => settingReduce && name === REDUCE_MOTION_ATTR },
  })
}

describe('motion gate', () => {
  it('allows motion when neither the OS nor Settings asks to reduce it', () => {
    stubDom()
    expect(motionAllowed()).toBe(true)
  })

  it('stops motion when the OS asks for reduced motion', () => {
    stubDom({ osReduce: true })
    expect(motionAllowed()).toBe(false)
  })

  it('stops motion when Settings says "Always reduce"', () => {
    stubDom({ settingReduce: true })
    expect(motionAllowed()).toBe(false)
  })

  it('stops motion when both ask', () => {
    stubDom({ osReduce: true, settingReduce: true })
    expect(motionAllowed()).toBe(false)
  })

  it('is false where there is no DOM to animate', () => {
    expect(typeof window).toBe('undefined')
    expect(motionAllowed()).toBe(false)
  })

  it('the hook renders on the server (no media query there: allowed until the client says otherwise)', () => {
    const Probe = () => createElement('p', null, String(useMotionAllowed()))
    expect(renderToStaticMarkup(createElement(Probe))).toBe('<p>true</p>')
  })
})

// ---------------------------------------------------------------------------
// useGsap's lifecycle (startGsap)
// ---------------------------------------------------------------------------

interface FakeContext {
  scope: unknown
  reverted: number
  cleanups: (() => void)[]
  add: (fn: () => unknown) => unknown
  revert: () => void
}

interface FakeTween {
  targets: unknown
  vars: Record<string, unknown>
  progress: ReturnType<typeof vi.fn>
  scrollTrigger: { kill: ReturnType<typeof vi.fn> }
  callbacks: Record<string, () => void>
  eventCallback: (type: string, fn: () => void) => FakeTween
}

/**
 * Just enough of gsap: context() runs functions, keeps returned cleanups and runs them on revert
 * (called with no function, it returns the context running now, as gsap's does); from() records
 * a tween.
 */
function fakeKit() {
  const contexts: FakeContext[] = []
  const tweens: FakeTween[] = []
  let running: FakeContext | undefined
  const context = (fn?: () => unknown, scope?: unknown) => {
    if (!fn) return running
    const ctx: FakeContext = {
      scope,
      reverted: 0,
      cleanups: [],
      add(f) {
        const outer = running
        running = ctx
        try {
          const result = f()
          if (typeof result === 'function') ctx.cleanups.push(result as () => void)
          return result
        } finally {
          running = outer
        }
      },
      revert() {
        ctx.reverted++
        for (const f of ctx.cleanups.splice(0)) f()
      },
    }
    contexts.push(ctx)
    ctx.add(fn)
    return ctx
  }
  const from = (targets: unknown, vars: Record<string, unknown>) => {
    const tween: FakeTween = {
      targets,
      vars,
      progress: vi.fn(),
      scrollTrigger: { kill: vi.fn() },
      callbacks: {},
      eventCallback(type, fn) {
        tween.callbacks[type] = fn
        return tween
      },
    }
    tweens.push(tween)
    return tween
  }
  return { kit: { gsap: { context, from } } as unknown as GsapKit, contexts, tweens }
}

const scope = (connected = true) => ({ isConnected: connected }) as unknown as HTMLElement
const hideable = () => ({ style: { visibility: '' } }) as unknown as HTMLElement

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('startGsap (the body of useGsap)', () => {
  it('runs the setup at once, inside a context scoped to the element, when GSAP is loaded', () => {
    const { kit, contexts } = fakeKit()
    const el = scope()
    const undo = vi.fn()
    const setup = vi.fn(() => undo)
    const stop = startGsap(el, setup, {}, { getKit: () => kit })
    expect(setup).toHaveBeenCalledTimes(1)
    expect(setup).toHaveBeenCalledWith(kit, el)
    expect(contexts).toHaveLength(1)
    expect(contexts[0].scope).toBe(el)
    stop()
    expect(contexts[0].reverted).toBe(1)
    expect(undo).toHaveBeenCalledTimes(1)
  })

  it('survives StrictMode: mount, revert, mount leaves exactly one live context', () => {
    const { kit, contexts } = fakeKit()
    const el = scope()
    const setup = vi.fn()
    const deps = { getKit: () => kit }
    startGsap(el, setup, {}, deps)() // first mount and its StrictMode cleanup
    const stop = startGsap(el, setup, {}, deps)
    expect(setup).toHaveBeenCalledTimes(2)
    expect(contexts.map((c) => c.reverted)).toEqual([1, 0])
    stop()
    expect(contexts.map((c) => c.reverted)).toEqual([1, 1])
  })

  it('waits for the download, keeping animated content hidden until its starting state is set', async () => {
    const { kit } = fakeKit()
    const load = deferred<GsapKit>()
    const heading = hideable()
    let visibilityDuringSetup = ''
    const setup = vi.fn(() => {
      visibilityDuringSetup = heading.style.visibility
    })
    const stop = startGsap(scope(), setup, { hideWhileLoading: () => [heading] }, { getKit: () => null, load: () => load.promise })
    expect(setup).not.toHaveBeenCalled()
    expect(heading.style.visibility).toBe('hidden')
    load.resolve(kit)
    await load.promise
    expect(setup).toHaveBeenCalledTimes(1)
    expect(visibilityDuringSetup).toBe('hidden')
    expect(heading.style.visibility).toBe('')
    stop()
  })

  it('does nothing if the component unmounts before GSAP arrives', async () => {
    const { kit, contexts } = fakeKit()
    const load = deferred<GsapKit>()
    const heading = hideable()
    const setup = vi.fn()
    const stop = startGsap(scope(), setup, { hideWhileLoading: () => [heading] }, { getKit: () => null, load: () => load.promise })
    stop()
    expect(heading.style.visibility).toBe('')
    load.resolve(kit)
    await load.promise
    expect(setup).not.toHaveBeenCalled()
    expect(contexts).toHaveLength(0)
  })

  it('shows the content as rendered when GSAP fails to download', async () => {
    const load = deferred<GsapKit>()
    const heading = hideable()
    const setup = vi.fn()
    startGsap(scope(), setup, { hideWhileLoading: () => [heading] }, { getKit: () => null, load: () => load.promise })
    load.reject(new Error('offline'))
    await load.promise.catch(() => {})
    expect(setup).not.toHaveBeenCalled()
    expect(heading.style.visibility).toBe('')
  })

  it('gives up on a slow download: content shows, and the late arrival animates nothing', async () => {
    vi.useFakeTimers()
    const { kit } = fakeKit()
    const load = deferred<GsapKit>()
    const heading = hideable()
    const setup = vi.fn()
    startGsap(scope(), setup, { hideWhileLoading: () => [heading] }, { getKit: () => null, load: () => load.promise })
    vi.advanceTimersByTime(PENDING_TIMEOUT_MS - 1)
    expect(heading.style.visibility).toBe('hidden')
    vi.advanceTimersByTime(1)
    expect(heading.style.visibility).toBe('')
    load.resolve(kit)
    await load.promise
    expect(setup).not.toHaveBeenCalled()
  })

  // useStaggerIn on a section and useReveal on a heading inside it both hide the heading.
  const twoHooks = (heading: HTMLElement, deps: { getKit: () => null; load: () => Promise<GsapKit> }, setupB = vi.fn()) => [
    startGsap(scope(), vi.fn(), { hideWhileLoading: () => [heading] }, deps),
    startGsap(scope(), setupB, { hideWhileLoading: () => [heading] }, deps),
  ]

  it('two hooks hiding the same element: it shows once GSAP arrives', async () => {
    const { kit } = fakeKit()
    const load = deferred<GsapKit>()
    const heading = hideable()
    const stops = twoHooks(heading, { getKit: () => null, load: () => load.promise })
    expect(heading.style.visibility).toBe('hidden')
    load.resolve(kit)
    await load.promise
    expect(heading.style.visibility).toBe('')
    for (const stop of stops) stop()
    expect(heading.style.visibility).toBe('')
  })

  it('two hooks hiding the same element: it shows when the wait runs out', () => {
    vi.useFakeTimers()
    const heading = hideable()
    twoHooks(heading, { getKit: () => null, load: () => new Promise<GsapKit>(() => {}) })
    vi.advanceTimersByTime(PENDING_TIMEOUT_MS - 1)
    expect(heading.style.visibility).toBe('hidden')
    vi.advanceTimersByTime(1)
    expect(heading.style.visibility).toBe('')
  })

  it('two hooks hiding the same element: it stays hidden until the last lets go, then gets its own value back', async () => {
    const { kit } = fakeKit()
    const load = deferred<GsapKit>()
    const heading = hideable()
    heading.style.visibility = 'visible'
    let duringSetupB = ''
    const setupB = vi.fn(() => {
      duringSetupB = heading.style.visibility
    })
    const [stopA] = twoHooks(heading, { getKit: () => null, load: () => load.promise }, setupB)
    stopA() // the first component unmounts while GSAP is still on its way
    stopA() // and a second cleanup changes nothing
    expect(heading.style.visibility).toBe('hidden')
    load.resolve(kit)
    await load.promise
    expect(setupB).toHaveBeenCalledTimes(1)
    expect(duringSetupB).toBe('hidden') // still hidden while the second sets its starting state
    expect(heading.style.visibility).toBe('visible')
  })

  it('waits less for hidden content that is already on screen', () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { innerHeight: 800 })
    const at = (top: number) => Object.assign(hideable(), { getBoundingClientRect: () => ({ top, bottom: top + 120 }) })
    const hero = at(160)
    const lower = at(1400)
    const never = { getKit: () => null, load: () => new Promise<GsapKit>(() => {}) }
    startGsap(scope(), vi.fn(), { hideWhileLoading: () => [hero] }, never)
    startGsap(scope(), vi.fn(), { hideWhileLoading: () => [lower] }, never)
    expect(PENDING_TIMEOUT_IN_VIEW_MS).toBeLessThanOrEqual(500)
    vi.advanceTimersByTime(PENDING_TIMEOUT_IN_VIEW_MS - 1)
    expect(hero.style.visibility).toBe('hidden')
    vi.advanceTimersByTime(1)
    expect(hero.style.visibility).toBe('')
    expect(lower.style.visibility).toBe('hidden')
    vi.advanceTimersByTime(PENDING_TIMEOUT_MS - PENDING_TIMEOUT_IN_VIEW_MS)
    expect(lower.style.visibility).toBe('')
  })

  it('with nothing to hide it never gives up on the download', async () => {
    vi.useFakeTimers()
    const { kit } = fakeKit()
    const load = deferred<GsapKit>()
    const setup = vi.fn()
    startGsap(scope(), setup, { hideWhileLoading: () => [] }, { getKit: () => null, load: () => load.promise })
    vi.advanceTimersByTime(PENDING_TIMEOUT_MS * 3)
    load.resolve(kit)
    await load.promise
    expect(setup).toHaveBeenCalledTimes(1)
  })

  it('reverts a setup that throws and keeps the page working', () => {
    const { kit, contexts } = fakeKit()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const stop = startGsap(
      scope(),
      () => {
        throw new Error('bad selector')
      },
      {},
      { getKit: () => kit },
    )
    expect(contexts[0].reverted).toBe(1)
    expect(error).toHaveBeenCalledTimes(1)
    stop()
    expect(contexts[0].reverted).toBe(1)
  })

  it('skips an element that left the page before GSAP arrived', async () => {
    const { kit } = fakeKit()
    const setup = vi.fn()
    startGsap(scope(false), setup, {}, { getKit: () => null, load: () => Promise.resolve(kit) })
    await Promise.resolve()
    await Promise.resolve()
    expect(setup).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// Entrances and keyboard focus
// ---------------------------------------------------------------------------

/** An element that takes focusin listeners; focus() moves focus inside it. */
function focusable(extra: Record<string, unknown> = {}) {
  const listeners = new Set<() => void>()
  const el = {
    nodeType: 1,
    isConnected: true,
    children: [{}, {}],
    focusWithin: false,
    addEventListener: (type: string, fn: () => void) => void (type === 'focusin' && listeners.add(fn)),
    removeEventListener: (type: string, fn: () => void) => void (type === 'focusin' && listeners.delete(fn)),
    matches: (selector: string) => selector === ':focus-within' && el.focusWithin,
    focus() {
      el.focusWithin = true
      for (const fn of [...listeners]) fn()
    },
    get listening() {
      return listeners.size
    },
    ...extra,
  }
  return el
}

const asElement = (el: ReturnType<typeof focusable>) => el as unknown as HTMLElement

describe('entrances finish as soon as keyboard focus reaches them', () => {
  const loaded = (kit: GsapKit) => ({ getKit: () => kit })

  it('staggerIn: tabbing into rows whose trigger has not fired shows them at once', () => {
    const { kit, tweens } = fakeKit()
    const rows = focusable()
    const stop = startGsap(asElement(rows), (k, s) => staggerIn(k, s), {}, loaded(kit))
    expect(tweens).toHaveLength(1)
    expect(tweens[0].vars).toMatchObject({ opacity: 0, scrollTrigger: { trigger: rows, once: true } })
    expect(rows.listening).toBe(1)
    rows.focus()
    expect(tweens[0].scrollTrigger.kill).toHaveBeenCalledWith(false, true) // the trigger goes, the tween stays
    expect(tweens[0].progress).toHaveBeenCalledWith(1) // its end state, clearProps included
    expect(rows.listening).toBe(0)
    stop()
  })

  it('staggerIn: stops listening once the entrance has played', () => {
    const { kit, tweens } = fakeKit()
    const rows = focusable()
    startGsap(asElement(rows), (k, s) => staggerIn(k, s), {}, loaded(kit))
    tweens[0].callbacks.onComplete()
    expect(rows.listening).toBe(0)
    rows.focus()
    expect(tweens[0].progress).not.toHaveBeenCalled()
  })

  it('staggerIn: stops listening when the component goes', () => {
    const { kit } = fakeKit()
    const rows = focusable()
    const stop = startGsap(asElement(rows), (k, s) => staggerIn(k, s), {}, loaded(kit))
    stop()
    expect(rows.listening).toBe(0)
  })

  it('staggerIn: finishes straight away when focus is already inside (a re-run after a dep change)', () => {
    const { kit, tweens } = fakeKit()
    const rows = focusable({ focusWithin: true })
    startGsap(asElement(rows), (k, s) => staggerIn(k, s), {}, loaded(kit))
    expect(tweens[0].progress).toHaveBeenCalledWith(1)
    expect(rows.listening).toBe(0)
  })

  it('reveal: a heading holding a link fades in, and focus on the link shows it at once', () => {
    const { kit, tweens } = fakeKit()
    const heading = focusable({ textContent: 'Limits · read the notes first', childNodes: [], querySelector: () => ({}) })
    const stop = startGsap(asElement(heading), (k, s) => reveal(k, s), {}, loaded(kit))
    expect(tweens).toHaveLength(1)
    expect(tweens[0].vars).toMatchObject({ opacity: 0 })
    heading.focus()
    expect(tweens[0].scrollTrigger.kill).toHaveBeenCalledWith(false, true)
    expect(tweens[0].progress).toHaveBeenCalledWith(1)
    stop()
    expect(heading.listening).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Layout reads wait for the first paint (opening a lesson)
// ---------------------------------------------------------------------------

/**
 * A stand-in for afterNextPaint: the test says when the browser has painted. Opening a lesson took a
 * 250 to 360 ms task (simulations, Dec 5): the first layout of the whole page (thousands of nodes of
 * notes and maths) was forced inside React's commit by the first code to read the layout there, the
 * title's SplitText with motion on.
 */
function paintLater() {
  const waiting: (() => void)[] = []
  const afterPaint = vi.fn((fn: () => void) => {
    waiting.push(fn)
    return () => {
      const i = waiting.indexOf(fn)
      if (i >= 0) waiting.splice(i, 1)
    }
  })
  return { afterPaint, paint: () => waiting.splice(0).forEach((fn) => fn()) }
}

describe('startGsap with afterPaint: a setup that measures waits for the first paint', () => {
  it('GSAP loaded: the setup runs after the paint, the heading hidden until its lines are in their starting place', () => {
    const { kit, contexts } = fakeKit()
    const { afterPaint, paint } = paintLater()
    const heading = hideable()
    let duringSetup = ''
    const setup = vi.fn(() => {
      duringSetup = heading.style.visibility
    })
    const stop = startGsap(scope(), setup, { hideWhileLoading: () => [heading], afterPaint: true }, { getKit: () => kit, afterPaint })
    expect(setup).not.toHaveBeenCalled() // before: it ran here, in the layout effect, inside React's commit
    expect(heading.style.visibility).toBe('hidden') // so the first paint never shows it in its final place
    paint()
    expect(setup).toHaveBeenCalledTimes(1)
    expect(duringSetup).toBe('hidden') // still hidden while SplitText splits it and the rise sets its start
    expect(heading.style.visibility).toBe('') // shown in the same task: no frame shows it unsplit
    stop()
    expect(contexts[0].reverted).toBe(1)
  })

  it('gone before the paint: the setup never runs and the heading is shown as rendered', () => {
    const { kit, contexts } = fakeKit()
    const { afterPaint, paint } = paintLater()
    const heading = hideable()
    const setup = vi.fn()
    const stop = startGsap(scope(), setup, { hideWhileLoading: () => [heading], afterPaint: true }, { getKit: () => kit, afterPaint })
    stop()
    expect(heading.style.visibility).toBe('')
    paint()
    expect(setup).not.toHaveBeenCalled()
    expect(contexts).toHaveLength(0)
  })

  it('a setup that throws after the paint is reverted, and the heading is shown', () => {
    const { kit, contexts } = fakeKit()
    const { afterPaint, paint } = paintLater()
    const heading = hideable()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    startGsap(
      scope(),
      () => {
        throw new Error('bad selector')
      },
      { hideWhileLoading: () => [heading], afterPaint: true },
      { getKit: () => kit, afterPaint },
    )
    paint()
    expect(contexts[0].reverted).toBe(1)
    expect(heading.style.visibility).toBe('')
  })

  it('focus already inside (a re-run after a dep change): runs at once, since hiding it would drop the focus', () => {
    const { kit } = fakeKit()
    const { afterPaint } = paintLater()
    const style = { visibility: '' }
    const heading = focusable({ focusWithin: true, style })
    const setup = vi.fn()
    startGsap(scope(), setup, { hideWhileLoading: () => [asElement(heading)], afterPaint: true }, { getKit: () => kit, afterPaint })
    expect(setup).toHaveBeenCalledTimes(1)
    expect(afterPaint).not.toHaveBeenCalled()
    expect(style.visibility).toBe('')
  })

  it('GSAP still downloading: the setup runs when it arrives, as without the option', async () => {
    const { kit } = fakeKit()
    const load = deferred<GsapKit>()
    const { afterPaint } = paintLater()
    const heading = hideable()
    const setup = vi.fn()
    startGsap(scope(), setup, { hideWhileLoading: () => [heading], afterPaint: true }, { getKit: () => null, load: () => load.promise, afterPaint })
    load.resolve(kit)
    await load.promise
    expect(setup).toHaveBeenCalledTimes(1)
    expect(heading.style.visibility).toBe('')
  })

  it('the heading reveal (SplitText) and the list stagger (a scroll trigger) ask for it', () => {
    const useReveal = presetsSrc.slice(presetsSrc.indexOf('export function useReveal('), presetsSrc.indexOf('// Stagger in'))
    expect(useReveal).toMatch(/hideWhileLoading: \(scope\) => pick\(scope, selector\),\s*\/\/[^\n]*\n\s*afterPaint: true,/)
    const useStagger = presetsSrc.slice(presetsSrc.indexOf('export function useStaggerIn('), presetsSrc.indexOf('// Parallax'))
    expect(useStagger).toContain('{ hideWhileLoading: items, afterPaint: true }')
  })
})

describe('while GSAP downloads, how long to wait is settled after the first paint', () => {
  it('whether hidden content is on screen is read after the paint, and the wait counts from there', () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { innerHeight: 800 })
    const { afterPaint, paint } = paintLater()
    const measure = vi.fn(() => ({ top: 160, bottom: 280 }))
    const hero = Object.assign(hideable(), { getBoundingClientRect: measure })
    startGsap(scope(), vi.fn(), { hideWhileLoading: () => [hero] }, { getKit: () => null, load: () => new Promise<GsapKit>(() => {}), afterPaint })
    expect(measure).not.toHaveBeenCalled() // before: measured here, which laid out the whole new page in the commit
    expect(hero.style.visibility).toBe('hidden')
    vi.advanceTimersByTime(PENDING_TIMEOUT_MS)
    expect(hero.style.visibility).toBe('hidden') // no paint yet, no wait yet
    paint()
    expect(measure).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(PENDING_TIMEOUT_IN_VIEW_MS - 1)
    expect(hero.style.visibility).toBe('hidden')
    vi.advanceTimersByTime(1)
    expect(hero.style.visibility).toBe('')
  })

  it('GSAP arriving before the paint: nothing is measured and no wait starts', async () => {
    vi.useFakeTimers()
    const { kit } = fakeKit()
    const load = deferred<GsapKit>()
    const { afterPaint, paint } = paintLater()
    const measure = vi.fn(() => ({ top: 160, bottom: 280 }))
    const hero = Object.assign(hideable(), { getBoundingClientRect: measure })
    const setup = vi.fn()
    startGsap(scope(), setup, { hideWhileLoading: () => [hero] }, { getKit: () => null, load: () => load.promise, afterPaint })
    load.resolve(kit)
    await load.promise
    expect(setup).toHaveBeenCalledTimes(1)
    expect(hero.style.visibility).toBe('')
    paint()
    expect(measure).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('gone before the paint: no wait starts', () => {
    vi.useFakeTimers()
    const { afterPaint, paint } = paintLater()
    const hero = hideable()
    const stop = startGsap(scope(), vi.fn(), { hideWhileLoading: () => [hero] }, { getKit: () => null, load: () => new Promise<GsapKit>(() => {}), afterPaint })
    stop()
    expect(afterPaint.mock.results[0].value).toBeTypeOf('function')
    paint()
    expect(vi.getTimerCount()).toBe(0)
    expect(hero.style.visibility).toBe('')
  })
})

describe('afterNextPaint', () => {
  function frames() {
    const waiting = new Map<number, () => void>()
    let last = 0
    vi.stubGlobal('requestAnimationFrame', (fn: () => void) => {
      waiting.set(++last, fn)
      return last
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => void waiting.delete(id))
    return () => {
      const due = [...waiting.values()]
      waiting.clear()
      due.forEach((fn) => fn())
    }
  }

  it('runs in a task queued from the next frame, so after that frame’s layout and paint', () => {
    vi.useFakeTimers()
    const frame = frames()
    const fn = vi.fn()
    afterNextPaint(fn)
    vi.advanceTimersByTime(100)
    expect(fn).not.toHaveBeenCalled() // no frame yet (a tab that is not showing waits here)
    frame()
    expect(fn).not.toHaveBeenCalled() // not in the frame callback, which runs before the frame's layout
    vi.advanceTimersByTime(0)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('can be cancelled before the frame or between the frame and the task', () => {
    vi.useFakeTimers()
    const frame = frames()
    const early = vi.fn()
    afterNextPaint(early)()
    const late = vi.fn()
    const cancelLate = afterNextPaint(late)
    frame()
    cancelLate()
    vi.advanceTimersByTime(10)
    expect(early).not.toHaveBeenCalled()
    expect(late).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// Fading in on a route change only
// ---------------------------------------------------------------------------

// src is type-checked with vite/client's types only, so fs loads untyped (as in homePage.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as {
  readdirSync(path: URL, options: { recursive: true }): string[]
  readFileSync(path: URL, encoding: 'utf8'): string
}

/** The pages and components (src-relative paths) whose source calls `name`. */
function callersOf(name: string): string[] {
  const src = new URL('../../', import.meta.url)
  const out: string[] = []
  for (const dir of ['components', 'pages']) {
    for (const file of fs.readdirSync(new URL(`${dir}/`, src), { recursive: true })) {
      const path = `${dir}/${file.replaceAll('\\', '/')}`
      if (!/\.tsx?$/.test(path) || /\.test\.tsx?$/.test(path)) continue
      if (new RegExp(`\\b${name}\\(`).test(fs.readFileSync(new URL(path, src), 'utf8'))) out.push(path)
    }
  }
  return out
}

describe('useFadeIn fades on a route change, not on the page the visit lands on', () => {
  it('skips the landing deps, then fades every run once they change', () => {
    const fades = fadeRule(['/'])
    expect(fades(['/'])).toBe(false) // the first run
    expect(fades(['/'])).toBe(false) // StrictMode's second run, or motion switched back on
    expect(fades(['/units'])).toBe(true)
    expect(fades(['/'])).toBe(true) // back on the landing route later: a route change too
  })

  it('fades from the first run when it mounted after the landing page', () => {
    expect(fadeRule(null)(['/units'])).toBe(true)
  })

  it('knows the landing page by the address the document was loaded at', async () => {
    vi.resetModules()
    const { onLandingPage } = await import('./presets')
    expect(onLandingPage()).toBe(false) // no DOM
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ name: 'https://example.test/units?u=2' }] as PerformanceEntryList)
    const at = (path: string) => {
      const url = new URL(path, 'https://example.test')
      vi.stubGlobal('window', {})
      vi.stubGlobal('location', { href: url.href, pathname: url.pathname, search: url.search })
    }
    at('/units?u=2#top')
    expect(onLandingPage()).toBe(true)
    at('/units/limits') // the app moved on before any useFadeIn mounted
    expect(onLandingPage()).toBe(false)
    at('/units?u=2')
    expect(onLandingPage()).toBe(false) // and that stays
  })

  it('follows the path through links and the back button, but not through a redirect', () => {
    expect(routeFadePath('/', '/units', 'PUSH')).toBe('/units')
    expect(routeFadePath('/units', '/', 'POP')).toBe('/')
    // an old address sent on to its new one: the page is not faded in again
    expect(routeFadePath('/courses', '/units', 'REPLACE')).toBe('/courses')
    expect(routeFadePath('/units', '/units', 'PUSH')).toBe('/units')
  })

  it('is used once, in the app shell, on <main> with the path: every new page fades in over 0.4 s, the header, footer and ring stay', () => {
    expect(MOTION.page.duration).toBe(0.4)
    expect(appLayoutSrc).toMatch(/<main ref=\{mainRef\} id="main"/)
    expect(appLayoutSrc).toContain('useFadeIn(mainRef, [fadePath])')
    expect(appLayoutSrc).toContain('routeFadePath(fadePath, pathname, navigationType)')
    // nowhere else, so no page fades twice
    expect(callersOf('useFadeIn')).toEqual(['components/layout/AppLayout.tsx'])
  })
})

// ---------------------------------------------------------------------------
// Preloading
// ---------------------------------------------------------------------------

describe('preloadGsap', () => {
  afterEach(() => {
    for (const mod of ['gsap', 'gsap/ScrollTrigger', 'gsap/SplitText']) vi.doUnmock(mod)
    vi.resetModules()
  })

  async function freshLoader() {
    const registerPlugin = vi.fn()
    vi.doMock('gsap', () => ({ gsap: { registerPlugin, registerEase: vi.fn() } }))
    vi.doMock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { config: vi.fn() } }))
    vi.doMock('gsap/SplitText', () => ({ SplitText: {} }))
    vi.resetModules()
    return { registerPlugin, ...(await import('./gsap')) }
  }

  const settle = async () => {
    await vi.dynamicImportSettled()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  it('starts the download at once, not when the browser is next idle', async () => {
    stubDom()
    const { preloadGsap, getGsap, registerPlugin } = await freshLoader()
    preloadGsap()
    await settle()
    expect(getGsap()).not.toBeNull()
    expect(registerPlugin).toHaveBeenCalledTimes(1)
  })

  it('downloads nothing when motion is reduced', async () => {
    stubDom({ osReduce: true })
    const { preloadGsap, getGsap, registerPlugin } = await freshLoader()
    preloadGsap()
    await settle()
    expect(getGsap()).toBeNull()
    expect(registerPlugin).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// Hooks on the server
// ---------------------------------------------------------------------------

describe('hooks render to static markup in node', () => {
  let error: ReturnType<typeof vi.spyOn>
  let warn: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    error = vi.spyOn(console, 'error')
    warn = vi.spyOn(console, 'warn')
  })

  const setup = vi.fn()

  function Everything({ open }: { open: boolean }) {
    const section = useRef<HTMLElement>(null)
    const title = useRef<HTMLHeadingElement>(null)
    const list = useRef<HTMLUListElement>(null)
    const panel = useRef<HTMLDivElement>(null)
    useGsap(section, setup, [])
    useReveal(title, { deps: ['Learn calculus properly'] })
    useReveal(section, { selector: '[data-reveal]' })
    useStaggerIn(list)
    useParallax(section)
    useFadeIn(section)
    useScrollRefresh(section)
    const visible = useExpand(panel, open)
    const scrolled = useScrolledPast(40)
    return createElement(
      'section',
      { ref: section },
      createElement('h1', { ref: title }, 'Learn calculus properly: understand it, then apply it.'),
      createElement('ul', { ref: list }, createElement('li', null, 'Limits'), createElement('li', null, 'Derivatives')),
      createElement('div', { ref: panel, hidden: !visible }, 'Lessons'),
      createElement('p', null, `scrolled ${scrolled}`),
    )
  }

  it('renders the final state, runs no setup and logs nothing', () => {
    for (const open of [false, true]) {
      const html = renderToStaticMarkup(createElement(StrictMode, null, createElement(Everything, { open })))
      expect(html).toContain('<h1>Learn calculus properly: understand it, then apply it.</h1>')
      expect(html).toContain('<li>Limits</li><li>Derivatives</li>')
      expect(html).toContain(open ? '<div>Lessons</div>' : '<div hidden="">Lessons</div>')
      expect(html).toContain('scrolled false')
    }
    expect(setup).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

describe('timings follow docs/REDESIGN.md section 4', () => {
  it('pins the preset values', () => {
    expect(EASE_OUT_POINTS).toEqual([0.19, 1, 0.22, 1])
    expect(EASE_OUT_CSS).toBe('cubic-bezier(0.19, 1, 0.22, 1)')
    expect(MOTION.reveal).toEqual({ duration: 0.9, stagger: 0.08, start: 'top 85%' })
    expect(MOTION.rows).toMatchObject({ y: 24, stagger: 0.06 })
    expect(MOTION.expand).toMatchObject({ duration: 0.5, ease: 'power3.out', stagger: 0.05 })
    expect(MOTION.nav.duration).toBe(0.3)
    expect(MOTION.page.duration).toBe(0.4)
  })
})

describe('cubicBezier', () => {
  it('matches the browser curves', () => {
    const linear = cubicBezier(0, 0, 1, 1)
    for (const p of [0.1, 0.33, 0.5, 0.9]) expect(linear(p)).toBeCloseTo(p, 6)
    expect(cubicBezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 4) // CSS "ease"
    expect(cubicBezier(0.42, 0, 0.58, 1)(0.5)).toBeCloseTo(0.5, 6) // CSS "ease-in-out"
  })

  it('makes the house ease fast out and settled by the end, without overshoot', () => {
    const ease = cubicBezier(...EASE_OUT_POINTS)
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    expect(ease(0.25)).toBeGreaterThan(0.8)
    let last = 0
    for (let i = 1; i <= 100; i++) {
      const v = ease(i / 100)
      expect(v).toBeGreaterThanOrEqual(last)
      expect(v).toBeLessThanOrEqual(1)
      last = v
    }
  })
})

describe('parallax helpers', () => {
  it('reads data-speed, treating missing, 1 and nonsense as no parallax', () => {
    for (const v of [null, undefined, '', '  ', '1', '1.0', 'fast']) expect(parseSpeed(v)).toBeNull()
    expect(parseSpeed('0.8')).toBe(0.8)
    expect(parseSpeed(' 1.2 ')).toBe(1.2)
  })

  it('keeps speeds within 0.5 to 1.5', () => {
    expect(parseSpeed('0.1')).toBe(0.5)
    expect(parseSpeed('3')).toBe(1.5)
    expect(parseSpeed('-2')).toBe(0.5)
  })

  it('centres the drift on the layout position', () => {
    const [lagFrom, lagTo] = parallaxRange(0.8, 1000) // lags: starts above, ends below
    expect(lagFrom).toBeCloseTo(-100, 9)
    expect(lagTo).toBeCloseTo(100, 9)
    const [aheadFrom, aheadTo] = parallaxRange(1.2, 1000) // runs ahead
    expect(aheadFrom).toBeCloseTo(100, 9)
    expect(aheadTo).toBeCloseTo(-100, 9)
  })
})

describe('triggerUnreachable', () => {
  it('flags entrances the page can never scroll to', () => {
    expect(triggerUnreachable(500, 1000)).toBe(false)
    expect(triggerUnreachable(-50, 0)).toBe(false) // already in view on a short page: fires at load
    expect(triggerUnreachable(0, 0)).toBe(true) // exactly at the line on a page that can't scroll
    expect(triggerUnreachable(999.5, 1000)).toBe(true)
    expect(triggerUnreachable(1200, 1000)).toBe(true)
  })
})

describe('watchLayout (useScrollRefresh)', () => {
  it('reports the mount, fonts, media loads and height changes, and stops on cleanup', () => {
    // The font set: its loadingdone event, never its ready promise. Once ready has resolved, reading it
    // makes the browser lay the whole page out on the spot, and useScrollRefresh's effect can run inside
    // React's commit: opening a lesson from another page laid the lesson out in React's task.
    const fontListeners = new Map<string, () => void>()
    let readyReads = 0
    const fonts = {
      get ready() {
        readyReads++
        return Promise.resolve()
      },
      addEventListener: (type: string, fn: () => void) => fontListeners.set(type, fn),
      removeEventListener: (type: string, fn: () => void) => {
        if (fontListeners.get(type) === fn) fontListeners.delete(type)
      },
    }
    vi.stubGlobal('document', { readyState: 'complete', fonts })
    vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
    let resize: ((entries: { contentRect: { height: number } }[]) => void) | null = null
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: typeof resize) {
          resize = cb
        }
        observe() {}
        disconnect = disconnect
      },
    )
    const listeners = new Map<string, () => void>()
    const target = {
      addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
    } as unknown as Element
    const onChange = vi.fn()

    const stop = watchLayout(target, onChange)
    expect(onChange).toHaveBeenCalledTimes(1) // mounted
    expect(readyReads).toBe(0)
    fontListeners.get('loadingdone')!() // the text fonts finished loading
    expect(onChange).toHaveBeenCalledTimes(2)
    listeners.get('load')?.() // an image inside loaded
    expect(onChange).toHaveBeenCalledTimes(3)
    resize!([{ contentRect: { height: 900 } }])
    resize!([{ contentRect: { height: 900 } }]) // same height (width-only change): ignored
    resize!([{ contentRect: { height: 1400 } }])
    expect(onChange).toHaveBeenCalledTimes(5)
    fontListeners.get('loadingdone')!() // a later batch (the maths fonts the notes asked for)
    expect(onChange).toHaveBeenCalledTimes(6)

    stop()
    expect(disconnect).toHaveBeenCalled()
    expect(listeners.has('load')).toBe(false)
    expect(fontListeners.has('loadingdone')).toBe(false)
    resize!([{ contentRect: { height: 2000 } }])
    expect(onChange).toHaveBeenCalledTimes(6)
    expect(readyReads).toBe(0)
  })

  it('still reports the mount where the font set has no events, or there is none', () => {
    vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
    vi.stubGlobal('ResizeObserver', undefined)
    const target = { addEventListener() {}, removeEventListener() {} } as unknown as Element
    for (const fonts of [{ status: 'loaded' }, undefined]) {
      vi.stubGlobal('document', { readyState: 'complete', fonts })
      const onChange = vi.fn()
      const stop = watchLayout(target, onChange)
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(stop).not.toThrow()
    }
  })
})

describe('debounce', () => {
  it('runs once after the last call, and not at all when cancelled', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const call = debounce(fn, 100)
    call()
    vi.advanceTimersByTime(60)
    call()
    call()
    vi.advanceTimersByTime(99)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fn).toHaveBeenCalledTimes(1)
    call()
    call.cancel()
    vi.advanceTimersByTime(500)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

// ---------------------------------------------------------------------------
// Bundle rule
// ---------------------------------------------------------------------------

const sources = import.meta.glob<string>(['./*.ts', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true })

describe('gsap stays out of the entry chunk', () => {
  it('is only imported dynamically or as types', () => {
    expect(Object.keys(sources).length).toBeGreaterThanOrEqual(6)
    // a static import or re-export of any gsap module (an inline `{ type X }` still counts: it keeps
    // the import as a side effect under verbatimModuleSyntax)
    const staticGsap = /^\s*(?:import|export)\s+(?!type\b)[^;'"]*?\bfrom\s+['"]gsap(?:\/[^'"]*)?['"]|^\s*import\s+['"]gsap/m
    for (const [file, src] of Object.entries(sources)) expect(src, file).not.toMatch(staticGsap)
    const loader = sources['./gsap.ts']
    for (const mod of ['gsap', 'gsap/ScrollTrigger', 'gsap/SplitText']) expect(loader).toContain(`import('${mod}')`)
  })
})
