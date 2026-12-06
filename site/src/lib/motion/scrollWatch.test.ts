/**
 * Refreshes wait for the page's scroll to end, and a page scroll that has to land somewhere checks that
 * it did (scroll.ts). The bug these pin: on a phone, a "Watch this part" jump from the notes smoothly
 * scrolls up to the video; part way the Up next bar unpins, the page gets 74 px shorter, and 120 ms later
 * ScrollTrigger.refresh() scrolled the window to 0 and back with instant scrollTo calls, which cancels
 * the smooth scroll where it stands: the video ended with its top under the header (simulations, Dec 5).
 * Driven with fake timers and a stand-in for the window's scroll events (no DOM in these tests).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { REFRESH_WAIT_MS, SCROLL_IDLE_MS, SCROLL_STUCK_MS, createScrollWatch, guardedScroll, type ScrollEvents } from './scroll'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.doUnmock('./gsap')
  vi.resetModules()
})

/** A stand-in for the window: listeners by event type, and a way to fire them. */
function fakeWindow() {
  const listeners = new Map<string, Set<() => void>>()
  const target: ScrollEvents & { fire(type: string): void; count(type: string): number } = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(fn)
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn)
    },
    fire(type) {
      for (const fn of [...(listeners.get(type) ?? [])]) fn()
    },
    count: (type) => listeners.get(type)?.size ?? 0,
  }
  return target
}

/** A smooth scroll: a scroll event every frame (16 ms) for `ms`. */
function smoothScroll(target: { fire(type: string): void }, ms: number, onFrame?: (t: number) => void) {
  for (let t = 0; t < ms; t += 16) {
    target.fire('scroll')
    onFrame?.(t)
    vi.advanceTimersByTime(16)
  }
}

describe('createScrollWatch: no refresh in the middle of a scroll', () => {
  it('a refresh asked for during a smooth scroll waits for scrollend, then runs once', () => {
    vi.useFakeTimers()
    const win = fakeWindow()
    const refresh = vi.fn()
    const watch = createScrollWatch(win, { refresh, scrollEnd: true })
    // the jump: 1.5 s of smooth scroll; 1 s in, the Up next bar unpins and the page's height changes
    smoothScroll(win, 1500, (t) => {
      if (t === 1008) watch.requestRefresh()
    })
    expect(watch.scrolling()).toBe(true)
    expect(refresh).not.toHaveBeenCalled() // before: it ran 120 ms after the request, and cut the scroll short
    win.fire('scrollend')
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(watch.scrolling()).toBe(false)
    vi.advanceTimersByTime(5000)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('with nothing scrolling, requests collapse into one refresh, REFRESH_WAIT_MS after the last', () => {
    vi.useFakeTimers()
    const refresh = vi.fn()
    const watch = createScrollWatch(fakeWindow(), { refresh, scrollEnd: true })
    watch.requestRefresh()
    vi.advanceTimersByTime(60)
    watch.requestRefresh()
    watch.requestRefresh()
    vi.advanceTimersByTime(REFRESH_WAIT_MS - 1)
    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('the batch closes with the scroll: a request made just before it ends runs as it ends, once', () => {
    vi.useFakeTimers()
    const win = fakeWindow()
    const refresh = vi.fn()
    const watch = createScrollWatch(win, { refresh, scrollEnd: true })
    win.fire('scroll')
    watch.requestRefresh()
    vi.advanceTimersByTime(30)
    win.fire('scrollend')
    expect(refresh).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(REFRESH_WAIT_MS * 2)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('without scrollend (older Safari), a scroll has ended once no scroll event came for SCROLL_IDLE_MS', () => {
    vi.useFakeTimers()
    const win = fakeWindow()
    const refresh = vi.fn()
    const watch = createScrollWatch(win, { refresh, scrollEnd: false })
    expect(win.count('scrollend')).toBe(0)
    smoothScroll(win, 800, (t) => {
      if (t === 304) watch.requestRefresh()
    })
    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(SCROLL_IDLE_MS - 20)
    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(20)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('begin() holds refreshes before the scroll’s first event; a scroll that never moves lets go after SCROLL_STUCK_MS', () => {
    vi.useFakeTimers()
    const win = fakeWindow()
    const refresh = vi.fn()
    const watch = createScrollWatch(win, { refresh, scrollEnd: true })
    watch.requestRefresh()
    watch.begin() // a smooth scroll asked for: its first scroll event is frames away
    vi.advanceTimersByTime(REFRESH_WAIT_MS)
    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(SCROLL_STUCK_MS - REFRESH_WAIT_MS)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(watch.scrolling()).toBe(false)
  })

  it('runs what waits for the scroll after the held refresh, and keeps the rest waiting when one starts another scroll', () => {
    vi.useFakeTimers()
    const win = fakeWindow()
    const order: string[] = []
    const watch = createScrollWatch(win, { refresh: () => order.push('refresh'), scrollEnd: true })
    win.fire('scroll')
    watch.afterScroll(() => {
      order.push('first')
      watch.begin() // starts a scroll of its own
    })
    watch.afterScroll(() => order.push('second'))
    const dropped = watch.afterScroll(() => order.push('dropped'))
    dropped()
    watch.requestRefresh()
    vi.advanceTimersByTime(REFRESH_WAIT_MS)
    win.fire('scrollend')
    expect(order).toEqual(['refresh', 'first'])
    win.fire('scroll')
    win.fire('scrollend')
    expect(order).toEqual(['refresh', 'first', 'second'])
    // not scrolling: at once
    watch.afterScroll(() => order.push('now'))
    expect(order.at(-1)).toBe('now')
  })

  it('stops listening when disposed', () => {
    const win = fakeWindow()
    const watch = createScrollWatch(win, { refresh: () => {}, scrollEnd: true })
    expect(win.count('scroll')).toBe(1)
    watch.dispose()
    expect(win.count('scroll')).toBe(0)
    expect(win.count('scrollend')).toBe(0)
  })
})

describe('refreshScroll (the window’s watch)', () => {
  it('never calls ScrollTrigger.refresh() while the window scrolls', async () => {
    vi.useFakeTimers()
    const win = Object.assign(fakeWindow(), { onscrollend: null })
    vi.stubGlobal('window', win)
    const refresh = vi.fn()
    vi.doMock('./gsap', () => ({ getGsap: () => ({ ScrollTrigger: { refresh } }) }))
    vi.resetModules()
    const { refreshScroll } = await import('./scroll')
    refreshScroll() // the page mounted: nothing scrolls, so it runs after the short wait
    vi.advanceTimersByTime(REFRESH_WAIT_MS)
    expect(refresh).toHaveBeenCalledTimes(1)
    smoothScroll(win, 1200, (t) => {
      if (t === 400) refreshScroll() // the body got shorter mid-jump
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    win.fire('scrollend')
    expect(refresh).toHaveBeenCalledTimes(2)
  })
})

describe('guardedScroll: a jump that comes up short is redone', () => {
  function setup({ placedAfter = Infinity } = {}) {
    vi.useFakeTimers()
    const win = fakeWindow()
    const refresh = vi.fn()
    const watch = createScrollWatch(win, { refresh, scrollEnd: true })
    const attempts: number[] = []
    const scroll = vi.fn((attempt: number) => attempts.push(attempt))
    // in place once this many scrolls have been started
    const placed = vi.fn(() => attempts.length >= placedAfter)
    return { win, watch, refresh, attempts, scroll, placed }
  }

  it('starts the scroll at once and checks once it has ended: a scroll that landed stops there', () => {
    const { win, watch, attempts, scroll, placed } = setup({ placedAfter: 1 })
    guardedScroll(scroll, placed, { watch, input: win })
    expect(attempts).toEqual([0])
    expect(placed).not.toHaveBeenCalled() // not before the scroll has run
    smoothScroll(win, 600)
    win.fire('scrollend')
    expect(placed).toHaveBeenCalledTimes(1)
    expect(attempts).toEqual([0])
    expect(win.count('touchstart')).toBe(0) // done: no listener left behind
  })

  it('redoes a scroll cut short, at most `tries` times', () => {
    const { win, watch, attempts, scroll, placed } = setup({ placedAfter: Infinity })
    guardedScroll(scroll, placed, { watch, input: win, tries: 2 })
    for (let i = 0; i < 4; i++) {
      smoothScroll(win, 200)
      win.fire('scrollend')
    }
    expect(attempts).toEqual([0, 1, 2])
  })

  it('checks after the refresh the scroll held back, so the refresh’s scrollTo cannot cut the correction short', () => {
    const { win, watch, refresh, scroll } = setup()
    const order: string[] = []
    refresh.mockImplementation(() => order.push('refresh'))
    const placed = () => {
      order.push('check')
      return true
    }
    guardedScroll(scroll, placed, { watch, input: win })
    smoothScroll(win, 400, (t) => {
      if (t === 160) watch.requestRefresh()
    })
    win.fire('scrollend')
    expect(order).toEqual(['refresh', 'check'])
  })

  it('stops correcting once the learner scrolls, touches, clicks or presses a key', () => {
    for (const input of ['wheel', 'touchstart', 'mousedown', 'keydown']) {
      const { win, watch, attempts, scroll, placed } = setup({ placedAfter: Infinity })
      guardedScroll(scroll, placed, { watch, input: win })
      smoothScroll(win, 200)
      win.fire(input)
      win.fire('scrollend')
      expect(attempts, input).toEqual([0])
      expect(win.count(input), input).toBe(0)
    }
  })

  it('stops when told to (the player goes, or a new jump starts)', () => {
    const { win, watch, attempts, scroll, placed } = setup({ placedAfter: Infinity })
    const stop = guardedScroll(scroll, placed, { watch, input: win })
    stop()
    win.fire('scrollend')
    expect(attempts).toEqual([0])
    expect(placed).not.toHaveBeenCalled()
  })

  it('a jump with nothing to scroll (motion reduced, already there) still ends: the check runs once the wait runs out', () => {
    const { win, watch, attempts, scroll, placed } = setup({ placedAfter: 1 })
    guardedScroll(scroll, placed, { watch, input: win })
    vi.advanceTimersByTime(SCROLL_STUCK_MS)
    expect(placed).toHaveBeenCalledTimes(1)
    expect(attempts).toEqual([0])
  })

  it('without a DOM it only scrolls', () => {
    const scroll = vi.fn()
    const placed = vi.fn()
    guardedScroll(scroll, placed)()
    expect(scroll).toHaveBeenCalledWith(0)
    expect(placed).not.toHaveBeenCalled()
  })
})

describe('useScrolledPast’s store reads the scroll offset without forcing a layout', () => {
  it('reads window.scrollY once, then only on a frame after a scroll event', async () => {
    const win = fakeWindow()
    let y = 0
    let reads = 0
    Object.defineProperty(win, 'scrollY', {
      get: () => {
        reads++
        return y
      },
    })
    vi.stubGlobal('window', win)
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const runFrames = () => {
      for (const fn of frames.splice(0)) fn(0)
    }
    vi.resetModules()
    const { scrollOffsetStore } = await import('./scroll')

    expect(scrollOffsetStore.snapshot()).toBe(0)
    expect(reads).toBe(1)
    const onChange = vi.fn()
    const unsubscribe = scrollOffsetStore.subscribe(onChange)
    runFrames() // the check for a scroll before anyone listened
    // React reads the store again after every commit that re-renders the header (each route change):
    // before, each of those read window.scrollY and laid the new page out in the middle of the commit
    for (let i = 0; i < 5; i++) scrollOffsetStore.snapshot()
    expect(reads).toBe(2)

    y = 300
    win.fire('scroll')
    win.fire('scroll')
    expect(onChange).not.toHaveBeenCalled() // at most once a frame
    runFrames()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(scrollOffsetStore.snapshot()).toBe(300)
    expect(reads).toBe(3)

    unsubscribe()
    expect(win.count('scroll')).toBe(0)
    y = 0
    expect(scrollOffsetStore.snapshot()).toBe(0) // nobody kept it current: read again
  })
})
