/**
 * The end-of-set screen for practice, review and the untimed unit test (owner, Nov 28: no skills):
 * the score, the Up next step and, for anything missed, "Go over these": the lessons the missed
 * questions come from, with the moment in the video to rewatch and the lesson's practice. Never a
 * skill, a level or a challenge.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses } from '../../content'
import { buildPracticeSet } from '../../engine/api'
import type { Problem, ProblemResult } from '../../engine/types'
import { paths } from '../course/courseHelpers'
import indexCss from '../../index.css?raw'
import { generateEntries } from './problemSet'
import { missedLessons, missedLine } from './missedLessons'
import type { RunnerMode } from './PracticeRunner'
import runnerSource from './PracticeRunner.tsx?raw'
import { SessionSummary } from './SessionSummary'
import summarySource from './SessionSummary.tsx?raw'

const found = courses
  .flatMap((c) => c.units.flatMap((u) => u.lessons))
  .find((l) => l.status === 'ready' && (l.practice?.items.length ?? 0) > 0)
if (!found) throw new Error('no ready lesson with practice')
const lesson = found
const { entries } = generateEntries(buildPracticeSet(lesson))

const result = (correct: boolean): ProblemResult => ({ correct, parts: [] }) as unknown as ProblemResult
const BANNED = /skill|mastery|challenge|proficient|familiar|mastered|level up|levels/i

function render(mode: RunnerMode, wrong: number[]) {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(SessionSummary, {
        mode,
        entries,
        results: entries.map((_, i) => result(!wrong.includes(i))),
        times: entries.map(() => 30),
        lessonId: mode === 'practice' ? lesson.id : null,
        onRestart: () => {},
      }),
    ),
  )
  return { html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }
}

describe('missed lessons', () => {
  it('groups the missed questions by lesson, numbered from 1, with each video moment once', () => {
    const video = { lessonId: lesson.id, t: 42 }
    const p = (over: Partial<Problem> = {}) => ({ ...entries[0].problem, video, ...over }) as Problem
    const rows = missedLessons([
      { problem: p(), correct: true },
      { problem: p(), correct: false },
      { problem: p(), correct: false },
      { problem: p({ video: { lessonId: lesson.id, t: 90 } }), correct: false },
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ lessonId: lesson.id, questions: [2, 3, 4] })
    expect(rows[0].moments.map((m) => m.t)).toEqual([42, 90])
    expect(missedLessons([{ problem: p(), correct: true }])).toEqual([])
  })

  it('says which questions were missed in plain words', () => {
    expect(missedLine([3])).toBe('Question 3 missed')
    expect(missedLine([2, 5])).toBe('Questions 2 and 5 missed')
    expect(missedLine([1, 4, 6])).toBe('Questions 1, 4 and 6 missed')
    expect(missedLine([1, 2, 3, 4, 5, 6])).toBe('Questions 1, 2, 3, 4, 5 and 6 missed')
    expect(missedLine([1, 2, 3, 4, 5, 6, 7])).toBe('7 questions missed')
  })
})

describe('the end of a set', () => {
  it('shows the score and never a skill, a level or a challenge, in every mode', () => {
    for (const mode of ['practice', 'review', 'unit-test'] as const) {
      for (const wrong of [[], [0], [0, 1]]) {
        const { html, text } = render(mode, wrong)
        expect(text, `${mode} ${wrong}`).toContain(`${entries.length - wrong.length}`)
        expect(text, `${mode} ${wrong}`).not.toMatch(BANNED)
        expect(html, `${mode} ${wrong}`).not.toMatch(/skill=|\/challenge/)
        expect(text).not.toContain('By skill')
      }
    }
  })

  it('in review, lists the missed questions’ lessons with "Practice the lesson"', () => {
    const { html, text } = render('review', [0, 1])
    expect(text).toContain('Go over these')
    expect(text).toContain(lesson.title)
    expect(text).toContain('Questions 1 and 2 missed')
    expect(html).toMatch(new RegExp(`href="${paths.practice(lesson.id)}"[^>]*>.*?Practice the lesson`))
  })

  it('in a lesson’s own practice, offers no link back to the same set (Practice again is there)', () => {
    const { text } = render('practice', [0, 1])
    expect(text).toContain('Practice again')
    expect(text).not.toContain('Practice the lesson')
  })

  it('says a perfect set plainly', () => {
    expect(render('practice', []).text).toContain('Every question right.')
    expect(render('practice', []).text).not.toContain('Go over these')
  })

  it('opens at the top of the page: the set ends with a scroll to the top, and focus on the score never cuts it short (simulations, Dec 6)', () => {
    // every way a set ends goes through finish(), which scrolls to the top
    const finish = /const finish = useCallback\(([\s\S]*?)\n {2}\)\n/.exec(runnerSource)?.[1] ?? ''
    expect(finish).toMatch(/^\s*\(bonusRedeemed: boolean, scroll: ScrollBehavior = scrollBehavior\(\)\) => \{/)
    expect(finish).toMatch(/setFinished\(true\)\s+window\.scrollTo\(\{ top: 0, behavior: scroll \}\)/)
    expect(runnerSource.match(/setFinished\(true\)/g)).toHaveLength(1)
    // leaving the page with the set answered finishes it on pagehide: nobody sees that scroll, and a
    // smooth one may not finish on a page being frozen, so back from the back/forward cache the summary
    // would open partway down. It goes to the top at once ('auto': the root never scrolls smoothly in CSS)
    expect(runnerSource).toMatch(/finish\(bonusRedeemed, 'auto'\)\s*\/\/[^\n]*\n\s*flushProgress\(\)/)
    expect(runnerSource.match(/\bfinish\([^)]*,[^)]*\)/g)).toEqual(["finish(bonusRedeemed, 'auto')"])
    expect(indexCss).not.toMatch(/scroll-behavior:\s*smooth|scroll-smooth/)
    // a focus that scrolls jumps the page at once and stops the smooth scroll partway (80 px down on a phone)
    expect(summarySource).toContain('headingRef.current?.focus({ preventScroll: true })')
    expect(summarySource).not.toMatch(/preventScroll: false/)
    expect(summarySource).not.toMatch(/\.focus\(\)/)
  })
})
