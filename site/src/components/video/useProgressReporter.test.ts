import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorage } from '../../lib/progress/testStorage'

type Store = typeof import('../../lib/progress/store')
type Reporter = typeof import('./useProgressReporter')
interface Report {
  positionSec: number
  durationSec: number
  playedDeltaSec: number
}
/** [position, time played] of each report, the position to a thousandth (the fake clock steps add up in floating point) */
const stretches = (reports: readonly Report[]) => reports.map((r) => [+r.positionSec.toFixed(3), r.playedDeltaSec])

let doc: EventTarget & { visibilityState: string; playbackRate: number }
let win: EventTarget

/**
 * A <video> as Chrome drives it (measured on the lesson player, Nov 30): 'timeupdate' every 250 ms
 * while playing; a seek sets `currentTime` at once and fires 'seeking' ('waiting' too while
 * playing), then 'timeupdate', 'seeked' and, while playing, 'canplay' and 'playing'; a pause fires
 * 'timeupdate' and 'pause'; the end 'timeupdate', 'pause' and 'ended'. 'playing' and 'ratechange'
 * reach the document first (the store catches them there, on the way down). Real time passes on the
 * fake clock in steps on a 50 ms grid, the position moving with it, so the 5 s reports (on the
 * grid) read the position of their moment.
 */
class FakeVideo extends EventTarget {
  currentTime = 0
  duration: number
  paused = true
  seeking = false
  playbackRate: number
  /** no 'timeupdate' while set (a busy page) */
  quiet = false
  private sinceUpdateMs = 0
  constructor(duration: number, rate = 1) {
    super()
    this.duration = duration
    this.playbackRate = rate
  }

  private fire(type: string): void {
    if (type === 'playing' || type === 'ratechange') {
      doc.playbackRate = this.playbackRate
      doc.dispatchEvent(new Event(type))
    }
    this.dispatchEvent(new Event(type))
  }

  play(): this {
    if (this.paused) {
      this.paused = false
      this.fire('play')
      this.fire('playing')
    }
    return this
  }

  /** plays for `wallSec` seconds of real time, or to the end */
  run(wallSec: number): this {
    let left = Math.round(wallSec * 1000)
    while (left > 0 && !this.paused) {
      const toEnd = Math.max(1, Math.ceil(((this.duration - this.currentTime) / this.playbackRate) * 1000))
      const step = Math.min(left, 50 - (Date.now() % 50), 250 - this.sinceUpdateMs, toEnd)
      this.currentTime = step === toEnd ? this.duration : this.currentTime + (step / 1000) * this.playbackRate
      vi.advanceTimersByTime(step)
      left -= step
      this.sinceUpdateMs += step
      if (this.currentTime >= this.duration) {
        this.fire('timeupdate')
        this.paused = true
        this.fire('pause')
        this.fire('ended')
        return this
      }
      if (this.sinceUpdateMs >= 250) {
        this.sinceUpdateMs = 0
        if (!this.quiet) this.fire('timeupdate')
      }
    }
    return this
  }

  /** plays on to `t` seconds into the video */
  runTo(t: number): this {
    return this.run((t - this.currentTime) / this.playbackRate)
  }

  /** plays to the end */
  runOut(): this {
    return this.run(Infinity)
  }

  /** a seek (the 10 s buttons, the seek bar, a chapter), playing or paused */
  seek(t: number): this {
    this.currentTime = Math.min(this.duration, Math.max(0, t))
    this.seeking = true
    this.fire('seeking')
    if (!this.paused) this.fire('waiting')
    vi.advanceTimersByTime(30)
    this.seeking = false
    this.sinceUpdateMs = 0
    this.fire('timeupdate')
    this.fire('seeked')
    if (!this.paused) {
      this.fire('canplay')
      this.fire('playing')
    }
    return this
  }

  forward(): this {
    return this.seek(this.currentTime + 10)
  }

  pause(): this {
    if (!this.paused) {
      this.paused = true
      this.fire('timeupdate')
      this.fire('pause')
    }
    return this
  }

  speed(rate: number): this {
    this.playbackRate = rate
    this.fire('ratechange')
    return this
  }

  /** a quality switch: the player swaps the file, seeks back to the same place and plays on */
  switchFile(): this {
    const at = this.currentTime
    const wasPlaying = !this.paused
    this.paused = true // the load algorithm pauses without a 'pause' event
    this.currentTime = 0
    this.fire('emptied')
    this.fire('timeupdate')
    vi.advanceTimersByTime(200)
    this.seek(at)
    if (wasPlaying) this.play()
    return this
  }
}

/** A new page on a new browser: nothing saved, its own window and document. */
function newPage(): void {
  vi.stubGlobal('localStorage', new MemoryStorage())
  win = Object.assign(new EventTarget(), {
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
    clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
  })
  vi.stubGlobal('window', win)
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible', playbackRate: 1 })
  vi.stubGlobal('document', doc)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 30, 12))
  newPage()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function load(): Promise<{ store: Store; reporter: Reporter }> {
  newPage()
  vi.resetModules()
  const store = await import('../../lib/progress/store')
  const reporter = await import('./useProgressReporter')
  store.getProgress()
  return { store, reporter }
}

/** The reporter on a fake video, its reports kept instead of sent to the store. */
async function watch(duration: number, rate = 1) {
  const { reporter } = await load()
  const video = new FakeVideo(duration, rate)
  const reports: Report[] = []
  const stop = reporter.attachProgressReporter(video as unknown as HTMLVideoElement, 'L1', duration, (_, r) => {
    reports.push(r)
  })
  return { video, reports, stop }
}

describe('reports, one stretch of playback at a time', () => {
  it('reports nothing until the video has played (a resume seek on opening the page is not a view)', async () => {
    const { video, reports, stop } = await watch(600)
    video.seek(120)
    vi.advanceTimersByTime(19_970)
    expect(reports).toEqual([])
    video.play().run(5)
    expect(stretches(reports)).toEqual([[125, 5]])
    expect(reports[0].durationSec).toBe(600)
    stop()
  })

  it('every 5 s while playing, on pause and at the end', async () => {
    const { video, reports, stop } = await watch(12)
    video.play().run(7).pause()
    expect(stretches(reports)).toEqual([
      [5, 5],
      [7, 2],
    ])
    video.play().runOut()
    expect(stretches(reports.slice(2))).toEqual([
      [10, 3],
      [12, 2],
    ])
    stop()
  })

  it('a skip while playing: where playback was, with the time played so far, then where it landed, with nothing played', async () => {
    const { video, reports, stop } = await watch(188.9, 2)
    // 3.37 s at 2x: the last 'timeupdate' was at 6.5 s, playback is at 6.74 s
    video.play().run(3.37).forward()
    expect(reports).toHaveLength(2)
    expect(reports[0].positionSec).toBeCloseTo(6.74, 5)
    expect(reports[0].playedDeltaSec).toBe(3.4)
    expect(reports[1].positionSec).toBeCloseTo(16.74, 5)
    expect(reports[1].playedDeltaSec).toBe(0)
    // the next stretch runs on from there: the 5 s report comes 1.6 s later
    video.run(5)
    expect(stretches(reports.slice(2))).toEqual([[19.94, 1.6]])
    stop()
  })

  it('back 10 s and the seek bar too, and a skip right after a report says nothing it does not know', async () => {
    const { video, reports, stop } = await watch(600)
    video.play().run(5) // reported at 5
    video.seek(0) // where it was is what was just reported: only where it landed
    expect(stretches(reports)).toEqual([
      [5, 5],
      [0, 0],
    ])
    video.run(2.6).seek(300)
    expect(stretches(reports.slice(2))).toEqual([
      [2.6, 2.6],
      [300, 0],
    ])
    stop()
  })

  it('Forward pressed twice in a row: one stretch, then each landing', async () => {
    const { video, reports, stop } = await watch(600)
    video.play().run(1.1).forward().forward().run(1)
    expect(stretches(reports)).toEqual([
      [1.1, 1.1],
      [11.1, 0],
      [21.1, 0],
    ])
    video.pause()
    expect(stretches(reports.slice(3))).toEqual([[22.1, 1]])
    stop()
  })

  it('a seek while paused reports where it landed, once', async () => {
    const { video, reports, stop } = await watch(600)
    video.play().run(3).pause().seek(40)
    expect(stretches(reports)).toEqual([
      [3, 3],
      [40, 0],
    ])
    stop()
  })

  it('takes at most half a second of playing past the last timeupdate', async () => {
    const { video, reports, stop } = await watch(600, 2)
    video.play().run(2)
    video.quiet = true // a busy page: no 'timeupdate' for 1.5 s
    video.run(1.5).forward()
    expect(reports[0].positionSec).toBeCloseTo(4 + 0.5 * 2, 5)
    expect(reports[0].playedDeltaSec).toBe(3.5)
    stop()
  })

  it('a quality switch: the stretch ends where playback was, not at the start of the new file', async () => {
    const { video, reports, stop } = await watch(600)
    // the 5 s reports tick on: the next comes 2.47 s after it plays on
    video.play().run(7.3).switchFile().run(5)
    expect(stretches(reports)).toEqual([
      [5, 5],
      [7.3, 2.3],
      [9.77, 2.5],
    ])
    stop()
  })

  it('reports on page hide, tab hide and when it stops', async () => {
    const { video, reports, stop } = await watch(600)
    video.play().run(2)
    win.dispatchEvent(new Event('pagehide'))
    video.run(1)
    doc.visibilityState = 'hidden'
    doc.dispatchEvent(new Event('visibilitychange'))
    video.run(1.5)
    stop()
    expect(stretches(reports)).toEqual([
      [2, 2],
      [3, 1],
      [4.5, 1.5],
    ])
  })
})

describe('the lesson player and the store together: Video watched', () => {
  /** the reporter on a fake video, reporting to a fresh store */
  const open = async (duration: number, rate: number) => {
    const { store, reporter } = await load()
    const video = new FakeVideo(duration, rate)
    const stop = reporter.attachProgressReporter(video as unknown as HTMLVideoElement, 'L1', duration, store.recordVideoProgress)
    const saved = () => {
      store.flushProgress()
      return store.getProgress().videos.L1
    }
    return { video, saved, stop }
  }

  it.each([1, 1.5, 2])('188.9 s video at %sx: four Forward 10 s presses, then every part skipped played: watched, all of it counted', async (rate) => {
    const { video, saved, stop } = await open(188.9, rate)
    const gaps: number[] = []
    video.play()
    for (const t of [23.4, 61.7, 97.1, 142.3]) {
      video.runTo(t)
      gaps.push(video.currentTime)
      video.forward()
    }
    video.runOut()
    expect(saved().completed).toBe(false)
    // the seek bar, paused, for the first two; Back 10 s while playing for the others
    video.seek(gaps[0]).play().runTo(gaps[0] + 10).pause()
    video.seek(gaps[1]).play().runTo(gaps[1] + 10)
    video.seek(gaps[2] + 10).seek(gaps[2]).runTo(gaps[2] + 10)
    video.seek(gaps[3]).runTo(gaps[3] + 10.5).pause()
    const v = saved()
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeGreaterThanOrEqual(188.4)
    expect(v.maxWatchedSec).toBeLessThanOrEqual(188.9)
    stop()
  })

  it.each([1, 1.5, 2])('heavy skimming at %sx on 391.3 s (1 to 3 s played, then Forward 10 s, to the end), then every gap played: watched', async (rate) => {
    for (let run = 0; run < 3; run++) {
      const { video, saved, stop } = await open(391.3, rate)
      const gaps: number[] = []
      video.play()
      let k = run
      while (video.currentTime < 391.3 - 15) {
        video.run(1 + ((k++ * 0.37) % 2))
        gaps.push(video.currentTime)
        video.forward()
      }
      video.runOut()
      const skimmed = saved()
      expect(skimmed.completed).toBe(false)
      expect(skimmed.maxWatchedSec).toBeLessThanOrEqual(skimmed.watchedSec * rate + 0.5)
      for (const g of gaps.reverse()) video.seek(g).play().runTo(g + 10).pause()
      const v = saved()
      expect({ run, completed: v.completed }).toEqual({ run, completed: true })
      expect(v.maxWatchedSec).toBeGreaterThanOrEqual(391.3 - 1)
      stop()
    }
  })

  it.each([1, 1.5, 2])('three 10 s skips at 19.8 s, then played on to the end at %sx: watched, the skips not counted', async (rate) => {
    const { video, saved, stop } = await open(553.7, rate)
    video.play().runTo(19.8).forward().forward().forward().runOut()
    const v = saved()
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeCloseTo(523.7, 0)
    stop()
  })

  it.each([1, 2])('seeking to the end at %sx and letting it play: not watched', async (rate) => {
    const { video, saved, stop } = await open(600, rate)
    video.play().run(2).seek(545).runOut()
    const v = saved()
    expect(v.completed).toBe(false)
    expect(v.maxWatchedSec).toBeCloseTo(55 + 2 * rate, 0)
    stop()
  })

  it('speeds changed while skipping: every part played counts, nothing skipped', async () => {
    const { video, saved, stop } = await open(188.9, 1)
    video.play().runTo(20).speed(2).run(3.3).forward().speed(1.5).run(4.1).forward().speed(2).runOut()
    const skipped = saved()
    expect(skipped.maxWatchedSec).toBeCloseTo(168.9, 0)
    video.seek(26.6).play().speed(1.25).runTo(36.6).seek(42.75).runTo(52.75).pause()
    const v = saved()
    expect(v.completed).toBe(true)
    expect(v.maxWatchedSec).toBeGreaterThanOrEqual(188.4)
    stop()
  })
})
