/**
 * How the precomputed unit test and exam plans (assessmentFacts.ts) are made and recognized: the
 * key of what each plan was made from, planning them with the real engine, and the text of
 * assessmentFacts.generated.ts. Used by the site (the keys), by scripts/assessment-facts.ts (which
 * writes the file) and by the tests (which fail when the file is stale). It never reads the
 * generated file, so the script still runs when that file is out of date.
 *
 * A plan (engine/assessments.ts planAssessment) depends only on the skills it covers (each ready
 * lesson's known skills, in order, each skill once), the target time and, for a unit test, the
 * authored extras. That is the key. A lesson with no practice (one published from the admin
 * dashboard) covers no skill, so it changes no plan: only the lesson list and the "partly
 * recorded" flag, which the site works out from the content as it renders.
 */
import { examBlueprint, readyLessonsOf, unitTestBlueprint } from '../engine/assessments'
import { getSkill } from './index'
import type { Course, Unit } from './types'

/** A unit test's plan in numbers: what the cards and rows show. */
export interface UnitTestFact {
  /** the key of what it was planned from (unitTestKey) */
  key: string
  questions: number
  /** the time limit */
  minutes: number
  marks: number
}

/** The course exam's plan in numbers, with each part's (a part is a unit with questions on it, in unit order). */
export interface ExamFact extends UnitTestFact {
  parts: { id: string; questions: number; marks: number }[]
}

export interface AssessmentFacts {
  /** by unit id */
  unitTests: Record<string, UnitTestFact>
  /** by course id */
  exams: Record<string, ExamFact>
}

/** The command that rewrites assessmentFacts.generated.ts (from the repo root). */
export const REGENERATE_FACTS = 'cd site && npx tsx scripts/assessment-facts.ts'

/** A short, stable hash of a string (cyrb53: 53 bits, as base 36). */
function hash(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/**
 * The skills a test of these units covers, as the engine lists them (coverage in
 * engine/assessments.ts): every known skill of every ready lesson, in unit, lesson and skill
 * order, each skill once, with its lesson and unit.
 */
export function coveredSkills(units: readonly Unit[]): [skillId: string, lessonId: string, unitId: string][] {
  const out: [string, string, string][] = []
  const seen = new Set<string>()
  for (const unit of units) {
    for (const lesson of readyLessonsOf(unit)) {
      for (const skillId of lesson.skills) {
        if (seen.has(skillId) || !getSkill(skillId)) continue
        seen.add(skillId)
        out.push([skillId, lesson.id, unit.id])
      }
    }
  }
  return out
}

/** What a unit's test is planned from (its skills, target time and authored extras), as a short key. */
export function unitTestKey(unit: Unit): string {
  return hash(JSON.stringify(['unit-test', unit.test?.targetMinutes ?? null, unit.test?.extraItems ?? [], coveredSkills([unit])]))
}

/** What a course's exam is planned from (its skills, in their units, and target time), as a short key. */
export function examKey(course: Course): string {
  return hash(JSON.stringify(['exam', course.exam?.targetMinutes ?? null, coveredSkills(course.units)]))
}

/**
 * Every unit test and course exam of these courses, planned now by the engine. A unit with no
 * skill to cover (all its published lessons came from the admin dashboard, with no practice) has
 * nothing to plan and gets no entry: the engine's empty plan costs nothing, and publishing the first
 * lesson of a new unit must not make the file stale.
 */
export function planAssessmentFacts(courses: readonly Course[]): AssessmentFacts {
  const facts: AssessmentFacts = { unitTests: {}, exams: {} }
  for (const course of courses) {
    for (const unit of course.units) {
      if (coveredSkills([unit]).length === 0) continue
      const b = unitTestBlueprint(unit)
      facts.unitTests[unit.id] = { key: unitTestKey(unit), questions: b.questions, minutes: b.minutes, marks: b.marks }
    }
    if (coveredSkills(course.units).length === 0) continue
    const e = examBlueprint(course)
    facts.exams[course.id] = {
      key: examKey(course),
      questions: e.questions,
      minutes: e.minutes,
      marks: e.marks,
      parts: e.parts.map((p) => ({ id: p.id, questions: p.questions, marks: p.marks })),
    }
  }
  return facts
}

/** "26 questions, 45 min, 74 marks" */
export const factSummary = (f: { questions: number; minutes: number; marks: number }): string => `${f.questions} questions, ${f.minutes} min, ${f.marks} marks`

/** A quoted id or key for the file (ids are plain: letters, digits, dots, dashes). */
function quote(text: string): string {
  if (!/^[\w.-]+$/.test(text)) throw new Error(`assessment facts: unexpected id or key ${JSON.stringify(text)}`)
  return `'${text}'`
}

const numbers = (f: UnitTestFact) => `key: ${quote(f.key)}, questions: ${f.questions}, minutes: ${f.minutes}, marks: ${f.marks}`

/** The text of assessmentFacts.generated.ts for these facts (LF line endings). */
export function assessmentFactsModule(facts: AssessmentFacts, courses: readonly Course[]): string {
  const unitName = new Map(courses.flatMap((c) => c.units.map((u) => [u.id, `Unit ${u.number} test`] as const)))
  const lines = [
    '/**',
    ' * GENERATED by scripts/assessment-facts.ts from the published course and the assessments engine.',
    " * Do not edit. After changing a lesson's practice, a skill or the engine, regenerate it with",
    ` *   ${REGENERATE_FACTS}`,
    ' * (assessmentFacts.test.ts fails until it matches). What it is for: assessmentFacts.ts.',
    ' */',
    "import type { ExamFact, UnitTestFact } from './assessmentFactsPlan'",
    '',
    'export const UNIT_TEST_FACTS: Readonly<Record<string, UnitTestFact>> = {',
  ]
  for (const [id, f] of Object.entries(facts.unitTests)) {
    lines.push(`  // ${unitName.get(id) ?? id}`, `  ${quote(id)}: { ${numbers(f)} },`)
  }
  lines.push('}', '', 'export const EXAM_FACTS: Readonly<Record<string, ExamFact>> = {')
  for (const [id, f] of Object.entries(facts.exams)) {
    lines.push(`  ${quote(id)}: {`, `    ${numbers(f)},`, '    parts: [')
    for (const p of f.parts) lines.push(`      { id: ${quote(p.id)}, questions: ${p.questions}, marks: ${p.marks} },`)
    lines.push('    ],', '  },')
  }
  lines.push('}', '')
  return lines.join('\n')
}
