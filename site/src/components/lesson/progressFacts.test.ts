/**
 * "Your progress" on the lesson page never appears in the middle of a visit above the video
 * (live check of the Nov 30 release: the first progress report of a first play added the block
 * above the playing video, moving the player about 100 px, on a 375 px phone under the bottom
 * tab bar; 27 px even beside the goals from 1280 px). It is decided when the page opens.
 */
import { describe, expect, it } from 'vitest'
import { allLessons } from '../../content'
import { createEmptyProgress } from '../../lib/progress/state'
import lessonPageSource from '../../pages/LessonPage.tsx?raw'
import { lessonProgressFacts, showsLessonProgress } from './progressFacts'

describe('showsLessonProgress', () => {
  it('shows what the page opened with, and keeps it while it has something to say', () => {
    expect(showsLessonProgress({ facts: 1, factsAtOpen: true })).toBe(true)
    expect(showsLessonProgress({ facts: 2, factsAtOpen: true })).toBe(true)
    expect(showsLessonProgress({ facts: 0, factsAtOpen: true })).toBe(false)
  })

  it('never adds the block mid-visit above the video, at any width', () => {
    expect(showsLessonProgress({ facts: 1, factsAtOpen: false })).toBe(false)
    expect(showsLessonProgress({ facts: 2, factsAtOpen: false })).toBe(false)
  })
})

describe('the lesson page uses it', () => {
  it('takes the facts at open once, from a state initializer (ReadyLesson is keyed by lesson.id)', () => {
    expect(lessonPageSource).toMatch(/const \[factsAtOpen\] = useState\(\(\) => facts\.length > 0\)/)
    expect(lessonPageSource).toMatch(/<ReadyLesson key=\{loc\.lesson\.id\}/)
    expect(lessonPageSource).toMatch(/\{showProgress \? <LessonProgress facts=\{facts\} \/> : null\}/)
    expect(lessonPageSource).toMatch(/\{hasGoals \|\| showProgress \? \(/)
    // no other way for the block to render
    expect(lessonPageSource.match(/<LessonProgress /g)).toHaveLength(1)
  })
})

describe('lessonProgressFacts', () => {
  it('is empty before anything is watched or practiced, so a first visit opens without the block', () => {
    const progress = createEmptyProgress('test-device', 0)
    for (const { lesson } of allLessons()) expect(lessonProgressFacts(progress, lesson)).toEqual([])
  })
})
