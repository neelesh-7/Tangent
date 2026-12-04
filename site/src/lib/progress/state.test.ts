import { describe, expect, it } from 'vitest'
import { dayKey } from './dates'
import { makeAttempt, makeSession, makeState, sessionWith } from './fixtures'
import { mergeProgress } from './merge'
import { DAY_MS, applyAttemptToSkills, applySessionEnd, emptySkill, recomputeSkills, replayProgress } from './mastery'
import { coerceMarks, compactSnapshots, createEmptyProgress, foldHistory, normalizeProgress, withFirstVisit, type History } from './state'
import { MAX_ATTEMPTS, type Attempt, type SessionRecord, type SkillProgress } from './types'

/** Applies sessions in order the way the store does (answers, then the end), returning the history and the live skills. */
function play(list: { session: SessionRecord; attempts: Attempt[] }[]): { history: History; skills: Record<string, SkillProgress> } {
  let skills: Record<string, SkillProgress> = {}
  const attempts: Attempt[] = []
  const sessions: SessionRecord[] = []
  for (const { session, attempts: own } of list) {
    for (const a of own) skills = applyAttemptToSkills(skills, a)
    skills = applySessionEnd(skills, session, own)
    attempts.push(...own)
    sessions.push(session)
  }
  return { history: { attempts, sessions }, skills }
}

describe('foldHistory (the attempt cap)', () => {
  it('returns the same history under the cap', () => {
    const h: History = { attempts: [makeAttempt(), makeAttempt()], sessions: [] }
    expect(foldHistory(h, 5)).toBe(h)
  })

  it('folds the oldest answers into a baseline instead of forgetting them: replays still agree with the store', () => {
    // skill A: practice 2/2 → proficient, then a timed test 1/1 → mastered
    const early = [
      sessionWith([{ skillId: 'A', correct: true }, { skillId: 'A', correct: true }], { start: 1_000 }),
      sessionWith([{ skillId: 'A', correct: true }], { mode: 'unit-test', variant: 'timed', start: 2_000 }),
    ]
    // then lots of correct practice on other skills…
    const filler = Array.from({ length: 40 }, (_, k) =>
      sessionWith(
        Array.from({ length: 10 }, () => ({ skillId: `B${k % 5}`, correct: true })),
        { start: 10_000 + k * 1_000 },
      ),
    )
    // …and a unit test with A wrong
    const last = sessionWith([{ skillId: 'A', correct: false }], { mode: 'unit-test', variant: 'timed', start: 100_000 })
    const { history, skills } = play([...early, ...filler, last])
    expect(skills.A.level).toBe('proficient')

    const folded = foldHistory(history, 300)
    expect(folded.attempts.length).toBeLessThanOrEqual(300)
    expect(folded.baseline).toBeDefined()
    expect(folded.attempts.some((a) => a.skillId === 'A' && a.correct)).toBe(false) // A's early answers are gone…
    expect(recomputeSkills(folded)).toEqual(skills) // …but every level is the same
    const changes = replayProgress(folded).changes.get(last.session.id)
    expect(changes).toEqual([{ skillId: 'A', before: 'mastered', after: 'proficient' }])
    // a merge (sign-in on another device) agrees too
    const state = makeState({ ...folded, skills })
    const merged = mergeProgress(state, JSON.parse(JSON.stringify(state)))
    expect(merged.skills).toEqual(skills)
    expect(merged.baseline).toEqual(folded.baseline)
  })

  it('never cuts through a finished session, and keeps old wrong answers while there is room', () => {
    const a = sessionWith([{ correct: false, misconceptionId: 'm1' }, { correct: true }], { start: 1_000 })
    const b = sessionWith([{ skillId: 'S2', correct: true }, { skillId: 'S2', correct: true }], { start: 2_000 })
    const c = sessionWith([{ skillId: 'S3', correct: true }], { start: 3_000 })
    const { history, skills } = play([a, b, c])
    const folded = foldHistory(history, 4)
    // the 3 oldest answers would end inside `b`: the cut moves to the end of `b`, so all of `b` is folded
    expect(folded.baseline?.at).toBe(b.session.finishedAt)
    expect(folded.attempts.some((x) => x.sessionId === b.session.id)).toBe(false)
    // the wrong answer of `a` stays for the mistakes log; replays skip it
    expect(folded.attempts.map((x) => x.id)).toEqual([a.attempts[0].id, c.attempts[0].id])
    expect(recomputeSkills(folded)).toEqual(skills)
  })

  it('keeps the ends of folded sets for the weekly streak, whatever their score', () => {
    const a = sessionWith([{ skillId: 'A', correct: false }, { skillId: 'A', correct: false }], { start: 1_000 })
    const b = sessionWith([{ skillId: 'B', correct: true }, { skillId: 'B', correct: true }, { skillId: 'B', correct: true }], { start: 9_000 })
    const folded = foldHistory(play([a, b]).history, 4)
    expect(folded.baseline?.ups).toContain(a.session.finishedAt)
  })

  it('normalizeProgress folds an over-sized import the same way', () => {
    const list = Array.from({ length: MAX_ATTEMPTS + 10 }, (_, i) => makeAttempt({ id: `a${String(i).padStart(5, '0')}`, ts: 1_000 + i, correct: i % 2 === 0 }))
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), attempts: list })
    expect(out?.attempts.length).toBeLessThanOrEqual(MAX_ATTEMPTS)
    expect(out?.baseline?.at).toBeGreaterThan(0)
    expect(out?.skills.S1.total).toBe(MAX_ATTEMPTS + 10)
  })
})

describe('compactSnapshots', () => {
  it('slims correct attempts beyond the newest `keep`, never wrong ones', () => {
    const list = [makeAttempt({ id: 'old', correct: true }), makeAttempt({ id: 'wrong', correct: false }), makeAttempt({ id: 'new', correct: true })]
    const out = compactSnapshots(list, 1)
    expect(out[0].stemSnapshot).toBe('')
    expect(out[0].parts[0].promptSnapshot).toBe('')
    expect(out[1]).toBe(list[1])
    expect(out[2]).toBe(list[2])
    expect(compactSnapshots(out, 1)).toBe(out)
  })
})

describe('normalizeProgress', () => {
  it('rejects things that are not progress', () => {
    expect(normalizeProgress(null)).toBeNull()
    expect(normalizeProgress('x')).toBeNull()
    expect(normalizeProgress({ schemaVersion: 2, deviceId: 'd' })).toBeNull()
    expect(normalizeProgress({ schemaVersion: 1, deviceId: '' })).toBeNull()
  })

  it('round-trips a valid state', () => {
    const h = sessionWith([{ correct: true }, { correct: false, misconceptionId: 'm1' }])
    const s = makeState({ attempts: h.attempts, sessions: [h.session], skills: recomputeSkills({ attempts: h.attempts, sessions: [h.session] }) })
    expect(normalizeProgress(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })

  it('fills missing collections and drops bad records', () => {
    const good = makeAttempt({ id: 'good' })
    const out = normalizeProgress({
      schemaVersion: 1,
      deviceId: 'd',
      attempts: [good, { id: 'bad' }, good, 7],
      sessions: [makeSession({ id: 's1' }), { id: 's2', mode: 'Not a mode!', startedAt: 1 }, { id: 's3', mode: 7, startedAt: 1 }],
      videos: { L1: { maxWatchedSec: 5, durationSec: 10 }, L2: 'x' },
    })
    expect(out?.attempts.map((a) => a.id)).toEqual(['good'])
    expect(out?.sessions.map((x) => x.id)).toEqual(['s1'])
    expect(Object.keys(out?.videos ?? {})).toEqual(['L1'])
    // nothing played backs the saved 5 s (videoRule.ts)
    expect(out?.videos.L1).toMatchObject({ lessonId: 'L1', maxWatchedSec: 0, watchedSec: 0, completed: false })
  })

  it('keeps a saved “watched” only when the time played backs it up (videoRule.ts)', () => {
    const v = (maxWatchedSec: number, watchedSec: number, completed = true, durationSec = 600) => ({ maxWatchedSec, watchedSec, lastPositionSec: 600, durationSec, completed, updatedAt: 1_000 })
    const out = normalizeProgress({
      ...createEmptyProgress('d', 0),
      // seeked to the end and let it finish (the rule before Nov 2026); watched it; watched it at 2x; never marked
      videos: { A: v(600, 4), B: v(560, 610), C: v(600, 300), D: v(600, 4, false) },
    })
    expect(out?.videos.A).toMatchObject({ completed: false, maxWatchedSec: 8, watchedSec: 4, lastPositionSec: 600 })
    expect(out?.videos.B).toMatchObject({ completed: true, maxWatchedSec: 560 })
    expect(out?.videos.C).toMatchObject({ completed: true, maxWatchedSec: 600 })
    // not marked watched, its furthest point reached by seeking: what 4 s of playing covers, as for A
    expect(out?.videos.D).toMatchObject({ completed: false, maxWatchedSec: 8 })
    // the record keeps exactly the synced fields; saved before Dec 2026, it gets the day of its last update
    expect(Object.keys(out?.videos.A ?? {}).sort()).toEqual(['completed', 'days', 'durationSec', 'lastPositionSec', 'lessonId', 'maxWatchedSec', 'updatedAt', 'watchedSec'])
    expect(out?.videos.A.days).toEqual({ [dayKey(1_000)]: { at: 1_000, sec: 4, total: true } })
  })

  it('keeps a lesson finished at 2x before its video was replaced by a longer one, and is a fixed point', () => {
    const v = (maxWatchedSec: number, watchedSec: number, completed: boolean, durationSec: number) => ({ maxWatchedSec, watchedSec, lastPositionSec: 10, durationSec, completed, updatedAt: 1_000 })
    const out = normalizeProgress({
      ...createEmptyProgress('d', 0),
      videos: {
        // finished the 600 s video at 2x, then one report on the 720 s replacement (store.ts)
        R: v(610, 305, true, 720),
        // 500 of the 600 s video at 2x, then the rest of the 720 s replacement: finished by the parts played (store.ts)
        S: v(620, 310, true, 720),
        // numbers that meet the rule count as watched even when the flag was not saved
        M: v(600, 300, false, 600),
        // past the length: brought back to it
        P: v(130, 200, false, 120),
      },
    })
    expect(out?.videos.R).toMatchObject({ completed: true, maxWatchedSec: 610, watchedSec: 305, durationSec: 720 })
    expect(out?.videos.S).toMatchObject({ completed: true, maxWatchedSec: 620, watchedSec: 310, durationSec: 720 })
    expect(out?.videos.M).toMatchObject({ completed: true, maxWatchedSec: 600 })
    expect(out?.videos.P).toMatchObject({ completed: true, maxWatchedSec: 120 })
    expect(normalizeProgress(JSON.parse(JSON.stringify(out)))).toEqual(out)
  })

  it('recomputes skills when the stored copy is unusable', () => {
    const a = makeAttempt({ correct: false, misconceptionId: 'm1' })
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), attempts: [a], skills: { S1: { level: 'wizard' } } })
    expect(out?.skills).toEqual(recomputeSkills({ attempts: [a], sessions: [] }))
  })

  it('recomputes skills when an attempt has no skill record', () => {
    const a = makeAttempt()
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), attempts: [a], skills: {} })
    expect(out?.skills.S1.total).toBe(1)
  })

  it('round-trips quiz marks, bonus redemptions and review schedules', () => {
    const quiz = sessionWith([{ correct: true }, { correct: true }], {
      mode: 'quiz',
      start: 1_000,
      marks: { earned: 5, possible: 6, byCategory: { KU: { earned: 2, possible: 3 }, TH: { earned: 3, possible: 3 } } },
    })
    const practice = sessionWith([{ correct: true }, { correct: false }, { correct: true }], { start: 2_000, bonusRedeemed: true })
    const attempts = [...quiz.attempts, ...practice.attempts]
    const sessions = [quiz.session, practice.session]
    const s = makeState({ attempts, sessions, skills: recomputeSkills({ attempts, sessions }) })
    expect(s.skills.S1.reviewStage).toBe(1)
    const out = normalizeProgress(JSON.parse(JSON.stringify(s)))
    expect(out).toEqual(s)
    expect(out?.sessions[0].marks?.byCategory.KU).toEqual({ earned: 2, possible: 3 })
    expect(out?.sessions[1].bonusRedeemed).toBe(true)
  })

  it('round-trips unit tests, the exam and challenges: scope, variant, timed out and marks by part', () => {
    const test = sessionWith([{ correct: true }], {
      mode: 'unit-test',
      variant: 'timed',
      scope: { kind: 'unit', id: 'mcv4u.u1' },
      timedOut: true,
      start: 1_000,
      marks: { earned: 3, possible: 4, byCategory: { APP: { earned: 3, possible: 4 } } },
    })
    const exam = sessionWith([{ skillId: 'S2', correct: false }], {
      mode: 'exam',
      scope: { kind: 'course', id: 'mcv4u' },
      start: 2_000,
      marks: { earned: 1, possible: 5, byCategory: {}, byPart: { u1: { earned: 1, possible: 3 }, u2: { earned: 0, possible: 2 } } },
    })
    const ch = sessionWith([{ correct: true }, { correct: true }], { mode: 'challenge', scope: { kind: 'course', id: 'mcv4u' }, start: 3_000 })
    const skill = sessionWith([{ correct: true }], { scope: { kind: 'skill', id: 'S1' }, start: 4_000 })
    const h = [test, exam, ch, skill]
    const attempts = h.flatMap((x) => x.attempts)
    const sessions = h.map((x) => x.session)
    const s = makeState({ attempts, sessions, skills: recomputeSkills({ attempts, sessions }) })
    const out = normalizeProgress(JSON.parse(JSON.stringify(s)))
    expect(out).toEqual(s)
    expect(out?.sessions.map((x) => x.mode)).toEqual(['unit-test', 'exam', 'challenge', 'practice'])
    expect(out?.sessions[0]).toMatchObject({ variant: 'timed', timedOut: true, scope: { kind: 'unit', id: 'mcv4u.u1' } })
    expect(out?.sessions[1].marks?.byPart).toEqual({ u1: { earned: 1, possible: 3 }, u2: { earned: 0, possible: 2 } })
    expect(out?.sessions[3].scope).toEqual({ kind: 'skill', id: 'S1' })
  })

  it('drops malformed scopes, variants and parts', () => {
    const out = normalizeProgress({
      ...createEmptyProgress('d', 0),
      sessions: [
        { ...makeSession({ id: 'a', mode: 'exam' }), scope: { kind: 'planet', id: 'x' }, variant: 'mini', marks: { earned: 1, possible: 2, byCategory: {}, byPart: { p: { earned: 1, possible: 0 }, '': { earned: 1, possible: 1 } } } },
        { ...makeSession({ id: 'b', mode: 'unit-test' }), scope: { kind: 'unit', id: '' } },
      ],
    })
    expect(out?.sessions[0].scope).toBeUndefined()
    expect(out?.sessions[0].variant).toBeUndefined()
    expect(out?.sessions[0].marks).toEqual({ earned: 1, possible: 2, byCategory: {} })
    expect(out?.sessions[1].scope).toBeUndefined()
  })

  it('drops malformed marks, bonus flags and schedules', () => {
    const out = normalizeProgress({
      ...createEmptyProgress('d', 0),
      sessions: [
        { ...makeSession({ id: 'q1', mode: 'quiz' }), marks: { earned: 'x', possible: 5 }, bonusRedeemed: 'yes' },
        { ...makeSession({ id: 'q2', mode: 'quiz' }), marks: { earned: 9, possible: 4, byCategory: { KU: { earned: -1, possible: 2 }, XX: { earned: 1, possible: 1 } } } },
      ],
      skills: {
        S1: { ...emptySkill('S1'), level: 'familiar', reviewStage: 7, nextReviewAt: 5 },
        S2: { ...emptySkill('S2'), level: 'familiar', reviewStage: 2 },
      },
    })
    expect(out?.sessions[0].marks).toBeUndefined()
    expect(out?.sessions[0].bonusRedeemed).toBeUndefined()
    expect(out?.sessions[1].marks).toEqual({ earned: 4, possible: 4, byCategory: { KU: { earned: 0, possible: 2 } } })
    expect(out?.skills.S1.reviewStage).toBeUndefined()
    expect(out?.skills.S2.reviewStage).toBeUndefined()
    expect(coerceMarks(null)).toBeNull()
  })

  it('drops records with impossible times, so a bad import can neither crash a page nor pin the clock', () => {
    const now = Date.UTC(2026, 10, 5)
    const far = 1e16
    const ok = makeAttempt({ id: 'ok', ts: now - 1_000 })
    const out = normalizeProgress(
      {
        ...createEmptyProgress('d', 0),
        updatedAt: far,
        attempts: [ok, makeAttempt({ id: 'future', ts: far }), makeAttempt({ id: 'neg', ts: -far })],
        sessions: [makeSession({ id: 'late', startedAt: far }), makeSession({ id: 'done-late', startedAt: now - 5, finishedAt: far }), makeSession({ id: 'fine', startedAt: now - 5 })],
        videos: { L1: { maxWatchedSec: 5, durationSec: 10, updatedAt: far } },
        skills: { S1: { ...emptySkill('S1'), level: 'attempted', total: 1, lastSeen: far } },
      },
      now,
    )
    expect(out?.attempts.map((a) => a.id)).toEqual(['ok'])
    expect(out?.sessions.map((x) => x.id)).toEqual(['fine'])
    expect(out?.videos.L1.updatedAt).toBe(0)
    expect(out?.updatedAt).toBe(0)
    // the stored skill had an impossible time, so skills were rebuilt from the answers
    expect(out?.skills.S1.lastSeen).toBe(ok.ts)
  })

  it('drops ids that are Object.prototype names (they would break plain-object lookups)', () => {
    const out = normalizeProgress({
      ...createEmptyProgress('d', 0),
      attempts: [makeAttempt({ id: 'a1', skillId: 'constructor' }), makeAttempt({ id: 'a2', skillId: 'toString' }), makeAttempt({ id: 'a3', skillId: '__proto__' }), makeAttempt({ id: 'a4' })],
      videos: JSON.parse('{"__proto__": {"maxWatchedSec": 1}, "constructor": {"maxWatchedSec": 1}, "L1": {"maxWatchedSec": 1}}'),
      skills: JSON.parse('{"__proto__": {"level": "attempted"}}'),
    })
    expect(out?.attempts.map((a) => a.id)).toEqual(['a4'])
    expect(Object.keys(out?.videos ?? {})).toEqual(['L1'])
    expect(Object.getPrototypeOf(out?.skills)).toBe(Object.prototype)
    expect(Object.keys(out?.skills ?? {})).toEqual(['S1'])
  })

  it('caps sessions and the answer ids one session may list', () => {
    const many = Array.from({ length: 2_100 }, (_, i) => makeSession({ id: `s${i}`, startedAt: 1_000 + i, finishedAt: 2_000 + i, attemptIds: [`x${i}`], total: 1 }))
    const huge = makeSession({ id: 'huge', startedAt: 5, attemptIds: Array.from({ length: 2_000 }, (_, i) => `y${i}`) })
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), sessions: [...many, huge] })
    expect(out?.sessions.length).toBeLessThanOrEqual(2_000)
    expect(out?.sessions.find((x) => x.id === 'huge')?.attemptIds.length ?? 0).toBeLessThanOrEqual(500)
    // the newest sessions are the ones kept
    expect(out?.sessions.some((x) => x.id === 's2099')).toBe(true)
  })

  it('rebuilds skills saved before review schedules existed', () => {
    const h = sessionWith([{ correct: true }, { correct: true }], { start: 5_000 })
    const legacy = { ...emptySkill('S1'), level: 'proficient' as const, correct: 2, total: 2, streak: 2, lastSeen: 5_002 }
    const out = normalizeProgress({ ...createEmptyProgress('d', 0), attempts: h.attempts, sessions: [h.session], skills: { S1: legacy } })
    expect(out?.skills.S1).toMatchObject({ level: 'proficient', reviewStage: 1, nextReviewAt: (h.session.finishedAt as number) + DAY_MS })
  })
})

describe('the days a video was played on, and the first visit (Days active from the first visit)', () => {
  const NOW = new Date(2026, 11, 1, 12).getTime()
  const apr1 = new Date(2026, 3, 1, 16).getTime()
  const apr4 = new Date(2026, 3, 4, 9).getTime()
  const video = (over: Record<string, unknown>) => ({ maxWatchedSec: 200, watchedSec: 200, lastPositionSec: 200, durationSec: 600, completed: false, updatedAt: apr4, ...over })

  it('keeps every valid day, drops junk ones, and gives a record saved before Dec 2026 its last day', () => {
    const out = normalizeProgress(
      {
        ...createEmptyProgress('d', 0),
        videos: {
          A: video({ days: { '2026-04-01': { at: apr1, sec: 120 }, '2026-04-04': { at: apr4, sec: 80 } } }),
          B: video({
            days: {
              '2026-04-04': { at: apr4, sec: 200 },
              'not-a-day': { at: apr4, sec: 5 },
              '2026-04-05': { at: NOW + 3 * 86_400_000, sec: 5 }, // stamped in the future
              '2026-04-06': { at: apr4, sec: 0 }, // nothing played
              '2026-04-07': { at: 'x', sec: 5 },
              // an own "__proto__" key, as JSON from the server or a file can carry
              ...JSON.parse(`{"__proto__": {"at": ${apr4}, "sec": 5}}`),
            },
          }),
          Old: video({}),
          Opened: video({ maxWatchedSec: 0, watchedSec: 0 }),
        },
      },
      NOW,
    )
    expect(out?.videos.A.days).toEqual({ '2026-04-01': { at: apr1, sec: 120 }, '2026-04-04': { at: apr4, sec: 80 } })
    expect(out?.videos.B.days).toEqual({ '2026-04-04': { at: apr4, sec: 200 } })
    // saved before days were kept: its last update's day, with all of its time played as a running total
    expect(out?.videos.Old.days).toEqual({ [dayKey(apr4)]: { at: apr4, sec: 200, total: true } })
    // opened, never played: no days at all
    expect(out?.videos.Opened).not.toHaveProperty('days')
    // loading it again changes nothing
    expect(normalizeProgress(JSON.parse(JSON.stringify(out)), NOW)).toEqual(out)
  })

  it('keeps the first visit synced with the progress, and drops one that is junk or in the future', () => {
    const at = new Date(2026, 1, 10, 9).getTime()
    expect(normalizeProgress({ ...createEmptyProgress('d', 0), firstVisit: at }, NOW)?.firstVisit).toBe(at)
    for (const bad of ['x', -5, 0, NOW + 3 * 86_400_000, Number.NaN]) {
      expect(normalizeProgress({ ...createEmptyProgress('d', 0), firstVisit: bad }, NOW)).not.toHaveProperty('firstVisit')
    }
  })

  it('withFirstVisit keeps the earlier of the two, and the same object when nothing changes', () => {
    const s = { ...createEmptyProgress('d', 0), firstVisit: 5_000 }
    expect(withFirstVisit(s, 9_000)).toBe(s)
    expect(withFirstVisit(s, null)).toBe(s)
    expect(withFirstVisit(s, 2_000).firstVisit).toBe(2_000)
    const none = createEmptyProgress('d', 0)
    expect(withFirstVisit(none, 7_000).firstVisit).toBe(7_000)
    expect(withFirstVisit(none, 0)).toBe(none)
  })
})
