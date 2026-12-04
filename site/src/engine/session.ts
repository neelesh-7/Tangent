/**
 * Session builders: practice sets, sectioned (Ontario-style) test layouts and
 * the personalised review set (see "Sessions" in docs/ARCHITECTURE.md). Unit
 * tests and the course exam live in ./assessments.ts and reuse the helpers
 * exported here. All refs get fresh
 * seeds; pass `{ rng }` to make a build deterministic (tests, previews).
 * No builder asks a held-back skill (a lesson's heldBackSkills: see ./heldBack.ts).
 */
import { getLesson, getSkill } from '../content/index'
import type { Lesson, SetItem } from '../content/types'
import type { Attempt, MasteryLevel, ProgressState, SkillProgress } from '../lib/progress/types'
import type { ProblemRef } from './api'
import { tryGenerateProblem } from './generate'
import { isAskableSkill, reviewDueSkills } from './heldBack'
import { createRng, randomSeed } from './rng'
import type { AchievementCategory, Difficulty, Problem, Rng } from './types'

export interface BuildOptions {
  /** source of seeds and shuffles; defaults to crypto randomness */
  rng?: Rng
}

export type SeedSource = () => number

export function seedSource(rng: Rng | undefined): SeedSource {
  return rng ? () => rng.int(0, 0xffff_ffff) : randomSeed
}

export const clampDifficulty = (d: number): Difficulty => (d <= 1 ? 1 : d >= 3 ? 3 : 2)

/** Spread `count` problems over difficulties 1→3: 4 → [1, 1, 2, 3], 3 → [1, 2, 3], 1 → [1]. */
export function rampDifficulties(count: number): Difficulty[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => clampDifficulty(1 + Math.floor((i * 3) / count)))
}

const fingerprint = (p: Problem): string => `${p.stem}\u0000${p.parts.map((part) => part.prompt).join('\u0000')}`

/** The function a problem is about (skills put it in `meta.f`), so one session doesn't reuse it across skills. */
const functionOf = (p: Problem): string | undefined => (typeof p.meta?.f === 'string' && p.meta.f !== '' ? p.meta.f : undefined)

/**
 * Picks seeds so that no two problems in one session look identical
 * (small parameter spaces can repeat by chance) and, when skills say which
 * function a problem is about (`meta.f`), no function is used twice.
 */
export class RefFactory {
  private readonly seen = new Set<string>()
  private readonly seenF = new Set<string>()
  private readonly seeds: SeedSource

  constructor(seeds: SeedSource) {
    this.seeds = seeds
  }

  make(skillId: string, difficulty: Difficulty, targetMisconception?: string): ProblemRef {
    return this.makeWithProblem(skillId, difficulty, targetMisconception).ref
  }

  /** Like make(), plus the generated problem (null if the generator failed). */
  makeWithProblem(skillId: string, difficulty: Difficulty, targetMisconception?: string): { ref: ProblemRef; problem: Problem | null } {
    let ref = this.ref(skillId, difficulty, targetMisconception)
    let problem: Problem | null = null
    for (let attempt = 0; attempt < 8; attempt++) {
      problem = tryGenerateProblem(ref)
      if (!problem) return { ref, problem }
      const f = functionOf(problem)
      if (!this.seen.has(fingerprint(problem)) && (f === undefined || !this.seenF.has(f))) {
        this.remember(problem)
        return { ref, problem }
      }
      ref = this.ref(skillId, difficulty, targetMisconception)
    }
    problem = tryGenerateProblem(ref)
    if (problem) this.remember(problem)
    return { ref, problem }
  }

  private remember(problem: Problem): void {
    this.seen.add(fingerprint(problem))
    const f = functionOf(problem)
    if (f !== undefined) this.seenF.add(f)
  }

  private ref(skillId: string, difficulty: Difficulty, targetMisconception?: string): ProblemRef {
    const ref: ProblemRef = { skillId, seed: this.seeds(), difficulty }
    if (targetMisconception) ref.targetMisconception = targetMisconception
    return ref
  }
}

/**
 * Items the set may ask: the skill exists (a missing one would crash the player) and no lesson
 * holds it back (its video doesn't teach it yet). Others are skipped.
 */
const knownItems = (items: readonly SetItem[]): SetItem[] => items.filter((it) => it.count > 0 && isAskableSkill(it.skillId))

interface Slot {
  item: number
  skillId: string
  difficulty: Difficulty
}

function slotsFor(items: readonly SetItem[]): Slot[] {
  return items.flatMap((it, item) => {
    const ds = it.difficulty ? Array.from({ length: it.count }, () => it.difficulty as Difficulty) : rampDifficulties(it.count)
    return ds.map((difficulty) => ({ item, skillId: it.skillId, difficulty }))
  })
}

/** Ascending difficulty; within a difficulty, round-robin over the items so skills interleave. */
function orderSlots(slots: readonly Slot[]): Slot[] {
  const out: Slot[] = []
  for (const d of [1, 2, 3] as const) {
    const queues = new Map<number, Slot[]>()
    for (const s of slots) if (s.difficulty === d) queues.set(s.item, [...(queues.get(s.item) ?? []), s])
    const order = [...queues.keys()].sort((a, b) => a - b)
    let remaining = true
    while (remaining) {
      remaining = false
      for (const item of order) {
        const next = queues.get(item)?.shift()
        if (next) {
          out.push(next)
          remaining = true
        }
      }
    }
  }
  return out
}

const DEFAULT_EST_SECONDS = 90

/** Estimated minutes for a list of refs (sum of each problem's estSeconds / 60). */
export function estimateMinutes(refs: readonly ProblemRef[]): number {
  const seconds = refs.reduce((sum, ref) => sum + (tryGenerateProblem(ref)?.estSeconds ?? DEFAULT_EST_SECONDS), 0)
  return seconds / 60
}

export function estSecondsFor(skillId: string, difficulty: Difficulty): number {
  return tryGenerateProblem({ skillId, seed: 1, difficulty })?.estSeconds ?? DEFAULT_EST_SECONDS
}

/** Nudge the authored counts so the set lands within 80–125 % of the target length. */
function fitToTarget(slots: Slot[], items: readonly SetItem[], targetMinutes: number): Slot[] {
  if (!(targetMinutes > 0) || slots.length === 0) return slots
  const target = targetMinutes * 60
  const cost = new Map<string, number>()
  const secondsOf = (s: Slot): number => {
    const key = `${s.skillId}|${s.difficulty}`
    let v = cost.get(key)
    if (v === undefined) {
      v = estSecondsFor(s.skillId, s.difficulty)
      cost.set(key, v)
    }
    return v
  }
  const out = [...slots]
  let total = out.reduce((sum, s) => sum + secondsOf(s), 0)
  // Top up with medium/hard questions, cycling through the items.
  let added = 0
  while (total < 0.8 * target && added < slots.length) {
    const item = added % items.length
    const it = items[item] as SetItem
    const slot: Slot = { item, skillId: it.skillId, difficulty: it.difficulty ?? (added % 2 === 0 ? 2 : 3) }
    out.push(slot)
    total += secondsOf(slot)
    added++
  }
  // Trim from the most-represented item, keeping at least one per item.
  while (total > 1.25 * target) {
    const counts = new Map<number, number>()
    for (const s of out) counts.set(s.item, (counts.get(s.item) ?? 0) + 1)
    let victim = -1
    let most = 1
    for (const [item, n] of counts) if (n > most) [victim, most] = [item, n]
    if (victim === -1) break
    const idx = out.map((s) => s.item).lastIndexOf(victim)
    total -= secondsOf(out[idx] as Slot)
    out.splice(idx, 1)
  }
  return out
}

/** ~20-minute practice set: easy → hard, skills interleaved, fresh seeds. */
export function buildPracticeSet(lesson: Lesson, opts: BuildOptions = {}): ProblemRef[] {
  const spec = lesson.practice
  if (!spec) return []
  const items = knownItems(spec.items)
  const slots = orderSlots(fitToTarget(slotsFor(items), items, spec.targetMinutes))
  const factory = new RefFactory(seedSource(opts.rng))
  return slots.map((s) => factory.make(s.skillId, s.difficulty))
}

/**
 * Random order with no two problems of the same skill back to back (whenever
 * that is possible): each next skill is drawn weighted by how many it has left,
 * except a skill that must go now to stay spreadable.
 */
export function shuffleSpread<T extends { skillId: string }>(items: readonly T[], rng: Rng): T[] {
  const queues = new Map<string, T[]>()
  for (const item of rng.shuffle(items)) queues.set(item.skillId, [...(queues.get(item.skillId) ?? []), item])
  const out: T[] = []
  let prev: string | undefined
  while (out.length < items.length) {
    const left = items.length - out.length
    const open = [...queues.entries()].filter(([, q]) => q.length > 0)
    const fresh = open.filter(([skillId]) => skillId !== prev)
    const candidates = fresh.length > 0 ? fresh : open
    let chosen = candidates.find(([, q]) => q.length > Math.floor(left / 2))
    if (!chosen) {
      let r = rng.next() * candidates.reduce((sum, [, q]) => sum + q.length, 0)
      chosen = candidates.find(([, q]) => (r -= q.length) < 0) ?? candidates[candidates.length - 1]
    }
    const [skillId, queue] = chosen as [string, T[]]
    out.push(queue.shift() as T)
    prev = skillId
  }
  return out
}

/**
 * Ontario test sections in the order they appear on a test (Growing Success
 * achievement chart): Knowledge/Understanding, Application, Thinking, Communication.
 */
export const QUIZ_SECTION_ORDER: readonly AchievementCategory[] = ['KU', 'APP', 'TH', 'COM']

/** The quiz section a problem belongs to; uncategorised items count as Knowledge/Understanding. */
export function quizSectionOf(problem: Pick<Problem, 'category'> | null | undefined): AchievementCategory {
  const c = problem?.category
  return c === 'APP' || c === 'TH' || c === 'COM' ? c : 'KU'
}

/** One line of a sectioned test: a skill at a difficulty, optionally aimed at a misconception. */
export interface TestSlot {
  skillId: string
  difficulty: Difficulty
  targetMisconception?: string
}

/**
 * Builds refs for the given slots (fresh seeds, no two identical stems, no
 * function reused across skills) and lays them out like an Ontario test:
 * sections K/U → Application → Thinking → Communication (by each generated
 * problem's `category`; uncategorised items go into K/U), random order inside
 * a section with the same skill never twice in a row when that can be avoided.
 * Slots whose skill is unknown or held back are skipped.
 */
export function buildSectionedTest(slots: readonly TestSlot[], opts: BuildOptions = {}): ProblemRef[] {
  const rng = opts.rng ?? createRng(randomSeed())
  const factory = new RefFactory(seedSource(rng))
  const sections = new Map<AchievementCategory, ProblemRef[]>()
  for (const s of slots) {
    if (!isAskableSkill(s.skillId)) continue
    const { ref, problem } = factory.makeWithProblem(s.skillId, s.difficulty, s.targetMisconception)
    const section = quizSectionOf(problem)
    sections.set(section, [...(sections.get(section) ?? []), ref])
  }
  return QUIZ_SECTION_ORDER.flatMap((section) => shuffleSpread(sections.get(section) ?? [], rng))
}

/** Expands authored set items into test slots (a fixed difficulty, or an easy → hard ramp). */
export function slotsFromItems(items: readonly SetItem[]): TestSlot[] {
  return slotsFor(knownItems(items)).map(({ skillId, difficulty }) => ({ skillId, difficulty }))
}

// ---------------------------------------------------------------------------
// Personalised review
// ---------------------------------------------------------------------------

export interface ReviewOptions extends BuildOptions {
  /** only review this lesson's skills */
  lessonId?: string
  /** cap on the number of problems (default 10) */
  max?: number
  /** "now" in ms (defaults to Date.now()); mistakes fade with a 3-day half-life */
  now?: number
  /**
   * 'due': a spaced review only (the "Review due" card) — every slot goes to
   * skills whose review is due, even when there are open mistakes. Falls back
   * to the normal set when nothing is due.
   */
  focus?: 'due'
}

/**
 * Why a review problem is in the set: `mistake` = driven by the learner's
 * recent wrong answers / open misconceptions; `due` = spaced review of a skill
 * whose `nextReviewAt` has passed; `weak` = nothing is wrong or due, so the
 * weakest skills get another look.
 */
export type ReviewReason = 'mistake' | 'due' | 'weak'

/** A review problem plus why it was chosen (UI labels: "From your mistakes" / "Due for review"). */
export interface ReviewRef extends ProblemRef {
  reason: ReviewReason
}

/** Problems per due skill in a spaced review (Khan's Mastery Challenges ask 2 per skill). */
export const DUE_PER_SKILL = 2

const DAY_MS = 86_400_000
export const REVIEW_HALF_LIFE_DAYS = 3

const MASTERY_WEIGHT: Record<MasteryLevel, number> = {
  'not-started': 1,
  attempted: 1,
  familiar: 0.8,
  proficient: 0.55,
  mastered: 0.35,
}

const MASTERY_RANK: Record<MasteryLevel, number> = { 'not-started': 0, attempted: 1, familiar: 2, proficient: 3, mastered: 4 }

interface SkillStats {
  skillId: string
  /** oldest first */
  attempts: Attempt[]
  level: MasteryLevel
  wrongWeight: number
  correctWeight: number
  /** recency-weighted frequency of each misconception in wrong attempts */
  miscWeight: Map<string, number>
  /** open misconceptions that still exist in the skill, most pressing first */
  open: string[]
  streak: number
  score: number
}

const decay = (ageMs: number): number => 0.5 ** (Math.max(0, ageMs) / DAY_MS / REVIEW_HALF_LIFE_DAYS)

function attemptMisconceptions(a: Attempt): string[] {
  const ids = a.parts.map((p) => p.misconceptionId).filter((m): m is string => typeof m === 'string' && m !== '')
  return [...new Set(ids)]
}

/** Per-skill stats over the attempts in scope; skills review may not ask (unknown or held back) are left out. */
function collectStats(progress: ProgressState, scope: (a: Attempt) => boolean, now: number): SkillStats[] {
  const bySkill = new Map<string, Attempt[]>()
  for (const a of progress.attempts) {
    if (!scope(a) || !isAskableSkill(a.skillId)) continue
    bySkill.set(a.skillId, [...(bySkill.get(a.skillId) ?? []), a])
  }
  const stats: SkillStats[] = []
  for (const [skillId, list] of bySkill) {
    const skill = getSkill(skillId)
    if (!skill) continue
    const valid = new Set(skill.misconceptionIds)
    const attempts = [...list].sort((a, b) => a.ts - b.ts)
    const sp: SkillProgress | undefined = progress.skills[skillId]
    let wrongWeight = 0
    let correctWeight = 0
    const miscWeight = new Map<string, number>()
    for (const a of attempts) {
      const w = decay(now - a.ts)
      if (a.correct) correctWeight += w
      else {
        wrongWeight += w
        for (const m of attemptMisconceptions(a)) if (valid.has(m)) miscWeight.set(m, (miscWeight.get(m) ?? 0) + w)
      }
    }
    const totals = sp?.misconceptions ?? {}
    const open = [...new Set(sp?.openMisconceptions ?? [])]
      .filter((m) => valid.has(m))
      .sort((a, b) => (miscWeight.get(b) ?? 0) - (miscWeight.get(a) ?? 0) || (totals[b] ?? 0) - (totals[a] ?? 0))
    const level: MasteryLevel = sp?.level ?? 'attempted'
    const errorRate = wrongWeight + correctWeight > 0 ? wrongWeight / (wrongWeight + correctWeight) : 0
    const openWeight = open.reduce((sum, m) => sum + 0.5 + (miscWeight.get(m) ?? 0) + 0.25 * Math.min(totals[m] ?? 0, 4), 0)
    const streak = sp?.streak ?? trailingStreak(attempts)
    let score = MASTERY_WEIGHT[level] * (wrongWeight * (0.5 + errorRate) + 0.75 * openWeight)
    if (streak >= 3 && open.length === 0) score *= 0.5 // recently fixed: lower priority
    stats.push({ skillId, attempts, level, wrongWeight, correctWeight, miscWeight, open, streak, score })
  }
  return stats
}

function trailingStreak(attempts: readonly Attempt[]): number {
  let n = 0
  for (let i = attempts.length - 1; i >= 0 && (attempts[i] as Attempt).correct; i--) n++
  return n
}

/** Misconceptions to aim at, in round-robin order: open ones first, else recent ones. */
function targetsFor(s: SkillStats): string[] {
  if (s.open.length > 0) return s.open
  return [...s.miscWeight.entries()]
    .filter(([, w]) => w >= 0.1)
    .sort((a, b) => b[1] - a[1])
    .map(([m]) => m)
}

/**
 * Difficulty to review at: the difficulty of the latest relevant mistake,
 * one lower if they've missed that difficulty twice since last getting it right.
 */
function reviewDifficulty(s: SkillStats, target: string | undefined): { base: Difficulty; start: Difficulty } {
  const wrong = s.attempts.filter((a) => !a.correct)
  const relevant = (target ? wrong.filter((a) => attemptMisconceptions(a).includes(target)) : []).at(-1) ?? wrong.at(-1)
  const base = clampDifficulty(relevant?.difficulty ?? s.attempts.at(-1)?.difficulty ?? 1)
  const lastCorrectTs = s.attempts.filter((a) => a.correct && a.difficulty >= base).at(-1)?.ts ?? -Infinity
  const failures = wrong.filter((a) => a.difficulty === base && a.ts > lastCorrectTs).length
  return { base, start: failures >= 2 ? clampDifficulty(base - 1) : base }
}

/** Allocate `total` slots: one each in score order, then proportional to score (D'Hondt), capped per skill. */
function allocate(scores: readonly { score: number; cap: number }[], total: number): number[] {
  const alloc = scores.map(() => 0)
  let left = total
  for (let i = 0; i < scores.length && left > 0; i++) {
    alloc[i] = 1
    left--
  }
  while (left > 0) {
    let best = -1
    let bestValue = -Infinity
    scores.forEach((s, i) => {
      const a = alloc[i] as number
      if (a === 0 || a >= s.cap) return
      const value = s.score / (a + 1)
      if (value > bestValue) [best, bestValue] = [i, value]
    })
    if (best === -1) break
    alloc[best] = (alloc[best] as number) + 1
    left--
  }
  return alloc
}

/** Interleave per-skill lists: one from each (in priority order), then the next round. */
function interleave<T>(lists: readonly T[][], limit: number): T[] {
  const out: T[] = []
  for (let round = 0; out.length < limit; round++) {
    let progressed = false
    for (const list of lists) {
      const item = list[round]
      if (item !== undefined && out.length < limit) {
        out.push(item)
        progressed = true
      }
    }
    if (!progressed) break
  }
  return out
}

/** Difficulty for a spaced-review question: where they last succeeded (else where they last were). */
function dueDifficulty(attempts: readonly Attempt[]): Difficulty {
  const last = attempts.filter((a) => a.correct).at(-1) ?? attempts.at(-1)
  return clampDifficulty(last?.difficulty ?? 2)
}

/**
 * Personalised review from the learner's own mistakes: skills weighted by
 * recent wrong answers (3-day half-life), open misconceptions and low mastery;
 * spread across skills; each problem targets one of the skill's misconceptions
 * (round robin); difficulty matches the mistake (one lower after repeated misses,
 * climbing back for the last problem). When that leaves room under `max`, skills
 * due for spaced review (`reviewDueSkills`) fill it, DUE_PER_SKILL each, most overdue
 * first. Falls back to the lowest-mastery skills when nothing is wrong or due;
 * returns [] only when there is nothing in scope at all. Every ref says why it
 * was chosen (`reason`); mistake-driven refs come first. Held-back skills (a
 * lesson's heldBackSkills, ./heldBack.ts) are never asked: old answers on them
 * stay in the history but count for nothing here, mistakes, due or weakest.
 */
export function buildReviewSet(progress: ProgressState, opts: ReviewOptions = {}): ReviewRef[] {
  const max = Math.floor(opts.max ?? 10)
  if (!(max > 0)) return []
  const now = opts.now ?? Date.now()
  const lessonId = opts.lessonId
  const lessonSkills = lessonId ? new Set(getLesson(lessonId)?.lesson.skills ?? []) : null
  const inLesson = (skillId: string, attemptLesson: string | null | undefined): boolean =>
    !lessonId || attemptLesson === lessonId || (lessonSkills?.has(skillId) ?? false) || getSkill(skillId)?.lessonId === lessonId
  const scope = (a: Attempt): boolean => inLesson(a.skillId, a.lessonId)
  const stats = collectStats(progress, scope, now)
  const due = reviewDueSkills(progress, now).filter((d) => inLesson(d.skillId, d.lessonId))
  if (stats.length === 0 && due.length === 0) return []

  const factory = new RefFactory(seedSource(opts.rng))
  const tag = (reason: ReviewReason) => (ref: ProblemRef): ReviewRef => ({ ...ref, reason })

  const dueFocus = opts.focus === 'due' && due.length > 0
  // 1. From your mistakes (skipped for a due-only review).
  const perSkillCap = Math.max(2, Math.ceil(max * 0.6))
  const chosen = dueFocus ? [] : stats.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.skillId.localeCompare(b.skillId))
  const demand = chosen.map((s) => Math.min(perSkillCap, Math.max(2, 1 + s.open.length + Math.ceil(Math.min(s.wrongWeight, 4)))))
  const mistakes = refsFor(chosen, demand, Math.min(max, demand.reduce((a, b) => a + b, 0)), factory).map(tag('mistake'))

  // 2. Due for spaced review, in the room the mistakes leave.
  const taken = new Set(chosen.map((s) => s.skillId))
  const statsBySkill = new Map(stats.map((s) => [s.skillId, s]))
  const dueSkillIds = [...new Set(due.map((d) => d.skillId))].filter((id) => !taken.has(id))
  const room = max - mistakes.length
  const dueAlloc = dueSkillIds.map(() => 0)
  for (let k = 0, left = room; k < DUE_PER_SKILL && left > 0; k++) {
    for (let i = 0; i < dueSkillIds.length && left > 0; i++) {
      dueAlloc[i] = (dueAlloc[i] as number) + 1
      left--
    }
  }
  const dueLists = dueSkillIds.map((skillId, i) => {
    const difficulty = dueDifficulty(statsBySkill.get(skillId)?.attempts ?? [])
    return Array.from({ length: dueAlloc[i] as number }, () => factory.make(skillId, difficulty)).map(tag('due'))
  })
  const dueRefs = interleave(dueLists, Math.max(0, room))

  if (mistakes.length > 0 || dueRefs.length > 0) return [...mistakes, ...dueRefs]

  // 3. Nothing wrong or due lately: revisit the weakest skills.
  const accuracy = (s: SkillStats) => s.correctWeight / Math.max(1e-9, s.correctWeight + s.wrongWeight)
  const weakest = [...stats]
    .sort((a, b) => MASTERY_RANK[a.level] - MASTERY_RANK[b.level] || accuracy(a) - accuracy(b) || (a.attempts.at(-1)?.ts ?? 0) - (b.attempts.at(-1)?.ts ?? 0))
    .slice(0, 3)
    .map((s, rank) => ({ ...s, score: 1 / (rank + 1) }))
  const weakDemand = weakest.map(() => 2)
  return refsFor(weakest, weakDemand, Math.min(max, weakDemand.reduce((a, b) => a + b, 0)), factory).map(tag('weak'))
}

/** Allocates `total` problems over the chosen skills and builds them, skills interleaved (highest priority first). */
function refsFor(chosen: readonly SkillStats[], demand: readonly number[], total: number, factory: RefFactory): ProblemRef[] {
  if (chosen.length === 0 || total <= 0) return []
  const alloc = allocate(
    chosen.map((s, i) => ({ score: s.score, cap: demand[i] as number })),
    total,
  )
  const perSkill: ProblemRef[][] = chosen.map((s, i) => {
    const n = alloc[i] as number
    const targets = targetsFor(s)
    const refs: ProblemRef[] = []
    for (let k = 0; k < n; k++) {
      const target = targets.length > 0 ? targets[k % targets.length] : undefined
      const { base, start } = reviewDifficulty(s, target)
      // After an easier warm-up, the skill's last problem climbs back to where they slipped.
      const difficulty = start < base && n > 1 && k === n - 1 ? base : start
      refs.push(factory.make(s.skillId, difficulty, target))
    }
    return refs.sort((a, b) => a.difficulty - b.difficulty)
  })
  return interleave(perSkill, total)
}
