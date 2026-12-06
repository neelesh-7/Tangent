/**
 * The mistakes on My progress (rendered to static markup; the tests run without a DOM):
 * - one count of the mistakes still to fix everywhere a student sees one (the Overview's "Practice
 *   my mistakes" row, the Mistakes tab's badge, the log's status line and its "To fix" tags), and
 *   every one of them is something "Practice my mistakes" (the review set) works on;
 * - a collapsed row is named by its named mistake even when that is in part (b);
 * - each tab's headings go h1, h2, h3 with no level skipped;
 * - every aria-controls names an element in the page, rows closed or open;
 * - a choice answer, stored as LaTeX, is typeset, not shown as raw LaTeX;
 * - a practice set's time counts its bonus question, as the activity log does.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { courses, getSkill } from '../../content'
import { buildReviewSet, type ReviewRef } from '../../engine/api'
import { heldBackSkillIds, isAskableSkill } from '../../engine/heldBack'
import { recomputeSkills } from '../../lib/progress/mastery'
import { PREF_KEYS, writePref } from '../../lib/progress/preferences'
import { activityLog } from '../../lib/progress/selectors'
import { createEmptyProgress } from '../../lib/progress/state'
import { getProgress, replaceProgress } from '../../lib/progress/store'
import type { Attempt, AttemptPart, ProgressState, SessionRecord } from '../../lib/progress/types'
import ProgressPage from '../../pages/ProgressPage'
import { MistakeCard } from './MistakeCard'
import { mistakeHeadline } from './mistakeDetails'
import { MistakesLog } from './MistakesLog'
import { loggedWrongAnswers, mistakesLogStatus, mistakesToFix } from './mistakesToFix'
import { practiceSecondsBySession } from './practiceTime'
import { PracticeHistory, TestsHistory } from './SessionHistory'

const render = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el))
/** The text a reader sees (KaTeX's MathML copy for screen readers left out, so maths reads once). */
const textOf = (html: string) =>
  html
    .replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

type Tab = 'overview' | 'activity' | 'mistakes'
/** My progress for this saved progress, opened on this tab (the page reopens on the tab picked last). */
function renderPage(state: ProgressState, tab: Tab): string {
  replaceProgress(state)
  writePref(PREF_KEYS.progressTab, tab === 'overview' ? null : tab)
  return render(createElement(ProgressPage))
}

// ---------------------------------------------------------------------------
// A learner's saved progress, from the real course
// ---------------------------------------------------------------------------

const lessons = courses.flatMap((c) => c.units.flatMap((u) => u.lessons)).filter((l) => l.status === 'ready')
/** the kinds of question review asks (a held-back one is H, below) */
const taught = lessons.flatMap((l) => l.skills.filter(isAskableSkill).map((skillId) => ({ skillId, lessonId: l.id })))
/** a kind of question with two named mistakes */
const A = taught.find((t) => (getSkill(t.skillId)?.misconceptionIds.length ?? 0) >= 2)!
const [m1, m2] = getSkill(A.skillId)!.misconceptionIds as [string, string]
/** another kind of question, from another lesson */
const B = taught.find((t) => t.skillId !== A.skillId && t.lessonId !== A.lessonId)!
/** a kind of question review no longer asks */
const H = (() => {
  const skillId = [...heldBackSkillIds()][0]
  return { skillId, lessonId: lessons.find((l) => l.heldBackSkills?.includes(skillId))!.id }
})()
const unit = courses[0].units[0]

const T = Date.now() - 10 * 86_400_000
const SESSION = 'rev-1'

const wrongPart = (partId: string, over: Partial<AttemptPart> = {}): AttemptPart => ({
  partId,
  promptSnapshot: `Part ${partId}.`,
  correct: false,
  response: { kind: 'expression', latex: '5x' },
  responseLatex: '5x',
  correctLatex: '2x',
  ...over,
})
const rightPart = (partId: string): AttemptPart => ({ ...wrongPart(partId), correct: true, responseLatex: '2x', response: { kind: 'expression', latex: '2x' } })

function attempt(id: string, at: number, where: { skillId: string; lessonId: string }, parts: AttemptPart[], over: Partial<Attempt> = {}): Attempt {
  return {
    id,
    ts: T + at,
    sessionId: SESSION,
    mode: 'review',
    lessonId: where.lessonId,
    skillId: where.skillId,
    seed: 7 + at,
    difficulty: 1,
    correct: parts.every((p) => p.correct),
    timeSec: 30,
    parts,
    stemSnapshot: 'Differentiate $y = x^2$.',
    ...over,
  }
}

/**
 * - w1: part (a) a plain miss, part (b) named m1, never fixed: to fix (a later right answer on its
 *   kind of question doesn't fix a named mistake; only review's question aimed at it does)
 * - w4: named m2, then review's question aimed at m2 answered right: fixed
 * - w2: a plain miss (its misconception no longer exists, so it reads as plain), then a right one: fixed
 * - w3, w3b: plain misses after that: to fix
 * - blank: left blank: not a mistake (the log shows it apart, on request)
 * - w6: on a held-back kind of question: in the log, never to fix
 */
function learner(): ProgressState {
  const s = createEmptyProgress('device-mistakes', T)
  const named = (id: string) => ({ misconceptionId: id, misconceptionLabel: `Named mistake ${id}` })
  s.attempts = [
    attempt('ut1', -1000, A, [rightPart('a')], { sessionId: 'ut-1', mode: 'unit-test' }),
    attempt('w1', 5, A, [wrongPart('a'), wrongPart('b', named(m1))]),
    attempt('w4', 10, A, [wrongPart('a', named(m2))]),
    attempt('r4', 20, A, [rightPart('a')], { targetMisconception: m2 }),
    attempt('w2', 30, B, [wrongPart('a', { misconceptionId: 'a-mistake-that-is-gone', misconceptionLabel: 'Gone' })]),
    attempt('r2', 40, B, [rightPart('a')]),
    attempt('w3', 50, B, [wrongPart('a')]),
    attempt('w3b', 55, B, [wrongPart('a', { generic: 'sign' })]),
    attempt('blank', 60, B, [wrongPart('a', { response: null, responseLatex: '', generic: 'blank' })]),
    attempt('w6', 70, H, [wrongPart('a')]),
  ]
  const review: SessionRecord = {
    id: SESSION,
    mode: 'review',
    lessonId: null,
    startedAt: T,
    finishedAt: T + 100,
    total: 9,
    correct: 2,
    attemptIds: s.attempts.filter((a) => a.sessionId === SESSION).map((a) => a.id),
  }
  const test: SessionRecord = {
    id: 'ut-1',
    mode: 'unit-test',
    lessonId: null,
    startedAt: T - 2000,
    finishedAt: T - 500,
    total: 1,
    correct: 1,
    attemptIds: ['ut1'],
    timeLimitSec: 3600,
    timedOut: false,
    variant: 'timed',
    scope: { kind: 'unit', id: unit.id },
    marks: { earned: 1, possible: 1, byCategory: { KU: { earned: 1, possible: 1 } } },
  }
  s.sessions = [test, review]
  s.skills = recomputeSkills(s)
  return s
}

const TO_FIX = ['w1', 'w3', 'w3b']

// ---------------------------------------------------------------------------

describe('the mistakes still to fix', () => {
  it('picks the content it needs', () => {
    expect(A && B && H.skillId && m1 && m2).toBeTruthy()
    expect(m1).not.toBe(m2)
  })

  it('are the wrong answers review still works on: a named one until its aimed question is right, a plain one until a later right answer', () => {
    const s = learner()
    expect(s.skills[A.skillId].openMisconceptions).toEqual([m1])
    expect([...mistakesToFix(s)].sort()).toEqual([...TO_FIX].sort())
    // the log lists them all, newest first, blank and held back included
    expect(loggedWrongAnswers(s).map((a) => a.id)).toEqual(['w6', 'blank', 'w3b', 'w3', 'w2', 'w4', 'w1'])
  })

  it('come back when the same named mistake is made again', () => {
    const s = learner()
    s.attempts.push(attempt('w7', 80, A, [wrongPart('a', { misconceptionId: m2, misconceptionLabel: 'again' })]))
    s.skills = recomputeSkills(s)
    expect([...mistakesToFix(s)].sort()).toEqual([...TO_FIX, 'w4', 'w7'].sort())
  })

  it('are each something "Practice my mistakes" works on: its review set asks every kind of question with one, aims at every named one, and never asks a held-back one', () => {
    const s = learner()
    const refs: ReviewRef[] = buildReviewSet(s, { now: T + 86_400_000 })
    const fromMistakes = refs.filter((r) => r.reason === 'mistake')
    const toFix = loggedWrongAnswers(s).filter((a) => mistakesToFix(s).has(a.id))
    for (const a of toFix) expect(fromMistakes.map((r) => r.skillId), a.id).toContain(a.skillId)
    expect(fromMistakes.filter((r) => r.skillId === A.skillId).map((r) => r.targetMisconception)).toContain(m1)
    expect(refs.map((r) => r.skillId)).not.toContain(H.skillId)
  })

  it('are one number on the Overview row, the Mistakes tab’s badge, the log’s status line and its tags', () => {
    const overview = renderPage(learner(), 'overview')
    const text = textOf(overview)
    expect(text).toContain('Practice my mistakes 3 mistakes still to fix.')
    expect(text).toContain('Mistakes 3 to fix')
    expect(mistakesToFix(getProgress()).size).toBe(3)

    const tab = renderPage(learner(), 'mistakes')
    expect(textOf(tab)).toContain('Mistakes 3 to fix')
    // the six mistakes (the one left blank only on request), three of them tagged
    expect(textOf(tab)).toContain('Showing 6 of 6 mistakes. 3 still to fix.')
    expect(tab.match(/>To fix<\/span>/g)).toHaveLength(3)
    expect(textOf(tab)).toContain('Also show 1 question left blank')
  })

  it('show the row whenever there is something to fix, named or not, and no row or badge when there is nothing', () => {
    const plain = learner()
    // only plain misses left: still a row and a badge
    plain.attempts = plain.attempts.filter((a) => a.id !== 'w1')
    plain.skills = recomputeSkills(plain)
    expect(plain.skills[A.skillId].openMisconceptions).toEqual([])
    const text = textOf(renderPage(plain, 'overview'))
    expect(text).toContain('Practice my mistakes 2 mistakes still to fix.')
    expect(text).toContain('Mistakes 2 to fix')

    const fixed = learner()
    fixed.attempts = fixed.attempts.filter((a) => !TO_FIX.includes(a.id))
    fixed.skills = recomputeSkills(fixed)
    const none = textOf(renderPage(fixed, 'overview'))
    expect(none).not.toContain('Practice my mistakes')
    expect(none).not.toContain('to fix')
    expect(textOf(renderPage(fixed, 'mistakes'))).toContain('Showing 3 of 3 mistakes.')
    expect(textOf(renderPage(fixed, 'mistakes'))).not.toContain('to fix')
  })

  it('count in the log’s status line for the list it shows, questions left blank apart', () => {
    expect(mistakesLogStatus({ shown: 8, mistakes: 8, blank: 0, toFix: 2 })).toBe('Showing 8 of 8 mistakes. 2 still to fix.')
    expect(mistakesLogStatus({ shown: 1, mistakes: 1, blank: 0, toFix: 0 })).toBe('Showing 1 of 1 mistake.')
    expect(mistakesLogStatus({ shown: 10, mistakes: 8, blank: 3, toFix: 1 })).toBe('Showing 10 of 11: 8 mistakes and 3 questions left blank. 1 still to fix.')
    expect(mistakesLogStatus({ shown: 2, mistakes: 0, blank: 2, toFix: 0 })).toBe('Showing 2 of 2 questions left blank.')
  })

  it('are counted the same by the log on its own, with its lesson filter', () => {
    const html = render(createElement(MistakesLog, { state: learner() }))
    expect(html).toContain('<select')
    expect(textOf(html)).toContain('Showing 6 of 6 mistakes. 3 still to fix.')
    expect(html.match(/>To fix<\/span>/g)).toHaveLength(3)
  })
})

describe('a mistake’s headline', () => {
  const base = attempt('h', 0, A, [])
  const named = { misconceptionId: m1, misconceptionLabel: 'Factored out more than both terms share' }

  it('names the mistake in part (b) when part (a) is a plain miss', () => {
    expect(mistakeHeadline({ ...base, parts: [wrongPart('a'), wrongPart('b', named)] })).toBe('Factored out more than both terms share')
    const html = render(createElement(MistakeCard, { attempt: { ...base, parts: [wrongPart('a'), wrongPart('b', named)] } }))
    expect(textOf(html)).toMatch(/^Factored out more than both terms share /)
  })

  it('gives the row a name with its maths in words (a name built from the text leaves KaTeX’s maths out)', () => {
    const label = 'First fraction over $dx$ instead of the inside'
    const html = render(createElement(MistakeCard, { attempt: { ...base, parts: [wrongPart('a', { misconceptionId: m1, misconceptionLabel: label })] } }))
    const row = /<button [^>]*aria-expanded="false"[^>]*>([\s\S]*?)<\/button>/.exec(html)?.[1] ?? ''
    expect(row).toContain('<span class="sr-only">First fraction over dx instead of the inside</span>')
    // the shown headline, KaTeX and all, is hidden from screen readers so it is not read twice
    expect(row).toMatch(/<span class="tg-mathtext [^"]*" aria-hidden="true">First fraction over <span class="tg-tex">/)
    // a headline without maths is read as it is shown
    const plain = render(createElement(MistakeCard, { attempt: { ...base, parts: [wrongPart('a', named)] } }))
    expect(plain).not.toContain('sr-only">Factored')
    expect(plain).not.toMatch(/tg-mathtext[^"]*" aria-hidden/)
  })

  it('then a pattern in any part, then “Not quite”; “No answer entered” only when every wrong part was blank', () => {
    expect(mistakeHeadline({ ...base, parts: [wrongPart('a'), wrongPart('b', { generic: 'sign' })] })).toBe('Sign slip')
    expect(mistakeHeadline({ ...base, parts: [wrongPart('a', { generic: 'sign' }), wrongPart('b', named)] })).toBe(named.misconceptionLabel)
    expect(mistakeHeadline({ ...base, parts: [wrongPart('a', { generic: 'blank', response: null }), wrongPart('b')] })).toBe('Not quite')
    expect(mistakeHeadline({ ...base, parts: [wrongPart('a', { generic: 'blank', response: null }), rightPart('b')] })).toBe('No answer entered')
    expect(mistakeHeadline({ ...base, parts: [rightPart('a'), wrongPart('b')] })).toBe('Not quite')
  })
})

/** Heading levels in page order, and every place one skips a level going down. */
function headingSkips(html: string): { levels: number[]; skips: string[] } {
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]))
  const skips = levels.flatMap((l, i) => (i > 0 && l > levels[i - 1] + 1 ? [`h${levels[i - 1]} -> h${l}`] : []))
  return { levels, skips }
}

describe('the headings of each tab of My progress', () => {
  for (const tab of ['overview', 'activity', 'mistakes'] as const) {
    it(`${tab}: h1, then h2, never a level skipped`, () => {
      const { levels, skips } = headingSkips(renderPage(learner(), tab))
      expect(levels[0], tab).toBe(1)
      expect(levels[1], tab).toBe(2)
      expect(skips, tab).toEqual([])
    })
  }

  it('mistakes: the log is under its own h2, read out but not shown, and the rows are its h3s', () => {
    const html = renderPage(learner(), 'mistakes')
    const h2 = /<section aria-labelledby="([^"]+)" class="mt-4"><h2 id="\1" class="sr-only">Mistakes log<\/h2>/.exec(html)
    expect(h2).not.toBeNull()
    expect(headingSkips(html).levels.slice(0, 3)).toEqual([1, 2, 3])
  })
})

describe('the disclosure buttons', () => {
  /** every aria-controls id the markup uses, and the ones it doesn't hold */
  const dangling = (html: string) => [...html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1]).filter((id) => !html.includes(`id="${id}"`))

  it('name an element in the page while a mistake row or a test row is closed', () => {
    const s = learner()
    for (const tab of ['overview', 'mistakes'] as const) {
      const html = renderPage(s, tab)
      expect(html.match(/aria-controls=/g)?.length ?? 0, tab).toBeGreaterThan(3)
      expect(dangling(html), tab).toEqual([])
    }
    const mistakes = render(createElement(MistakesLog, { state: s }))
    const tests = render(createElement(TestsHistory, { sessions: s.sessions.filter((x) => x.mode === 'unit-test') }))
    for (const html of [mistakes, tests]) {
      expect(html).toMatch(/aria-expanded="false" aria-controls="[^"]+"/)
      expect(dangling(html)).toEqual([])
      // closed, the panel is empty and hidden: nothing of it is read or shown
      expect(html).toMatch(/<div id="[^"]+" hidden=""><\/div>/)
    }
  })

  it('name the open panel once a row is open', () => {
    const html = render(createElement(MistakeCard, { attempt: learner().attempts.find((a) => a.id === 'w1')!, defaultOpen: true }))
    expect(html).toContain('aria-expanded="true"')
    expect(dangling(html)).toEqual([])
    expect(html).not.toContain('hidden=""')
  })
})

describe('a choice answer in an opened mistake', () => {
  it('is typeset from the LaTeX it is stored as, never shown as raw LaTeX', () => {
    const choice: AttemptPart = {
      partId: 'b',
      promptSnapshot: 'Which is the derivative, factored?',
      correct: false,
      response: { kind: 'choice', choiceId: 'c2' },
      responseLatex: 'x^{2}e^{5x}\\left(2 + 5x\\right)',
      correctLatex: 'xe^{5x}\\left(2 + 5x\\right)',
    }
    const html = render(createElement(MistakeCard, { attempt: attempt('c', 0, A, [choice]), defaultOpen: true }))
    const answers = [...html.matchAll(/<dd [^>]*>([\s\S]*?)<\/dd>/g)].map((m) => m[1])
    expect(answers).toHaveLength(2)
    for (const dd of answers) {
      expect(dd).toContain('class="katex')
      expect(textOf(dd)).not.toContain('\\left')
    }
  })

  it('keeps a markdown label with its maths between $ signs readable', () => {
    const old: AttemptPart = {
      partId: 'a',
      promptSnapshot: 'Pick one.',
      correct: false,
      response: { kind: 'choice', choiceId: 'c1' },
      responseLatex: '$6x$ only',
      correctLatex: '\\text{Both}',
    }
    const html = render(createElement(MistakeCard, { attempt: attempt('o', 0, A, [old]), defaultOpen: true }))
    const [yours, right] = [...html.matchAll(/<dd [^>]*>([\s\S]*?)<\/dd>/g)].map((m) => textOf(m[1]))
    expect(yours).toMatch(/only$/)
    expect(yours).not.toContain('$')
    expect(right).toBe('Both')
  })
})

describe('a practice set’s time on My progress', () => {
  const lesson = A.lessonId
  const set: SessionRecord = {
    id: 'p2-set-1',
    mode: 'practice',
    lessonId: lesson,
    startedAt: T,
    finishedAt: T + 600_000,
    total: 2,
    correct: 2,
    attemptIds: ['s1', 's2'],
    bonusRedeemed: true,
  }
  function withBonus(): ProgressState {
    const s = createEmptyProgress('device-time', T)
    s.attempts = [
      attempt('s1', 1, A, [rightPart('a')], { sessionId: set.id, mode: 'practice', timeSec: 30 }),
      attempt('s2', 2, A, [wrongPart('a')], { sessionId: set.id, mode: 'practice', timeSec: 30 }),
      // the bonus question: saved with the set's session id, not as one of its answers
      attempt('bonus', 3, A, [rightPart('a')], { sessionId: set.id, mode: 'practice', timeSec: 60 }),
    ]
    s.sessions = [{ ...set, correct: 1 }]
    s.skills = recomputeSkills(s)
    return s
  }

  it('counts its bonus question, as the activity log does', () => {
    const s = withBonus()
    const sec = practiceSecondsBySession(s)
    expect(sec.get(set.id)).toBe(120)
    expect(activityLog(s).find((r) => r.sessionId === set.id)?.seconds).toBe(120)
  })

  it('shows that time in Practice history', () => {
    const text = textOf(renderPage(withBonus(), 'overview'))
    expect(text).toMatch(/2 questions Time spent: 2 min/)
  })

  it('says a set under a minute the same way in Practice history and in the Activity log', () => {
    // a set answered in 30 s with a 15 s bonus: both lists read "45 s" (the log said "1 min", and "< 1 min" under 30 s)
    const now = Date.now()
    const quick: SessionRecord = { ...set, id: 'p2-quick', startedAt: now - 60_000, finishedAt: now }
    const s = createEmptyProgress('device-time', T)
    const at = (id: string, parts: AttemptPart[]) => attempt(id, 0, A, parts, { ts: now - 1000, sessionId: quick.id, mode: 'practice', timeSec: 15 })
    s.attempts = [at('q1', [rightPart('a')]), at('q2', [wrongPart('a')]), at('q-bonus', [rightPart('a')])]
    s.sessions = [{ ...quick, attemptIds: ['q1', 'q2'], correct: 1 }]
    s.skills = recomputeSkills(s)
    expect(textOf(renderPage(s, 'overview'))).toMatch(/2 questions Time spent: 45 s/)
    // the Activity tab opens on this week, which the set was finished in
    const activity = textOf(renderPage(s, 'activity'))
    expect(activity).toMatch(/ · 45 s 1\/2 right/)
    expect(activity).not.toMatch(/1 min 1\/2 right/)
    expect(activityLog(s).find((r) => r.sessionId === quick.id)?.detail).toBe('1/2 · 45 s')
    // from a minute up both said it alike already: still so
    s.attempts = s.attempts.map((a) => ({ ...a, timeSec: 40 }))
    expect(textOf(renderPage(s, 'overview'))).toMatch(/Time spent: 2 min/)
    expect(textOf(renderPage(s, 'activity'))).toMatch(/ · 2 min 1\/2 right/)
  })

  it('falls back to the clock time when its answers were folded away, as the activity log does', () => {
    const s = createEmptyProgress('device-time', T)
    s.sessions = [{ ...set, finishedAt: T + 240_000 }]
    const sec = practiceSecondsBySession(s)
    expect(sec.has(set.id)).toBe(false)
    expect(activityLog(s).find((r) => r.sessionId === set.id)?.seconds).toBe(240)
    const html = render(createElement(PracticeHistory, { sessions: s.sessions, practiceSec: sec }))
    expect(textOf(html)).toContain('Time spent: 4 min')
  })
})
