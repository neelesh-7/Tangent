/**
 * Hover intent (hoverIntent.ts): the mouse's motion over a short window, whether it heads for the
 * open card, and stepHover keeping the open card while the mouse travels and opening another only
 * after it has rested there. The whole way from a lesson row to its card's play button, rows and
 * cards together, is in home/activeLesson.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { clearPointerTrail, courseFor, headsFor, HOVER_INTENT, movesAlongList, newPointerTrail, pointerMotion, pushPointer, travels } from './hoverIntent'
import { HOVER, newHoverState, stepHover, type HoverInput } from './stageMath'

/** The open card in the units array at 1440x900 (measured in the browser, Nov 28: Lesson 1.4's, open beside the list). */
const CARD = { left: 846, top: 313, width: 502, height: 286 }

describe('the mouse’s motion', () => {
  it('is the way it went over the last window, and none once it has rested that long', () => {
    const trail = newPointerTrail()
    expect(pointerMotion(trail, 0).length).toBe(0)
    pushPointer(trail, 100, 100, 0)
    expect(pointerMotion(trail, 0).length).toBe(0)
    for (let k = 1; k <= 5; k++) pushPointer(trail, 100 + 10 * k, 100 + 5 * k, 16 * k)
    const m = pointerMotion(trail, 80)
    // the moves within the window (t > 0) and the one that led into it: all five
    expect(m.x).toBe(150)
    expect(m.y).toBe(125)
    expect(m.dx).toBe(50)
    expect(m.dy).toBe(25)
    expect(m.length).toBeCloseTo(5 * Math.hypot(10, 5), 6)
    // later, only the moves still within the window: the window began at 60 ms, a quarter of the
    // way through the move from 48 to 64 ms, so from there
    const later = pointerMotion(trail, 140)
    expect(later.dx).toBeCloseTo(12.5, 9)
    expect(later.dy).toBeCloseTo(6.25, 9)
    expect(later.length).toBeCloseTo(1.25 * Math.hypot(10, 5), 9)
    // rested for the window: no motion
    expect(pointerMotion(trail, 80 + HOVER_INTENT.windowMs + 1).length).toBe(0)
    clearPointerTrail(trail)
    expect(pointerMotion(trail, 200).length).toBe(0)
  })

  it('counts a jump after a long rest as the move it is', () => {
    const trail = newPointerTrail()
    pushPointer(trail, 300, 300, 0)
    pushPointer(trail, 330, 300, 2000)
    const m = pointerMotion(trail, 2000)
    expect(m.dx).toBe(30)
    expect(m.length).toBe(30)
  })

  // the browser reports a move a frame: 60 Hz to 360 Hz screens
  const RATES = [60, 144, 240, 360]
  /** The mouse moving right at `speed` px/ms for `ms`, a move every frame at `hz`, after resting; `look` is called after each move with the trail and the time. */
  function sweep(hz: number, speed: number, ms: number, look: (trail: ReturnType<typeof newPointerTrail>, t: number) => void, trail = newPointerTrail(), t0 = 0) {
    pushPointer(trail, 900, 450, t0 - 1000)
    const frame = 1000 / hz
    for (let k = 1; k * frame <= ms; k++) {
      const t = t0 + k * frame
      pushPointer(trail, 900 + speed * k * frame, 450, t)
      look(trail, t)
    }
    return trail
  }

  it('reads the same motion over the same window at any refresh rate', () => {
    for (const hz of RATES) {
      const frame = 1000 / hz
      for (const speed of [0.05, 0.2, 0.3, 0.6, 1.5]) {
        sweep(hz, speed, 400, (trail, t) => {
          // once the first move (after the rest) has left the window, also looked at 3 ms early
          if (t < HOVER_INTENT.windowMs + 3 + frame) return
          // at the move, half a frame after it (the next not yet come) and 3 ms before it (a frame's time is when it began)
          for (const dt of [-3, 0, frame / 2]) {
            const m = pointerMotion(trail, t + dt)
            // from where the mouse was when the window began to its newest move
            const within = HOVER_INTENT.windowMs - dt
            expect(m.length, `${hz} Hz, ${speed} px/ms, at ${dt} ms`).toBeCloseTo(speed * within, 6)
            expect(m.dx, `${hz} Hz, ${speed} px/ms, at ${dt} ms`).toBeCloseTo(speed * within, 6)
            expect(m.dy).toBe(0)
          }
        })
      }
    }
  })

  it('makes the same "fast" call for the same speed at 60, 144, 240 and 360 Hz (a sweep across the array)', () => {
    for (const speed of [0.1, 0.2, 0.26, 0.28, 0.32, 0.34, 0.4, 0.6, 1, 2]) {
      const calls = new Set<string>()
      for (const hz of RATES) {
        const steady: boolean[] = []
        sweep(hz, speed, 600, (trail, t) => {
          const fast = travels(trail, t, null, true)
          // slower than HOVER_INTENT.fast: never, from the first move on
          if (speed < HOVER_INTENT.fast) expect(fast, `${hz} Hz, ${speed} px/ms at ${t.toFixed(1)} ms`).toBe(false)
          // once the mouse has moved for the whole window, one call all the way
          if (t >= HOVER_INTENT.windowMs + 1000 / hz) steady.push(fast)
        })
        expect(new Set(steady).size, `${hz} Hz, ${speed} px/ms: one call all the way`).toBe(1)
        calls.add(String(steady[0]))
      }
      expect([...calls], `${speed} px/ms`).toEqual([String(speed >= HOVER_INTENT.fast)])
    }
  })

  it('keeps the whole window on a fast screen, in a trail that stops growing (no new arrays move after move)', () => {
    const lengths = new Map<number, number>()
    for (const hz of [...RATES, 1000]) {
      const trail = sweep(hz, 0.5, 2000, (tr, t) => {
        // the oldest position kept is from before the window began
        const oldest = tr.t[(tr.head - tr.n + 1 + tr.x.length) % tr.x.length]
        expect(oldest, `${hz} Hz at ${t.toFixed(1)} ms`).toBeLessThanOrEqual(t - HOVER_INTENT.windowMs)
      })
      lengths.set(hz, trail.x.length)
      // then on for another ten seconds at the same rate: the same arrays
      const x = trail.x
      sweep(hz, 0.5, 10000, () => {}, trail, 3000)
      expect(trail.x, `${hz} Hz`).toBe(x)
    }
    // 60 and 144 Hz need no more than it starts with; a 1000 Hz mouse about 130 positions
    expect(lengths.get(60)).toBe(lengths.get(144))
    expect(lengths.get(1000)).toBeLessThanOrEqual(256)
    // never more than a bounded trail, however fast the moves come
    const flood = newPointerTrail()
    for (let k = 0; k < 20000; k++) pushPointer(flood, k % 7, 0, k * 0.01)
    expect(flood.x.length).toBeLessThanOrEqual(1024)
    expect(pointerMotion(flood, 200).length).toBeGreaterThan(0)
  })
})

describe('heading for the open card', () => {
  it('within the cone from the pointer to the card, a little wider: from the rows beside it, straight, bowed or level', () => {
    // from Lesson 1.2's row to the card's play button (about 892, 531), straight
    expect(headsFor(467, 321, 892 - 467, 531 - 321, CARD)).toBe(true)
    // a hand's bowed path sets off up to 25 degrees off the straight line
    const a = Math.atan2(531 - 321, 892 - 467) - (25 * Math.PI) / 180
    expect(headsFor(467, 321, Math.cos(a), Math.sin(a), CARD)).toBe(true)
    // level, to the right, from a row beside the card
    expect(headsFor(467, 409, 1, 0, CARD)).toBe(true)
  })

  it('not along the list, up or down, nor away from the card', () => {
    for (const [x, y] of [
      [467, 321],
      [467, 409],
      [467, 453],
      [300, 700],
    ]) {
      expect(headsFor(x, y, 0, 1, CARD), `down from ${x}, ${y}`).toBe(false)
      expect(headsFor(x, y, 0, -1, CARD), `up from ${x}, ${y}`).toBe(false)
      expect(headsFor(x, y, -1, 0.3, CARD), `left from ${x}, ${y}`).toBe(false)
    }
    // up and to the right, towards the header, or down and to the left
    expect(headsFor(467, 321, 1, -1, CARD)).toBe(false)
    expect(headsFor(467, 409, -1, 1, CARD)).toBe(false)
  })

  it('only where its way reaches the card: not down the list from the right end of the rows, passing far below the card', () => {
    // 1.1's row at 96% (x 709 of 142 to 733): straight down, or drifting 30 or 40 px right over the 176 px to 1.5
    for (const [dx, dy] of [
      [0, 1],
      [30, 176],
      [40, 176],
    ]) {
      expect(headsFor(709, 277, dx, dy, CARD), `${dx}, ${dy}`).toBe(false)
      expect(headsFor(686, 277, dx, dy, CARD), `${dx}, ${dy} from 92%`).toBe(false)
    }
    // the cone widened by 0.35 radians took those for heading to the card (it reached 88 degrees below level)
    expect(headsFor(709, 277, 0, 1, CARD, HOVER_INTENT.slack, 0.35)).toBe(true)
    expect(headsFor(686, 277, 30, 176, CARD, HOVER_INTENT.slack, 0.35)).toBe(true)
    // the way from there to the card's play button, steep as it is, reaches it
    expect(headsFor(709, 277, 892 - 709, 531 - 277, CARD)).toBe(true)
  })

  it('in the card’s box, towards its middle and not out of it', () => {
    expect(headsFor(840, 600, 1, -0.2, CARD)).toBe(true)
    expect(headsFor(840, 600, -1, 0.2, CARD)).toBe(false)
  })

  it('travelling: heading for the card at any speed, fast over the array, never a tremor', () => {
    const slow = newPointerTrail()
    // 0.1 px a ms towards the card
    for (let k = 0; k <= 6; k++) pushPointer(slow, 600 + 1.6 * k, 450, 16 * k)
    expect(travels(slow, 96, CARD, false)).toBe(true)
    expect(travels(slow, 96, null, true)).toBe(false)
    // fast, but along the list: not towards the card; over the array it counts
    const fast = newPointerTrail()
    for (let k = 0; k <= 6; k++) pushPointer(fast, 467, 300 + 8 * k, 16 * k)
    expect(travels(fast, 96, CARD, false)).toBe(false)
    expect(travels(fast, 96, CARD, true)).toBe(true)
    // a tremor of a pixel or two towards the card
    const still = newPointerTrail()
    for (let k = 0; k <= 6; k++) pushPointer(still, 600 + (k % 2), 450, 16 * k)
    expect(travels(still, 96, CARD, true)).toBe(false)
    // and resting after a move: no longer travelling once the window has passed
    expect(travels(slow, 96 + HOVER_INTENT.windowMs + 1, CARD, true)).toBe(false)
  })
})

describe('the mouse’s course as against the open card', () => {
  const moving = (x: number, y: number, dx: number, dy: number) => {
    const trail = newPointerTrail()
    for (let k = 0; k <= 4; k++) pushPointer(trail, x + dx * k, y + dy * k, 20 * k)
    return trail
  }
  it('towards it from the rows, away along the list, up, down or back, unsure when resting or a little off', () => {
    expect(courseFor(moving(467, 409, 14, 4), 80, CARD)).toBe('towards')
    expect(courseFor(moving(467, 321, 14, 7), 80, CARD)).toBe('towards')
    expect(courseFor(moving(467, 277, 0, 10), 80, CARD)).toBe('away')
    expect(courseFor(moving(467, 453, 0, -10), 80, CARD)).toBe('away')
    expect(courseFor(moving(467, 409, -10, 2), 80, CARD)).toBe('away')
    // up and to the right at about 27 degrees from 1.2's row: a little off the cone, not clearly away
    expect(courseFor(moving(467, 321, 10, -5), 80, CARD)).toBe('unsure')
    // at 45 degrees: away (towards the header)
    expect(courseFor(moving(467, 321, 10, -10), 80, CARD)).toBe('away')
    // resting, or a tremor
    expect(courseFor(moving(467, 409, 0, 0), 80, CARD)).toBe('unsure')
    expect(courseFor(moving(467, 409, 0.5, 0), 80, CARD)).toBe('unsure')
    // no open card: nothing to keep
    expect(courseFor(moving(467, 409, 14, 4), 80, null)).toBe('away')
  })

  it('away along the list over its rows, anywhere along them, up or down and drifting a little, unless its way reaches the card', () => {
    const rows = { left: 142, right: 733 }
    // 11.7 px down (or up) a move of 20 ms, drifting up to 40 px over the 176 px from 1.1 to 1.5
    for (const x of [319, 467, 600, 644, 686, 690, 709]) {
      for (const drift of [-40, -20, 0, 20, 30, 40]) {
        const dx = drift / 15
        const right = Math.max(0, 4 * dx)
        const x0 = Math.min(x, rows.right - 2 - right)
        expect(courseFor(moving(x0, 277, dx, 176 / 15), 80, CARD, rows), `down from ${x0}, drifting ${drift}`).toBe('away')
        expect(courseFor(moving(x0, 365, dx, 176 / 15), 80, CARD, rows), `down from 1.3 at ${x0}, drifting ${drift}`).toBe('away')
        expect(courseFor(moving(x0, 453, dx, -176 / 15), 80, CARD, rows), `up from ${x0}, drifting ${drift}`).toBe('away')
      }
    }
    // without the rows (as the engine asks, over the array) the way to the card is widened as before:
    // the same move down from the right end of the rows heads for it
    expect(courseFor(moving(700, 277, 2, 176 / 15), 80, CARD)).toBe('towards')
    // over the rows, steep but its way reaching the card (at its lower left): towards it
    expect(courseFor(moving(700, 277, 6, 12.5), 80, CARD, rows)).toBe('towards')
    // and to the play button from the right end of 1.1's row
    expect(courseFor(moving(690, 277, (892 - 690) / 25, (531 - 277) / 25), 80, CARD, rows)).toBe('towards')
    // right of the rows (on the way to the card), straight down is not along the list: towards the card, within the widened way
    expect(courseFor(moving(780, 280, 0, 10), 80, CARD, rows)).toBe('towards')
  })

  it('towards it when a little off the way to its play button, as a hand’s path that sags or bows sets off, from anywhere on the rows not moving along them', () => {
    const rows = { left: 142, right: 733 }
    // from 30% and 55% along the rows of 1.2, 1.4 and 1.5 to the play button (about 892, 531): a
    // path sagging 8% or 10% of its length below the straight line sets off 14 or 17 degrees below
    // it, one bowing 12% above it 21 degrees above it
    for (const x of [319, 467]) {
      for (const y of [321, 409, 453]) {
        for (const [off, label] of [
          [Math.atan(Math.PI * 0.08), 'sagging 8%'],
          [Math.atan(Math.PI * 0.1), 'sagging 10%'],
          [-Math.atan(Math.PI * 0.12), 'bowing 12%'],
        ] as const) {
          const a = Math.atan2(531 - y, 892 - x) + off
          const trail = moving(x, y, 10 * Math.cos(a), 10 * Math.sin(a))
          expect(courseFor(trail, 80, CARD, rows), `from ${x}, ${y}, ${label}`).toBe('towards')
        }
      }
    }
    // setting off from 30% along 1.2's row sagging 10%: its ray misses the card's box, the widened way reaches it
    const a = Math.atan2(531 - 321, 892 - 319) + Math.atan(Math.PI * 0.1)
    expect(headsFor(319, 321, Math.cos(a), Math.sin(a), CARD)).toBe(false)
    expect(headsFor(319, 321, Math.cos(a), Math.sin(a), CARD, HOVER_INTENT.slack, HOVER_INTENT.tolerance)).toBe(true)
  })

  it('never towards it while the mouse walks the list, even where its way along the list crosses the card’s box', () => {
    const rows = { left: 142, right: 733 }
    // up from 1.3 near the right end of the rows, drifting right, as the array slides 1.2's card into
    // place above and to the right (its box as drawn and growing to, measured in the browser at
    // 1280x800 while 1.2 had just taken over: 705, 85, 394, 242; rows 123 to 650)
    const sliding = { left: 705, top: 85, width: 394, height: 242 }
    const rows1280 = { left: 123, right: 650 }
    const up = moving(632, 340, 3, -11.7)
    expect(movesAlongList(up, 80, rows1280)).toBe(true)
    expect(courseFor(up, 80, sliding, rows1280)).toBe('towards')
    expect(courseFor(up, 80, sliding, rows1280, true)).toBe('away')
    // a steep move whose way reaches the card at its lower left: towards it unless walking
    expect(courseFor(moving(700, 277, 6, 12.5), 80, CARD, rows, true)).toBe('away')
    // what goes along the list: over the rows, within HOVER_INTENT.along of straight up or down, moving
    expect(movesAlongList(moving(467, 277, 0, 10), 80, rows)).toBe(true)
    expect(movesAlongList(moving(467, 277, 10 * Math.tan(HOVER_INTENT.along - 0.02), 10), 80, rows)).toBe(true)
    expect(movesAlongList(moving(467, 277, 10 * Math.tan(HOVER_INTENT.along + 0.02), 10), 80, rows)).toBe(false)
    expect(movesAlongList(moving(780, 280, 0, 10), 80, rows)).toBe(false)
    expect(movesAlongList(moving(467, 277, 0, 0.5), 80, rows)).toBe(false)
    expect(movesAlongList(moving(467, 277, 0, 10), 80, null)).toBe(false)
  })
})

describe('stepHover with hover intent (the units array)', () => {
  const input = (now: number, under: number, travelling: boolean): HoverInput => ({
    now,
    active: true,
    inside: true,
    intent: true,
    x: 0,
    y: 0,
    under,
    overOpen: false,
    holding: false,
    canOpen: () => true,
    travelling,
    dwellMs: HOVER_INTENT.switchMs,
  })

  it('opens no card the mouse travels across, however long it takes, and keeps the open one', () => {
    const s = newHoverState()
    s.open = 3
    for (let t = 0; t <= 2000; t += 16) {
      stepHover(s, input(t, t < 1000 ? 5 : 6, true))
      expect(s.open).toBe(3)
    }
  })

  it('opens another card once the mouse has rested on it (or moved slowly within it) for HOVER_INTENT.switchMs', () => {
    const s = newHoverState()
    s.open = 3
    let t = 0
    for (; t <= 400; t += 16) stepHover(s, input(t, 5, true))
    const stopped = t
    for (; s.open === 3 && t < 2000; t += 16) stepHover(s, input(t, 5, false))
    expect(s.open).toBe(5)
    expect(t - stopped).toBeGreaterThanOrEqual(HOVER_INTENT.switchMs)
    expect(t - stopped).toBeLessThanOrEqual(HOVER_INTENT.switchMs + 32)
    expect(HOVER_INTENT.switchMs).toBeGreaterThanOrEqual(150)
    expect(HOVER_INTENT.switchMs).toBeLessThanOrEqual(250)
  })

  it('leaves the browse section’s hover as it was: a 90 ms dwell, nothing travelling', () => {
    const s = newHoverState()
    const browse = (now: number): HoverInput => ({ ...input(now, 4, false), travelling: undefined, dwellMs: undefined })
    let t = 0
    for (; s.open < 0 && t < 1000; t += 10) stepHover(s, browse(t))
    expect(s.open).toBe(4)
    expect(t - 10).toBeGreaterThanOrEqual(HOVER.dwellMs)
    expect(t - 10).toBeLessThan(HOVER.dwellMs + 20)
  })
})
