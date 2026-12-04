/**
 * Turns a progress change into anonymous counts: the difference between the state before and after
 * one of this tab's own changes (store.ts subscribeChanges, source 'local'). Pure: no storage, no
 * clock, no network.
 *
 * Only what the contract allows leaves here: metric, a lesson, unit, course, skill or misconception
 * id, a bucket and a count. Never the device id, a session or attempt id, an answer, a time stamp
 * or any text.
 *
 * - Sync merges ('replace') and other tabs' writes ('external') send nothing: they only move the
 *   baseline, so nothing is counted twice.
 * - A reset ('reset') clears the progress marks (marks.ts clearProgressMarks).
 */
import {
  MODE,
  cleanTuple,
  metricSpec,
  scoreBand,
  type Area,
  type StatsTuple,
} from './contract'
import { clearProgressMarks, gate, type GateContext, type Marks } from './marks'
import { levelRank } from '../progress/mastery'
import { isBlankAttempt, sessionScorePct } from '../progress/selectors'
import type { ChangeSource } from '../progress/store'
import type { Attempt, ProgressState, SessionRecord, VideoProgress } from '../progress/types'

/** Which ids exist on the site (published lessons, units, courses, skills); counts naming others are dropped. */
export interface KnownIds {
  lesson(id: string): boolean
  unit(id: string): boolean
  course(id: string): boolean
  skill(id: string): boolean
  /** the unit a lesson sits in (not parsed from the id: a lesson can sit in another unit) */
  unitOfLesson(id: string): string | undefined
}

/** True when the tuple is well formed (contract) and every id in its key is known (when `known` is given). */
export function keepTuple(t: StatsTuple, known?: KnownIds): boolean {
  const clean = cleanTuple(t)
  if (!clean) return false
  if (!known) return true
  const spec = metricSpec(t[0])
  const key = t[1]
  const before = (k: string) => k.slice(0, k.lastIndexOf(':'))
  switch (spec?.key) {
    case 'lesson':
      return known.lesson(key)
    case 'unit':
      return known.unit(key)
    case 'course':
      return known.course(key)
    case 'skill':
      return known.skill(key)
    case 'mistake':
      return known.skill(key.slice(0, key.indexOf(':')))
    case 'reviewKey':
      return key === 'mixed' || known.lesson(key)
    case 'lessonOrUnit':
      return known.lesson(key) || known.unit(key)
    case 'unitCat':
      return known.unit(before(key))
    case 'courseCat':
      return known.course(before(key))
    default:
      return true
  }
}

/** The area and key a session is counted under, or null (legacy quizzes, missing scope). */
export function sessionArea(s: Pick<SessionRecord, 'mode' | 'lessonId' | 'scope' | 'variant'>): { area: Area; key: string } | null {
  switch (s.mode) {
    case 'practice':
      if (s.scope?.kind === 'skill') return { area: 'skill', key: s.scope.id }
      return s.lessonId ? { area: 'practice', key: s.lessonId } : null
    case 'review':
      return { area: 'review', key: s.lessonId ?? 'mixed' }
    case 'challenge':
      return s.scope?.kind === 'course' ? { area: 'challenge', key: s.scope.id } : null
    case 'unit-test':
      return s.scope?.kind === 'unit' ? { area: s.variant === 'untimed' ? 'utest' : 'test', key: s.scope.id } : null
    case 'exam':
      return s.scope?.kind === 'course' ? { area: 'exam', key: s.scope.id } : null
    default:
      return null
  }
}

const TIMED: readonly Area[] = ['test', 'exam']
const MAX_VIDEO_SEC = 1800
const MAX_ANSWER_SEC = 600

/** The answered share as 0, 25, 50, 75 or 100 (rounded down). */
export function quarterOf(answered: number, total: number): number {
  if (!(total > 0) || !(answered > 0)) return 0
  return Math.min(100, Math.floor((answered / total) * 4) * 25)
}

/** The band of the whole-number percentage the learner was shown (marksPercent and ontarioLevel round). */
const pctBand = (earned: number, possible: number) => scoreBand(Math.round((earned / possible) * 100))

/** The attempts `next` added after `prev`'s newest one (attempts are appended, newest last). */
function newAttempts(prev: ProgressState, next: ProgressState): Attempt[] {
  if (next.attempts === prev.attempts) return []
  const last = prev.attempts.at(-1)
  if (!last) return next.attempts.slice(-50)
  for (let i = next.attempts.length - 1; i >= 0; i--) {
    if (next.attempts[i].id === last.id) return next.attempts.slice(i + 1)
  }
  return next.attempts.filter((a) => a.ts > last.ts)
}

/** How much of the video was played, in tenths (0, 10 ... 100; finished is at least 90), or -1 when nothing was played. */
function decileOf(v: VideoProgress | undefined): number {
  if (!v || !(v.durationSec > 0) || !(v.watchedSec > 0 || v.maxWatchedSec > 0)) return -1
  const ratio = Math.min(1, v.maxWatchedSec / v.durationSec)
  return Math.min(100, Math.max(v.completed ? 90 : 0, Math.floor(ratio * 10 + 1e-9) * 10))
}

/**
 * Only what this change added: a record from before counting began is the baseline (no backfill),
 * so replaying part of an old video counts the seconds and "played", not the old furthest point
 * or finish.
 */
function videoEvents(lessonId: string, v: VideoProgress, p: VideoProgress | undefined, known: KnownIds | undefined, out: StatsTuple[]): void {
  const decile = decileOf(v)
  if (decile > decileOf(p)) out.push(['video.reach', lessonId, decile, 1])
  if (v.watchedSec > (p?.watchedSec ?? 0)) {
    out.push(['journey', '', 3, 1])
    const unit = known?.unitOfLesson(lessonId)
    if (unit) out.push(['unit.reach', unit, 1, 1])
  }
  if (v.completed && p?.completed !== true) out.push(['journey', '', 4, 1])
  let sec = Math.floor(v.watchedSec) - Math.floor(p?.watchedSec ?? 0)
  while (sec >= 1) {
    const n = Math.min(MAX_VIDEO_SEC, sec)
    out.push(['video.sec', lessonId, 0, n])
    sec -= n
  }
}

function startEvents(area: Area, key: string, known: KnownIds | undefined, out: StatsTuple[]): void {
  out.push([`${area}.start`, key, 0, 1], [`${area}.reach`, key, 0, 1])
  if (area === 'practice') {
    out.push(['journey', '', 5, 1])
    const unit = known?.unitOfLesson(key)
    if (unit) out.push(['unit.reach', unit, 2, 1])
  } else if (area === 'test' || area === 'utest') {
    out.push(['journey', '', 7, 1], ['unit.reach', key, 4, 1])
  } else if (area === 'exam') {
    out.push(['journey', '', 9, 1])
  }
}

function finishEvents(s: SessionRecord, area: Area, key: string, next: ProgressState, known: KnownIds | undefined, out: StatsTuple[]): void {
  const pct = sessionScorePct(s)
  if (pct !== null) out.push([`${area}.done`, key, scoreBand(pct), 1])
  if (!TIMED.includes(area)) out.push([`${area}.reach`, key, 100, 1])
  if (area === 'practice') {
    out.push(['journey', '', 6, 1])
    const unit = known?.unitOfLesson(key)
    if (unit) out.push(['unit.reach', unit, 3, 1])
    if (s.bonusRedeemed === true) out.push(['bonus', key, 0, 1])
  } else if (area === 'test' || area === 'utest') {
    out.push(['journey', '', 8, 1], ['unit.reach', key, 5, 1])
  } else if (area === 'exam') {
    out.push(['journey', '', 10, 1])
  }
  if (!TIMED.includes(area)) return

  // timed unit tests and the exam: how much was answered, the clock, the marks by category and part
  const ids = new Set(s.attemptIds)
  const answered = next.attempts.filter((a) => ids.has(a.id) && !isBlankAttempt(a)).length
  out.push([`${area}.answered`, key, quarterOf(answered, Math.max(s.total, s.attemptIds.length)), 1])
  if (s.timedOut === true) out.push([`${area}.timeout`, key, 0, 1])
  const marks = s.marks
  if (!marks) return
  for (const [cat, m] of Object.entries(marks.byCategory)) {
    if (m && m.possible > 0) out.push([`${area}.cat`, `${key}:${cat}`, pctBand(m.earned, m.possible), 1])
  }
  if (area === 'exam' && marks.byPart) {
    for (const [part, m] of Object.entries(marks.byPart)) {
      if (m && m.possible > 0) out.push(['exam.part', part, pctBand(m.earned, m.possible), 1])
    }
  }
}

function attemptEvents(a: Attempt, area: Area, out: StatsTuple[]): void {
  const mode = MODE[area]
  out.push(['answer', a.skillId, mode * 100 + a.difficulty * 10 + (a.correct ? 1 : 0), 1])
  const sec = Math.min(MAX_ANSWER_SEC, Math.round(a.timeSec))
  if (sec >= 1) out.push(['answer.sec', a.skillId, mode, sec])
  if (a.usedHint === true) out.push(['hint', a.skillId, 0, 1])
  if (isBlankAttempt(a)) out.push(['blank', a.skillId, mode, 1])
  for (const part of a.parts) {
    if (!part.correct && part.misconceptionId) out.push(['mistake', `${a.skillId}:${part.misconceptionId}`, 0, 1])
  }
}

const AREA_OF_MODE: Partial<Record<Attempt['mode'], Area>> = {
  practice: 'practice',
  review: 'review',
  challenge: 'challenge',
  'unit-test': 'test',
  exam: 'exam',
}

/**
 * The candidate counts for one local change, before the marks (marks.ts gate) drop what was already
 * sent. With `known`, counts naming an id the site doesn't publish are dropped.
 */
export function progressEvents(prev: ProgressState, next: ProgressState, known?: KnownIds): StatsTuple[] {
  const out: StatsTuple[] = []

  // videos: only the lessons whose record changed (the store keeps the others' objects)
  if (next.videos !== prev.videos) {
    for (const [lessonId, v] of Object.entries(next.videos)) {
      const p = prev.videos[lessonId]
      if (p !== v) videoEvents(lessonId, v, p, known, out)
    }
  }

  // sessions: started, answered k, finished
  const sessionById = new Map(next.sessions.map((s) => [s.id, s]))
  if (next.sessions !== prev.sessions) {
    const before = new Map(prev.sessions.map((s) => [s.id, s]))
    for (const s of next.sessions) {
      const p = before.get(s.id)
      if (p === s) continue
      const at = sessionArea(s)
      if (!at) continue
      const { area, key } = at
      if (!p && s.finishedAt === null) startEvents(area, key, known, out)
      if (!TIMED.includes(area) && s.attemptIds.length > (p?.attemptIds.length ?? 0)) {
        out.push([`${area}.reach`, key, Math.min(99, s.attemptIds.length), 1])
      }
      if (s.finishedAt !== null && (p === undefined || p.finishedAt === null)) finishEvents(s, area, key, next, known, out)
    }
  }

  // answers (first tries only: the runners record only the first check of a question)
  for (const a of newAttempts(prev, next)) {
    const session = sessionById.get(a.sessionId)
    const area = session ? sessionArea(session)?.area : AREA_OF_MODE[a.mode]
    if (area) attemptEvents(a, area, out)
  }

  // mastery: a skill reaching familiar (2), proficient (3) or mastered (4)
  if (next.skills !== prev.skills) {
    for (const [skillId, sk] of Object.entries(next.skills)) {
      const p = prev.skills[skillId]
      if (p === sk) continue
      const rank = levelRank(sk.level)
      if (rank >= 2 && rank > (p ? levelRank(p.level) : 0)) out.push(['mastery', skillId, rank, 1])
    }
  }

  return out.filter((t) => keepTuple(t, known))
}

/**
 * What to send for a change from `source`, and the marks after it. 'local' changes are counted;
 * 'replace' (a sync merge) and 'external' (another tab) send nothing; 'reset' sends nothing and
 * clears the progress marks.
 */
export function observe(
  source: ChangeSource,
  prev: ProgressState,
  next: ProgressState,
  marks: Marks,
  ctx: GateContext & { known?: KnownIds },
): { send: StatsTuple[]; marks: Marks; changed: boolean } {
  if (source === 'reset') return { send: [], marks: clearProgressMarks(marks), changed: true }
  if (source !== 'local') return { send: [], marks, changed: false }
  return gate(marks, progressEvents(prev, next, ctx.known), ctx)
}
