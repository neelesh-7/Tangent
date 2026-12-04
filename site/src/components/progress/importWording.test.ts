/**
 * Settings → Import progress says what a file holds and what importing it adds, counted on the
 * merge itself (transfer.ts previewImport), so a file that only adds watching to a video this device
 * already has is imported and said as such, never "Nothing new".
 */
import { describe, expect, it } from 'vitest'
import { dayKey } from '../../lib/progress/dates'
import { makeState, makeVideo } from '../../lib/progress/fixtures'
import { previewImport } from '../../lib/progress/transfer'
import dataControlsSrc from './DataControls.tsx?raw'
import { NOTHING_NEW, importAdds, importHolds, importedMessage } from './importWording'

const none = { newAnswers: 0, newSessions: 0, newVideos: 0, moreVideos: 0 }

describe('the import’s wording', () => {
  it('says what the file holds, leaving out what it has none of', () => {
    expect(importHolds({ answers: 5, sessions: 2, videos: 3 })).toBe('5 answers, 2 sessions and 3 videos')
    expect(importHolds({ answers: 1, sessions: 1, videos: 0 })).toBe('1 answer and 1 session')
    expect(importHolds({ answers: 0, sessions: 0, videos: 1 })).toBe('1 video')
  })

  it('says what it adds, more watching on videos this device has included', () => {
    expect(importAdds({ newAnswers: 3, newSessions: 1, newVideos: 1, moreVideos: 2 })).toBe('3 answers, 1 session, 1 video and more watching on 2 videos')
    expect(importAdds({ ...none, moreVideos: 1 })).toBe('more watching on 1 video')
    expect(importAdds(none)).toBe('')
    expect(importedMessage({ ...none, newAnswers: 2, moreVideos: 1 })).toBe('Imported 2 answers and more watching on 1 video.')
    expect(importedMessage(none)).toBe(NOTHING_NEW)
  })

  it('imports a file that only adds a day of watching to a video here, and says so', () => {
    const mon = new Date(2026, 10, 2, 16).getTime()
    const tue = new Date(2026, 10, 3, 16).getTime()
    const here = makeState({ videos: { L1: makeVideo({ lessonId: 'L1', watchedSec: 60, maxWatchedSec: 60, updatedAt: mon, days: { [dayKey(mon)]: { at: mon, sec: 60 } } }) } })
    const file = makeState({
      deviceId: 'phone',
      videos: { L1: makeVideo({ lessonId: 'L1', watchedSec: 120, maxWatchedSec: 60, updatedAt: tue, days: { [dayKey(mon)]: { at: mon, sec: 60 }, [dayKey(tue)]: { at: tue, sec: 60 } } }) },
    })
    const p = previewImport(here, file)
    expect(importHolds(p)).toBe('1 video')
    expect(importAdds(p)).toBe('more watching on 1 video')
    expect(importedMessage(p)).toBe('Imported more watching on 1 video.')
  })

  it('decides "nothing new" on the same count the dialog shows', () => {
    expect(dataControlsSrc).toContain('if (importAddsNothing(summary))')
    expect(dataControlsSrc).toContain('New to this device: {importAdds(pending.summary)}.')
    expect(dataControlsSrc).not.toMatch(/newVideos === 0/)
  })
})
