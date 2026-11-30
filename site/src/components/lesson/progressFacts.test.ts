/**
 * "Your progress" on the lesson page never appears, and never gains a line, in the middle of a
 * visit above the video (live check of the Nov 30 release: the first progress report of a first
 * play added the block, or a "Video 2% watched" line under "Practice best", above the playing
 * video, moving the player about 100 px or 26 px, on a 375 px phone under the bottom tab bar).
 * The kinds of fact are taken when the page opens; their text still updates in place.
 */
import { describe, expect, it } from 'vitest'
import { allLessons } from '../../content'
import type { Lesson } from '../../content/types'
import { createEmptyProgress } from '../../lib/progress/state'
import type { ProgressState, SessionRecord, VideoProgress } from '../../lib/progress/types'
import lessonPageSource from '../../pages/LessonPage.tsx?raw'
import { lessonFactsShown, lessonProgressFacts, type LessonFact, type LessonFactKind } from './progressFacts'

const kinds = (...k: LessonFactKind[]) => new Set<LessonFactKind>(k)
const video = (text: string): LessonFact => ({ kind: 'video', text })
const practice = (text: string): LessonFact => ({ kind: 'practice', text })

describe('lessonFactsShown', () => {
  it('shows nothing when the page opened with nothing, whatever comes later in the visit', () => {
    expect(lessonFactsShown([], kinds())).toEqual([])
    expect(lessonFactsShown([video('Video 2% watched')], kinds())).toEqual([])
    expect(lessonFactsShown([video('Video watched'), practice('Practice best 80%')], kinds())).toEqual([])
  })

  it('never adds a line the page did not open with (a first play after practice)', () => {
    expect(lessonFactsShown([video('Video 2% watched'), practice('Practice best 0%')], kinds('practice'))).toEqual(['Practice best 0%'])
  })

  it('keeps the lines it opened with, their text updating in place', () => {
    const open = kinds('video', 'practice')
    expect(lessonFactsShown([video('Video 8% watched'), practice('Practice best 50%')], open)).toEqual(['Video 8% watched', 'Practice best 50%'])
    expect(lessonFactsShown([video('Video watched'), practice('Practice best 50%')], open)).toEqual(['Video watched', 'Practice best 50%'])
    expect(lessonFactsShown([video('Video 40% watched')], kinds('video'))).toEqual(['Video 40% watched'])
  })
})

describe('lessonProgressFacts', () => {
  const lessonWithBoth = allLessons().find(({ lesson }) => lesson.video && lesson.practice)?.lesson as Lesson
  const state = (patch: Partial<ProgressState>): ProgressState => ({ ...createEmptyProgress('test-device', 0), ...patch })

  it('is empty before anything is watched or practiced, so a first visit opens without the block', () => {
    const progress = createEmptyProgress('test-device', 0)
    for (const { lesson } of allLessons()) expect(lessonProgressFacts(progress, lesson)).toEqual([])
  })

  it('names each line by its kind: the video first, then the practice best', () => {
    const v: VideoProgress = { lessonId: lessonWithBoth.id, maxWatchedSec: 30, watchedSec: 30, lastPositionSec: 30, durationSec: 300, completed: false, updatedAt: 1 }
    const facts = lessonProgressFacts(state({ videos: { [lessonWithBoth.id]: v } }), lessonWithBoth)
    expect(facts.map((f) => f.kind)).toEqual(['video'])
    expect(facts[0].text).toMatch(/^Video \d+% watched$/)
    const done = lessonProgressFacts(state({ videos: { [lessonWithBoth.id]: { ...v, maxWatchedSec: 300, watchedSec: 300, completed: true } } }), lessonWithBoth)
    expect(done).toEqual([{ kind: 'video', text: 'Video watched' }])
  })

  it('a finished practice set adds a practice line after the video line', () => {
    const session: SessionRecord = {
      id: 's1',
      mode: 'practice',
      lessonId: lessonWithBoth.id,
      startedAt: 1,
      finishedAt: 2,
      total: 4,
      correct: 2,
      attemptIds: [],
    }
    expect(lessonProgressFacts(state({ sessions: [session] }), lessonWithBoth)).toEqual([{ kind: 'practice', text: 'Practice best 50%' }])
    const v: VideoProgress = { lessonId: lessonWithBoth.id, maxWatchedSec: 30, watchedSec: 30, lastPositionSec: 30, durationSec: 300, completed: false, updatedAt: 1 }
    const both = lessonProgressFacts(state({ sessions: [session], videos: { [lessonWithBoth.id]: v } }), lessonWithBoth)
    expect(both.map((f) => f.kind)).toEqual(['video', 'practice'])
  })
})

describe('the lesson page uses it', () => {
  it('takes the kinds of fact once, when the page opens (ReadyLesson is keyed by lesson.id)', () => {
    expect(lessonPageSource).toMatch(/const \[kindsAtOpen\] = useState\(\(\) => new Set\(allFacts\.map\(\(f\) => f\.kind\)\)\)/)
    expect(lessonPageSource).toMatch(/const facts = lessonFactsShown\(allFacts, kindsAtOpen\)/)
    expect(lessonPageSource).toMatch(/<ReadyLesson key=\{loc\.lesson\.id\}/)
    // the block renders only these lines, in one place
    expect(lessonPageSource.match(/<LessonProgress /g)).toHaveLength(1)
    expect(lessonPageSource).toMatch(/<LessonProgress facts=\{facts\} \/>/)
    expect(lessonPageSource).not.toMatch(/<LessonProgress facts=\{allFacts\}/)
  })
})
