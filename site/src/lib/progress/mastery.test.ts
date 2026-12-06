import { describe, expect, it } from 'vitest'
import { makeAttempt, sessionWith } from './fixtures'
import {
  DAY_MS,
  REVIEW_INTERVAL_DAYS,
  applyAttempt,
  applyAttemptToSkills,
  applySessionEnd,
  atLeast,
  bonusApplies,
  emptySkill,
  endOfSessionAttempts,
  isReviewDue,
  isScheduled,
  lowestLevel,
  needsSchedule,
  recomputeSkills,
  replayProgress,
  reviewDueAt,
  stepLevel,
} from './mastery'
import type { Attempt, MasteryLevel, SessionRecord, SkillProgress } from './types'

const withLevel = (level: MasteryLevel, skillId = 'S1'): Record<string, SkillProgress> => ({
  [skillId]: { ...emptySkill(skillId), level, total: 1 },
})

function endOf(
  skills: Record<string, SkillProgress>,
  results: { skillId?: string; correct: boolean }[],
  opts: Parameters<typeof sessionWith>[1] = {},
): Record<string, SkillProgress> {
  const { session, attempts } = sessionWith(results, opts)
  return applySessionEnd(skills, session, attempts)
}

describe('level helpers', () => {
  it('atLeast raises but never lowers', () => {
    expect(atLeast('attempted', 'familiar')).toBe('familiar')
    expect(atLeast('mastered', 'familiar')).toBe('mastered')
  })

  it('stepLevel clamps to the bounds', () => {
    expect(stepLevel('proficient', 1)).toBe('mastered')
    expect(stepLevel('mastered', 1)).toBe('mastered')
    expect(stepLevel('attempted', -1, { min: 'attempted' })).toBe('attempted')
    expect(stepLevel('familiar', -1, { min: 'attempted' })).toBe('attempted')
  })

  it('lowestLevel', () => {
    expect(lowestLevel([])).toBe('not-started')
    expect(lowestLevel(['mastered', 'familiar', 'proficient'])).toBe('familiar')
  })
})

describe('applyAttempt', () => {
  it('moves not-started to attempted and counts the answer', () => {
    const next = applyAttempt(undefined, makeAttempt({ correct: true, ts: 5_000 }))
    expect(next).toMatchObject({ skillId: 'S1', level: 'attempted', correct: 1, total: 1, streak: 1, lastSeen: 5_000 })
  })

  it('never changes a level above attempted', () => {
    const prev = withLevel('mastered').S1
    expect(applyAttempt(prev, makeAttempt({ correct: false })).level).toBe('mastered')
  })

  it('tracks the streak of consecutive correct answers', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: true }))
    sk = applyAttempt(sk, makeAttempt({ correct: true }))
    expect(sk.streak).toBe(2)
    sk = applyAttempt(sk, makeAttempt({ correct: false }))
    expect(sk.streak).toBe(0)
  })

  it('counts misconceptions and opens them on a wrong answer in any mode', () => {
    for (const mode of ['practice', 'quiz', 'review'] as const) {
      const sk = applyAttempt(undefined, makeAttempt({ mode, correct: false, misconceptionId: 'm1' }))
      expect(sk.misconceptions).toEqual({ m1: 1 })
      expect(sk.openMisconceptions).toEqual(['m1'])
    }
  })

  it('keeps open misconceptions unique, most recent last', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ correct: false, misconceptionId: 'm2' }))
    sk = applyAttempt(sk, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    expect(sk.openMisconceptions).toEqual(['m2', 'm1'])
    expect(sk.misconceptions).toEqual({ m1: 2, m2: 1 })
  })

  it('a generic mistake (no misconception) opens nothing', () => {
    const sk = applyAttempt(undefined, makeAttempt({ correct: false }))
    expect(sk.openMisconceptions).toEqual([])
    expect(sk.misconceptions).toEqual({})
  })

  it('a correct answer on a targeted misconception closes it', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ correct: false, misconceptionId: 'm2' }))
    sk = applyAttempt(sk, makeAttempt({ mode: 'review', correct: true, targetMisconception: 'm1' }))
    expect(sk.openMisconceptions).toEqual(['m2'])
    expect(sk.misconceptions).toEqual({ m1: 1, m2: 1 })
  })

  it('a correct answer without a target leaves open misconceptions alone', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ correct: true }))
    expect(sk.openMisconceptions).toEqual(['m1'])
  })

  it('a wrong targeted answer keeps the target open and adds the new mistake', () => {
    let sk = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    sk = applyAttempt(sk, makeAttempt({ mode: 'review', correct: false, targetMisconception: 'm1', misconceptionId: 'm2' }))
    expect(sk.openMisconceptions).toEqual(['m1', 'm2'])
  })

  it('counts one misconception per wrong part', () => {
    const a = makeAttempt({ correct: false, misconceptionId: 'm1' })
    const twoParts: Attempt = { ...a, parts: [a.parts[0], { ...a.parts[0], partId: 'b' }] }
    const sk = applyAttempt(undefined, twoParts)
    expect(sk.misconceptions).toEqual({ m1: 2 })
    expect(sk.openMisconceptions).toEqual(['m1'])
  })

  it('does not mutate its input', () => {
    const prev = applyAttempt(undefined, makeAttempt({ correct: false, misconceptionId: 'm1' }))
    const frozen = structuredClone(prev)
    applyAttempt(prev, makeAttempt({ correct: false, misconceptionId: 'm2' }))
    expect(prev).toEqual(frozen)
  })
})

describe('practice session end', () => {
  const r = (n: number, correct: number) => Array.from({ length: n }, (_, i) => ({ correct: i < correct }))

  it('70 % or better → at least familiar', () => {
    expect(endOf(withLevel('attempted'), r(10, 7)).S1.level).toBe('familiar')
  })

  it('below 70 % changes nothing', () => {
    expect(endOf(withLevel('attempted'), r(10, 6)).S1.level).toBe('attempted')
  })

  it('100 % with at least 2 questions → at least proficient', () => {
    expect(endOf(withLevel('attempted'), r(2, 2)).S1.level).toBe('proficient')
  })

  it('100 % on a single question is only familiar', () => {
    expect(endOf(withLevel('attempted'), r(1, 1)).S1.level).toBe('familiar')
  })

  it('never lowers a level', () => {
    expect(endOf(withLevel('mastered'), r(4, 1)).S1.level).toBe('mastered')
    expect(endOf(withLevel('proficient'), r(10, 8)).S1.level).toBe('proficient')
  })

  it('judges each skill separately', () => {
    const skills = { ...withLevel('attempted', 'S1'), ...withLevel('attempted', 'S2') }
    const next = endOf(skills, [
      { skillId: 'S1', correct: true },
      { skillId: 'S1', correct: true },
      { skillId: 'S2', correct: false },
      { skillId: 'S2', correct: true },
    ])
    expect(next.S1.level).toBe('proficient')
    expect(next.S2.level).toBe('attempted')
  })

  it('treats a skill missing from the map as attempted', () => {
    expect(endOf({}, r(2, 2)).S1.level).toBe('proficient')
  })
})

describe('quiz session end', () => {
  const quiz = (skills: Record<string, SkillProgress>, results: boolean[], opts: Parameters<typeof sessionWith>[1] = {}) =>
    endOf(
      skills,
      results.map((correct) => ({ correct })),
      { mode: 'quiz', ...opts },
    ).S1.level

  it('all correct → up one level', () => {
    expect(quiz(withLevel('attempted'), [true, true])).toBe('familiar')
    expect(quiz(withLevel('familiar'), [true, true])).toBe('proficient')
    expect(quiz(withLevel('proficient'), [true, true])).toBe('mastered')
  })

  it('mastered is the ceiling', () => {
    expect(quiz(withLevel('mastered'), [true])).toBe('mastered')
  })

  it('all wrong → down one level; a split leaves the level alone (PARITY_PLAN §2.1)', () => {
    expect(quiz(withLevel('proficient'), [false])).toBe('familiar')
    expect(quiz(withLevel('familiar'), [false, false])).toBe('attempted')
    expect(quiz(withLevel('mastered'), [true, false])).toBe('mastered')
    expect(quiz(withLevel('familiar'), [false, true])).toBe('familiar')
  })

  it('never drops below attempted', () => {
    expect(quiz(withLevel('attempted'), [false, false])).toBe('attempted')
  })

  it('no level-up when the quiz ended with unanswered questions', () => {
    expect(quiz(withLevel('familiar'), [true, true], { total: 5, timedOut: true })).toBe('familiar')
    expect(quiz(withLevel('familiar'), [true, false], { total: 5, timedOut: true })).toBe('familiar')
    expect(quiz(withLevel('familiar'), [false, false], { total: 5, timedOut: true })).toBe('attempted')
  })
})

describe('review session end', () => {
  it('does not change levels', () => {
    const skills = withLevel('familiar')
    expect(endOf(skills, [{ correct: true }, { correct: true }], { mode: 'review' })).toBe(skills)
  })
})

describe('recomputeSkills', () => {
  function incremental(sessions: { session: SessionRecord; attempts: Attempt[] }[]): Record<string, SkillProgress> {
    let skills: Record<string, SkillProgress> = {}
    for (const { session, attempts } of sessions) {
      for (const a of attempts) skills = applyAttemptToSkills(skills, a)
      if (session.finishedAt !== null) skills = applySessionEnd(skills, session, attempts)
    }
    return skills
  }

  it('replays to the same result as applying rules as they happened', () => {
    const history = [
      sessionWith([{ correct: true }, { correct: true }, { correct: false, misconceptionId: 'm1' }], { start: 10_000 }),
      sessionWith([{ correct: true }, { correct: true }, { skillId: 'S2', correct: false, misconceptionId: 'm9' }], {
        mode: 'quiz',
        start: 20_000,
      }),
      sessionWith([{ correct: true, targetMisconception: 'm1' }], { mode: 'review', start: 30_000 }),
      sessionWith([{ skillId: 'S2', correct: true }, { skillId: 'S2', correct: true }], { start: 40_000 }),
    ]
    const expected = incremental(history)
    const shuffledAttempts = history.flatMap((h) => h.attempts).reverse()
    const sessions = history.map((h) => h.session).reverse()
    expect(recomputeSkills({ attempts: shuffledAttempts, sessions })).toEqual(expected)
    // practice 2/3 (no change) → quiz all correct (attempted → familiar) → review closes m1
    expect(expected.S1).toMatchObject({ level: 'familiar', openMisconceptions: [] })
    expect(expected.S2).toMatchObject({ level: 'proficient', openMisconceptions: ['m9'] })
  })

  it('ignores unfinished sessions for level rules', () => {
    const { session, attempts } = sessionWith([{ correct: true }, { correct: true }], { finished: false })
    expect(recomputeSkills({ attempts, sessions: [session] }).S1.level).toBe('attempted')
  })

  it('returns an empty map for a brand-new learner', () => {
    expect(recomputeSkills({ attempts: [], sessions: [] })).toEqual({})
  })
})

// ---------------------------------------------------------------------------
// Bonus question (Khan rule)
// ---------------------------------------------------------------------------

describe('bonus question', () => {
  const practice = (results: { skillId?: string; correct: boolean }[], bonusRedeemed: boolean, skills = withLevel('attempted')) =>
    endOf(skills, results, { bonusRedeemed })

  it('one miss redeemed by the bonus counts as 100 % → proficient', () => {
    const results = [{ correct: true }, { correct: false }, { correct: true }, { correct: true }]
    expect(practice(results, false).S1.level).toBe('familiar')
    expect(practice(results, true).S1.level).toBe('proficient')
  })

  it('works whether or not the (correct) bonus answer was recorded in the session', () => {
    const withBonusAttempt = [{ correct: true }, { correct: false }, { correct: true }, { correct: true }, { correct: true }]
    expect(practice(withBonusAttempt, true).S1.level).toBe('proficient')
  })

  it('is ignored with two or more misses, or with none', () => {
    const two = [{ correct: true }, { correct: false }, { correct: false }, { correct: true }]
    expect(practice(two, true).S1.level).toBe('attempted')
    const { session, attempts } = sessionWith([{ correct: true }, { correct: true }], { bonusRedeemed: true })
    expect(bonusApplies(session, attempts)).toBe(false)
  })

  it('only applies to practice sets', () => {
    const { session, attempts } = sessionWith([{ correct: true }, { correct: false }], { mode: 'quiz', bonusRedeemed: true })
    expect(bonusApplies(session, attempts)).toBe(false)
    // a split on a quiz keeps the level; with the bonus it would have counted as 2 of 2 (→ proficient)
    expect(applySessionEnd(withLevel('familiar'), session, attempts).S1.level).toBe('familiar')
  })

  it('erases the miss for the skill it belonged to; other skills are judged as usual', () => {
    const skills = { ...withLevel('attempted', 'S1'), ...withLevel('attempted', 'S2') }
    const next = practice(
      [
        { skillId: 'S1', correct: true },
        { skillId: 'S1', correct: true },
        { skillId: 'S2', correct: true },
        { skillId: 'S2', correct: false },
      ],
      true,
      skills,
    )
    expect(next.S1.level).toBe('proficient')
    expect(next.S2.level).toBe('proficient')
  })

  it('still needs at least two questions on the skill for proficient', () => {
    expect(practice([{ correct: false }], true).S1.level).toBe('familiar')
  })
})

describe('the bonus answer saved apart from the set (store.ts recordAttempt `bonus`)', () => {
  /**
   * A practice set (S1 asked three times, S2 once and missed) and its bonus question's answer, a
   * second S2: saved with the set's session id, not in its attemptIds, before the set ended.
   */
  function setWithBonus(bonusRight: boolean, opts: { bonusRedeemed?: boolean; start?: number } = {}) {
    const start = opts.start ?? 10_000
    const { session, attempts } = sessionWith([{ correct: true }, { skillId: 'S2', correct: false }, { correct: true }, { correct: true }], {
      bonusRedeemed: opts.bonusRedeemed ?? bonusRight,
      start,
    })
    session.finishedAt = start + 20
    const bonus = makeAttempt({ sessionId: session.id, skillId: 'S2', correct: bonusRight, ts: start + 10, seed: 7 })
    return { session, attempts, bonus }
  }

  it('joins its kind’s end-of-set tally when it redeemed the set: a kind asked once ends 2 of 2, proficient', () => {
    const { session, attempts, bonus } = setWithBonus(true)
    const skills = { ...withLevel('attempted', 'S1'), ...withLevel('attempted', 'S2') }
    const next = applySessionEnd(skills, session, attempts, [bonus])
    expect(next.S2.level).toBe('proficient')
    expect(next.S2.firstProficientAt).toBe(session.finishedAt)
    expect(isScheduled(next.S2)).toBe(true)
    expect(next.S1.level).toBe('proficient')
    // the set's own answers alone give S2 1 of 1: familiar
    expect(applySessionEnd(skills, session, attempts).S2.level).toBe('familiar')
    expect(endOfSessionAttempts(session, attempts, [bonus])).toEqual([...attempts, bonus])
  })

  it('never counts a missed one, so a missed bonus lowers nothing', () => {
    // S2 asked four times, one missed (3 of 4, familiar); counted, a missed bonus would make it 3 of 5 (60 %)
    const { session, attempts } = sessionWith([true, true, true, false].map((correct) => ({ skillId: 'S2', correct })))
    session.finishedAt = (session.finishedAt as number) + 10
    const missed = makeAttempt({ sessionId: session.id, skillId: 'S2', correct: false, ts: (session.finishedAt as number) - 5 })
    const skills = withLevel('attempted', 'S2')
    expect(applySessionEnd(skills, session, attempts, [missed])).toEqual(applySessionEnd(skills, session, attempts))
    expect(applySessionEnd(skills, session, attempts, [missed]).S2.level).toBe('familiar')
    // the same with the set marked redeemed (a page that says so wrongly): the missed answer still isn't counted
    const redeemed = { ...session, bonusRedeemed: true }
    expect(endOfSessionAttempts(redeemed, attempts, [missed])).toBe(attempts)
  })

  it('counts only for a redeemed set, only its own session’s answer, and only one given before the set ended', () => {
    const notRedeemed = setWithBonus(true, { bonusRedeemed: false })
    expect(endOfSessionAttempts(notRedeemed.session, notRedeemed.attempts, [notRedeemed.bonus])).toBe(notRedeemed.attempts)
    const { session, attempts, bonus } = setWithBonus(true)
    expect(endOfSessionAttempts(session, attempts, [{ ...bonus, sessionId: 'another-set' }])).toBe(attempts)
    expect(endOfSessionAttempts(session, attempts, [{ ...bonus, ts: (session.finishedAt as number) + 1 }])).toBe(attempts)
    // one of the set's own answers passed again is not counted twice
    expect(endOfSessionAttempts(session, attempts, [attempts[0]])).toBe(attempts)
  })

  it('replays as it is applied: recomputeSkills equals the incremental path, and the session lists the change', () => {
    const { session, attempts, bonus } = setWithBonus(true)
    let incremental: Record<string, SkillProgress> = {}
    for (const a of [...attempts, bonus]) incremental = applyAttemptToSkills(incremental, a)
    incremental = applySessionEnd(incremental, session, attempts, [bonus])
    const history = { attempts: [bonus, ...attempts], sessions: [session] }
    const replay = replayProgress(history)
    expect(replay.skills).toEqual(incremental)
    expect(replay.skills.S2).toMatchObject({ level: 'proficient', correct: 1, total: 2, firstProficientAt: session.finishedAt })
    expect(replay.changes.get(session.id)).toEqual([
      { skillId: 'S1', before: 'not-started', after: 'proficient' },
      { skillId: 'S2', before: 'not-started', after: 'proficient' },
    ])
    // the same set saved the old way (the bonus answer as its fifth answer) replays to the same skills
    const oldWay = { ...session, attemptIds: [...session.attemptIds, bonus.id], total: 5 }
    expect(recomputeSkills({ attempts: [...attempts, bonus], sessions: [oldWay] })).toEqual(replay.skills)
  })

  it('replays a missed bonus, or one given after the set ended, as the set’s own answers only', () => {
    const missed = setWithBonus(false)
    const own = recomputeSkills({ attempts: missed.attempts, sessions: [missed.session] })
    const withMissed = recomputeSkills({ attempts: [...missed.attempts, missed.bonus], sessions: [missed.session] })
    expect(withMissed.S2.level).toBe(own.S2.level)
    expect(withMissed.S1).toEqual(own.S1)

    const { session, attempts, bonus } = setWithBonus(true)
    const late = { ...bonus, ts: (session.finishedAt as number) + 1 }
    expect(recomputeSkills({ attempts: [...attempts, late], sessions: [session] }).S2.level).toBe('familiar')
  })
})

// ---------------------------------------------------------------------------
// Spaced review
// ---------------------------------------------------------------------------

describe('spaced review schedule', () => {
  const DAY = DAY_MS
  const scheduled = (level: MasteryLevel, stage: number, nextReviewAt: number, skillId = 'S1'): Record<string, SkillProgress> => ({
    [skillId]: { ...emptySkill(skillId), level, total: 1, reviewStage: stage, nextReviewAt, ...(level === 'proficient' || level === 'mastered' ? { firstProficientAt: 1 } : {}) },
  })
  /** Run one session (S1 answers) on `skills`; returns the new map, its S1 and the session's finishedAt. */
  function run(skills: Record<string, SkillProgress>, results: boolean[], opts: Parameters<typeof sessionWith>[1]) {
    const { session, attempts } = sessionWith(
      results.map((correct) => ({ correct })),
      opts,
    )
    const out = applySessionEnd(skills, session, attempts)
    return { out, sk: out.S1, at: session.finishedAt as number }
  }

  it('intervals are 1, 7 and 21 days; the stage is clamped', () => {
    expect(REVIEW_INTERVAL_DAYS).toEqual([1, 7, 21])
    expect(reviewDueAt(1, 0)).toBe(DAY)
    expect(reviewDueAt(2, 5)).toBe(5 + 7 * DAY)
    expect(reviewDueAt(3, 0)).toBe(21 * DAY)
    expect(reviewDueAt(9, 0)).toBe(21 * DAY)
    expect(reviewDueAt(0, 0)).toBe(DAY)
  })

  it('reaching proficient in practice schedules stage 1, one day after the set ends', () => {
    const { sk, at } = run(withLevel('attempted'), [true, true], { start: 10 * DAY })
    expect(sk).toMatchObject({ level: 'proficient', reviewStage: 1, nextReviewAt: at + DAY })
  })

  it('a bonus-redeemed set schedules like a perfect one', () => {
    const { sk, at } = run(withLevel('attempted'), [true, false, true], { start: 10 * DAY, bonusRedeemed: true })
    expect(sk).toMatchObject({ level: 'proficient', reviewStage: 1, nextReviewAt: at + DAY })
  })

  it('practice that only reaches familiar schedules nothing', () => {
    const { sk } = run(withLevel('attempted'), [true, true, true, false], { start: 10 * DAY })
    expect(sk.level).toBe('familiar')
    expect(isScheduled(sk)).toBe(false)
    expect(sk.reviewStage).toBeUndefined()
  })

  it('a complete all-correct quiz schedules the skill even below proficient', () => {
    const { sk, at } = run(withLevel('attempted'), [true, true], { mode: 'quiz', start: 10 * DAY })
    expect(sk).toMatchObject({ level: 'familiar', reviewStage: 1, nextReviewAt: at + DAY })
  })

  it('an incomplete quiz does not start a schedule', () => {
    const { sk } = run(withLevel('familiar'), [true, true], { mode: 'quiz', start: 10 * DAY, total: 5, timedOut: true })
    expect(isScheduled(sk)).toBe(false)
  })

  it('successful reviews when due step 1 → 2 → 3, then repeat every 21 days', () => {
    let skills = scheduled('proficient', 1, 11 * DAY)
    const steps: [number, number][] = []
    for (const start of [11 * DAY, 19 * DAY, 41 * DAY, 63 * DAY]) {
      const r = run(skills, [true, true], { mode: 'review', start })
      steps.push([r.sk.reviewStage ?? 0, (r.sk.nextReviewAt ?? 0) - r.at])
      expect(r.sk.level).toBe('proficient') // reviews never raise a level
      skills = r.out
    }
    expect(steps).toEqual([
      [2, 7 * DAY],
      [3, 21 * DAY],
      [3, 21 * DAY],
      [3, 21 * DAY],
    ])
  })

  it('a review before the skill is due changes nothing', () => {
    const skills = scheduled('proficient', 1, 20 * DAY)
    expect(run(skills, [true, true], { mode: 'review', start: 12 * DAY }).out).toBe(skills)
  })

  it('a wrong review answer resets to stage 1 and drops one level', () => {
    const { sk, at } = run(scheduled('mastered', 3, 5 * DAY), [true, false], { mode: 'review', start: 30 * DAY })
    expect(sk).toMatchObject({ level: 'proficient', reviewStage: 1, nextReviewAt: at + DAY })
  })

  it('also when the review was not due yet, but never below attempted', () => {
    const { sk, at } = run(scheduled('attempted', 2, 90 * DAY), [false], { mode: 'review', start: 30 * DAY })
    expect(sk).toMatchObject({ level: 'attempted', reviewStage: 1, nextReviewAt: at + DAY })
  })

  it('reviews on unscheduled skills keep their level and schedule nothing', () => {
    const skills = withLevel('familiar')
    expect(run(skills, [false, false], { mode: 'review', start: 30 * DAY }).out).toBe(skills)
  })

  it('a quiz miss on a scheduled skill resets it to stage 1 (a split keeps the level, all wrong drops it)', () => {
    const { sk, at } = run(scheduled('mastered', 2, 50 * DAY), [true, false], { mode: 'quiz', start: 30 * DAY })
    expect(sk).toMatchObject({ level: 'mastered', reviewStage: 1, nextReviewAt: at + DAY })
    const wrong = run(scheduled('mastered', 2, 50 * DAY), [false, false], { mode: 'quiz', start: 30 * DAY })
    expect(wrong.sk).toMatchObject({ level: 'proficient', reviewStage: 1, nextReviewAt: wrong.at + DAY })
  })

  it('a complete all-correct quiz counts as a review when due, and leaves the schedule alone when not', () => {
    const due = run(scheduled('proficient', 1, 20 * DAY), [true, true], { mode: 'quiz', start: 30 * DAY })
    expect(due.sk).toMatchObject({ level: 'mastered', reviewStage: 2, nextReviewAt: due.at + 7 * DAY })
    const early = run(scheduled('proficient', 1, 40 * DAY), [true, true], { mode: 'quiz', start: 30 * DAY })
    expect(early.sk).toMatchObject({ level: 'mastered', reviewStage: 1, nextReviewAt: 40 * DAY })
  })

  it('practice never moves an existing schedule, even when due', () => {
    const { sk } = run(scheduled('familiar', 2, 20 * DAY), [true, true], { start: 30 * DAY })
    expect(sk).toMatchObject({ level: 'proficient', reviewStage: 2, nextReviewAt: 20 * DAY })
  })

  it('a skill that drops below proficient stays on the schedule', () => {
    const { sk } = run(scheduled('familiar', 1, 20 * DAY), [false], { mode: 'quiz', start: 30 * DAY })
    expect(sk.level).toBe('attempted')
    expect(isScheduled(sk)).toBe(true)
  })

  it('answers between sessions keep the schedule', () => {
    const prev = scheduled('proficient', 2, 99).S1
    expect(applyAttempt(prev, makeAttempt({ correct: false }))).toMatchObject({ reviewStage: 2, nextReviewAt: 99 })
    expect(applyAttempt(emptySkill('S1'), makeAttempt()).reviewStage).toBeUndefined()
  })

  it('isReviewDue and needsSchedule', () => {
    const sk = scheduled('proficient', 1, 100).S1
    expect(isReviewDue(sk, 99)).toBe(false)
    expect(isReviewDue(sk, 100)).toBe(true)
    expect(isReviewDue(emptySkill('S1'), 1e15)).toBe(false)
    expect(needsSchedule(sk)).toBe(false)
    expect(needsSchedule(withLevel('proficient').S1)).toBe(true)
    expect(needsSchedule(withLevel('familiar').S1)).toBe(false)
  })

  it('recomputeSkills reproduces schedules, bonus redemptions and review outcomes from the history', () => {
    const history = [
      // day 1: practice with one miss, redeemed by the bonus → proficient, review due day 2
      sessionWith([{ correct: true }, { correct: false, misconceptionId: 'm1' }, { correct: true }], { start: 1 * DAY, bonusRedeemed: true }),
      // day 3: due review, all right → stage 2 (and the targeted retry closes m1)
      sessionWith([{ correct: true, targetMisconception: 'm1' }, { correct: true }], { mode: 'review', start: 3 * DAY }),
      // day 4: quiz on S2 all right → familiar and scheduled
      sessionWith([{ skillId: 'S2', correct: true }, { skillId: 'S2', correct: true }], { mode: 'quiz', start: 4 * DAY }),
      // day 12: S1 review (due on day 10), one wrong → familiar, back to stage 1
      sessionWith([{ correct: true }, { correct: false }], { mode: 'review', start: 12 * DAY }),
    ]
    let incremental: Record<string, SkillProgress> = {}
    for (const { session, attempts } of history) {
      for (const a of attempts) incremental = applyAttemptToSkills(incremental, a)
      incremental = applySessionEnd(incremental, session, attempts)
    }
    const replayed = recomputeSkills({ attempts: history.flatMap((h) => h.attempts).reverse(), sessions: history.map((h) => h.session).reverse() })
    expect(replayed).toEqual(incremental)
    expect(replayed.S1).toMatchObject({
      level: 'familiar',
      reviewStage: 1,
      nextReviewAt: (history[3].session.finishedAt as number) + DAY,
      openMisconceptions: [],
    })
    expect(replayed.S2).toMatchObject({ level: 'familiar', reviewStage: 1, nextReviewAt: (history[2].session.finishedAt as number) + DAY })
  })
})
