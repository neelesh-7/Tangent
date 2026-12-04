/**
 * The Activity tab keeps a day spent only watching (owner: progress and the activity log are kept
 * from the first visit): a lesson video played on three days this week is three rows, each with
 * that day's minutes. Only the latest says how far the video got; the others end at their time.
 * Static markup (no DOM), the clock set to a Thursday.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { courses } from '../../content'
import { createEmptyProgress } from '../../lib/progress/state'
import { ActivityLog } from './ActivityLog'

const at = (d: number, h: number) => new Date(2026, 10, d, h).getTime()
const lesson = courses[0].units.flatMap((u) => u.lessons).find((l) => l.status === 'ready' && l.video)!

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 5, 20))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('a video played on several days this week', () => {
  it('is one row per day, the latest with how far it got and the others with their time alone', () => {
    const state = createEmptyProgress('d', 0)
    state.videos = {
      [lesson.id]: {
        lessonId: lesson.id,
        maxWatchedSec: 600,
        watchedSec: 900,
        lastPositionSec: 600,
        durationSec: 600,
        completed: true,
        updatedAt: at(5, 18),
        days: { '2026-11-02': { at: at(2, 20), sec: 600 }, '2026-11-04': { at: at(4, 7), sec: 20 }, '2026-11-05': { at: at(5, 18), sec: 280 } },
      },
    }
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ActivityLog, { state })))
    const rows = [...html.matchAll(/<li class="border-b border-line">(.*?)<\/li>/g)].map((m) => m[1])
    expect(rows).toHaveLength(3)
    const titles = rows.map((r) => /Watched (.*?) of /.exec(r)?.[1])
    expect(titles).toEqual(['5 min', '&lt; 1 min', '10 min'])
    // the latest says the video was finished; an earlier day's line ends at its time, with no stray " · "
    expect(rows[0]).toMatch(/<\/time><span> · Video finished<\/span><\/span>/)
    for (const r of rows.slice(1)) expect(r).toMatch(/<\/time><\/span>/)
    // the minutes add up to the time watched
    expect(html).toContain('15 total learning minutes')
  })
})
