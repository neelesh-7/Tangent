/**
 * Ontario-test conventions for unit tests, the exam and worksheets: achievement-chart
 * sections, bracketed marks, partial marks and the provincial levels
 * (Growing Success: R < 50, Level 1 50–59, Level 2 60–69, Level 3 70–79,
 * Level 4 80–100; Level 3 is the provincial standard).
 */
import type { AchievementCategory, Problem, ProblemResult } from '../../engine/types'
import type { CategoryMarks, QuizMarks } from '../../lib/progress/types'

/** Section order on an Ontario test (matches buildSectionedTest in src/engine/session.ts). */
export const SECTION_ORDER: readonly AchievementCategory[] = ['KU', 'APP', 'TH', 'COM']

export const CATEGORY_LABEL: Record<AchievementCategory, string> = {
  KU: 'Knowledge/Understanding',
  APP: 'Application',
  TH: 'Thinking',
  COM: 'Communication',
}

/** Abbreviations used on Ontario tests ("K/U", "A", "T", "C"). */
export const CATEGORY_SHORT: Record<AchievementCategory, string> = { KU: 'K/U', APP: 'App', TH: 'Thinking', COM: 'Comm' }

/** Header instructions students recognise from Ontario tests. */
export const TEST_INSTRUCTIONS = 'Show all work on paper. Give exact answers.'

/** The section a problem belongs to; uncategorised items count as Knowledge/Understanding. */
export function sectionOf(problem: Pick<Problem, 'category'>): AchievementCategory {
  const c = problem.category
  return c === 'APP' || c === 'TH' || c === 'COM' ? c : 'KU'
}

/** Marks an item is worth: `problem.marks`, else one per part. */
export function itemMarks(problem: Pick<Problem, 'marks' | 'parts'>): number {
  const m = problem.marks
  if (typeof m === 'number' && Number.isFinite(m) && m >= 1) return Math.round(m)
  return Math.max(1, problem.parts.length)
}

/**
 * Marks earned on one item: full marks only when every part is right;
 * otherwise proportional to the parts right, rounded down to whole marks.
 */
export function awardedMarks(problem: Pick<Problem, 'marks' | 'parts'>, result: ProblemResult | null | undefined): number {
  const possible = itemMarks(problem)
  if (!result) return 0
  if (result.correct) return possible
  const parts = Math.max(1, problem.parts.length)
  const right = problem.parts.filter((p) => result.parts.find((r) => r.partId === p.id)?.correct).length
  return Math.max(0, Math.min(possible - 1, Math.floor((possible * right) / parts)))
}

/** Overall and per-category marks for a finished test (problems and results in test order). */
export function computeQuizMarks(problems: readonly Pick<Problem, 'marks' | 'parts' | 'category'>[], results: readonly (ProblemResult | null | undefined)[]): QuizMarks {
  const byCategory: Partial<Record<AchievementCategory, CategoryMarks>> = {}
  let earned = 0
  let possible = 0
  problems.forEach((problem, i) => {
    const cat = sectionOf(problem)
    const p = itemMarks(problem)
    const e = awardedMarks(problem, results[i])
    const row = byCategory[cat] ?? { earned: 0, possible: 0 }
    row.earned += e
    row.possible += p
    byCategory[cat] = row
    earned += e
    possible += p
  })
  // keep the section order in the stored object
  const ordered: Partial<Record<AchievementCategory, CategoryMarks>> = {}
  for (const c of SECTION_ORDER) if (byCategory[c]) ordered[c] = byCategory[c]
  return { earned, possible, byCategory: ordered }
}

/** Whole-number percentage (what the learner sees, so the level always matches it). */
export function marksPercent(earned: number, possible: number): number {
  return possible > 0 ? Math.round((earned / possible) * 100) : 0
}

export type OntarioLevelCode = 'R' | '1' | '2' | '3' | '4'

export interface OntarioLevel {
  code: OntarioLevelCode
  /** "Level 3" or "R" */
  label: string
  /** "70–79%" */
  range: string
  /** one line for the results screen */
  explanation: string
  tone: 'success' | 'brand' | 'accent' | 'warning' | 'danger'
}

const LEVELS: Record<OntarioLevelCode, Omit<OntarioLevel, 'code'>> = {
  '4': { label: 'Level 4', range: '80–100%', explanation: 'Level 4 (80–100%) is above the provincial standard, Level 3.', tone: 'success' },
  '3': { label: 'Level 3', range: '70–79%', explanation: 'Level 3 (70–79%) is the provincial standard.', tone: 'brand' },
  '2': { label: 'Level 2', range: '60–69%', explanation: 'Level 2 (60–69%) is just below the provincial standard, Level 3 (70–79%).', tone: 'accent' },
  '1': { label: 'Level 1', range: '50–59%', explanation: 'Level 1 (50–59%) is below the provincial standard, Level 3 (70–79%).', tone: 'warning' },
  R: { label: 'R', range: 'below 50%', explanation: 'R (below 50%) means more work is needed to reach Level 1. Level 3 is the provincial standard.', tone: 'danger' },
}

/** Ontario achievement level for a whole percentage. */
export function ontarioLevel(pct: number): OntarioLevel {
  const code: OntarioLevelCode = pct >= 80 ? '4' : pct >= 70 ? '3' : pct >= 60 ? '2' : pct >= 50 ? '1' : 'R'
  return { code, ...LEVELS[code] }
}

export interface Section {
  category: AchievementCategory
  /** indices into the item list, in order */
  indices: number[]
  marks: number
}

/** Item indices grouped by section, sections in SECTION_ORDER (test/worksheet items are already in that order). */
export function groupSections(problems: readonly Pick<Problem, 'marks' | 'parts' | 'category'>[]): Section[] {
  const by = new Map<AchievementCategory, Section>()
  problems.forEach((p, i) => {
    const category = sectionOf(p)
    const s = by.get(category) ?? { category, indices: [], marks: 0 }
    s.indices.push(i)
    s.marks += itemMarks(p)
    by.set(category, s)
  })
  return SECTION_ORDER.flatMap((c) => {
    const s = by.get(c)
    return s ? [s] : []
  })
}

/** Stable sort into section order (keeps the given order inside each section). */
export function sortBySection<T>(items: readonly T[], problemOf: (item: T) => Pick<Problem, 'category'>): T[] {
  const rank = (item: T) => SECTION_ORDER.indexOf(sectionOf(problemOf(item)))
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.i - b.i)
    .map((x) => x.item)
}

/** "Knowledge/Understanding 7 · Application 5 · Thinking 4 · Communication 4" */
export function sectionBreakdown(sections: readonly Section[]): string {
  return sections.map((s) => `${CATEGORY_LABEL[s.category]} ${s.marks}`).join(' · ')
}

export function marksLabel(n: number): string {
  return `${n} mark${n === 1 ? '' : 's'}`
}
