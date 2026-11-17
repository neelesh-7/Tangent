import { describe, expect, it } from 'vitest'
import { powerRule } from './mcv4u/lessons/power-rule'
import { quotientRule } from './mcv4u/lessons/quotient-rule'
import { clockTimesIn, collectVideoMoments, lessonFileOf, notesFollowChapters, sampleRewatchMoments } from './videoMoments'

describe('collectVideoMoments', () => {
  // The power rule's skills file names 20 moments, but only 17 can show: two are never used and one
  // belongs to the held-back f′(a) skill, which no page shows.
  it('finds every Rewatch moment of the power rule (17), including 30.9 s, all inside the video', () => {
    const rewatch = sampleRewatchMoments(powerRule)
    expect(rewatch.length).toBeGreaterThanOrEqual(17)
    // twelve seeds are enough: forty find nothing more
    expect(sampleRewatchMoments(powerRule, 40).map((m) => m.t)).toEqual(rewatch.map((m) => m.t))
    expect(rewatch.map((m) => m.t)).toContain(30.9)
    const at = rewatch.find((m) => m.t === 30.9)
    expect(at?.labels).toContain('Example 1: taking f′(x)')
    for (const m of rewatch) {
      expect(m.t).toBeGreaterThanOrEqual(0)
      expect(m.t).toBeLessThan(powerRule.video?.durationSec ?? 0)
      expect(m.skills.length).toBeGreaterThan(0)
    }
    // sorted, one entry per time
    expect(rewatch.map((m) => m.t)).toEqual([...new Set(rewatch.map((m) => m.t))].sort((a, b) => a - b))
  }, 120_000)

  it('collects the chapters, notes examples and callouts in base seconds, sorted', () => {
    const m = collectVideoMoments(quotientRule)
    expect(m.chapters).toEqual(quotientRule.video?.chapters)
    expect(m.callouts.length).toBe(quotientRule.video?.callouts?.length)
    const examples = (quotientRule.notesDoc ?? []).filter((b) => b.kind === 'example' && b.t !== undefined)
    expect(m.notes.map((n) => n.blockId).sort()).toEqual(examples.map((b) => b.id).sort())
    for (const list of [m.chapters, m.notes, m.callouts, m.rewatch]) {
      const ts = list.map((x) => x.t)
      expect(ts).toEqual([...ts].sort((a, b) => a - b))
    }
    expect(m.rewatch.map((r) => r.t)).toContain(30.9)
  }, 120_000)

  it('finds the clock time written in the power rule callout ("He adds the missing minus at 10:49")', () => {
    const m = collectVideoMoments(powerRule)
    const hit = m.clockTimes.find((c) => c.times.includes('10:49'))
    expect(hit?.where).toMatch(/^Callout at 10:23$/)
    expect(hit?.text).toMatch(/missing minus at 10:49/)
  }, 120_000)
})

describe('clockTimesIn', () => {
  it('finds m:ss and mm:ss, but not times of day or longer numbers', () => {
    expect(clockTimesIn('He fixes it at 10:49, then again at 1:05.')).toEqual(['10:49', '1:05'])
    expect(clockTimesIn('The ship leaves at 2:00 pm and arrives at 3:30 p.m.')).toEqual([])
    expect(clockTimesIn('ratio 123:456 and 3:4')).toEqual([])
  })
})

describe('lessonFileOf', () => {
  it('returns the lesson exactly as its file exports it', () => {
    expect(lessonFileOf(powerRule.id)).toBe(powerRule)
    expect(lessonFileOf(quotientRule.id)).toBe(quotientRule)
    expect(lessonFileOf('mcv4u.u1.no-such-lesson')).toBeUndefined()
  })

  it('knows which lessons keep their chapters for the notes', () => {
    expect(notesFollowChapters(powerRule)).toBe(true)
    expect(notesFollowChapters({ ...powerRule, notesDoc: undefined })).toBe(false)
  })
})
