/**
 * Exports generated practice problems for the offline SymPy answer check
 * (media/pipeline/check_answers.py --problems).
 *
 * For every published skill (a skill whose lesson is a ready lesson), difficulties 1-3, seeds 1-40,
 * plus seeds 1001-1008 for each misconception target, it writes
 *   { skillId, seed, difficulty, target, meta, parts: [{ id, answer }], answerSamples }
 * where answerSamples is the engine's own reading of each part's answer: the number(s) for numeric,
 * tuple and set answers, and for expression answers the value of the answer's LaTeX, compiled by the
 * site's parser (src/engine/parse.ts), at fixed points inside the answer's sample range.
 *
 * Usage (from site/):
 *   npx tsx scripts/export-problems.ts --out <path>/problems.json [--all] [--seeds 40] [--skill <id>]
 * --all also exports registry skills whose lesson is not published yet.
 * The file is large (tens of MB): write it outside the repo.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { allLessons } from '../src/content'
import { mcv4uSkills } from '../src/content/mcv4u/skills'
import { compileExpression } from '../src/engine/parse'
import { createRng } from '../src/engine/rng'
import type { AnswerSpec, Difficulty, GenerateOptions, Problem, Skill } from '../src/engine/types'

interface Args {
  out: string
  all: boolean
  seeds: number
  skill: string | null
}

function parseArgs(argv: string[]): Args {
  const args: Args = { out: '', all: false, seeds: 40, skill: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--out') args.out = argv[++i] ?? ''
    else if (a === '--all') args.all = true
    else if (a === '--seeds') args.seeds = Number(argv[++i])
    else if (a === '--skill') args.skill = argv[++i] ?? null
    else throw new Error(`unknown argument ${a}`)
  }
  if (!args.out) throw new Error('usage: npx tsx scripts/export-problems.ts --out <problems.json> [--all] [--seeds N] [--skill <id>]')
  if (!Number.isInteger(args.seeds) || args.seeds < 1) throw new Error('--seeds must be a positive integer')
  return args
}

/** Fractions of the sample range used as fixed points; variable k reads the list rotated by 3k. */
const FRACTIONS = [0.07, 0.16, 0.29, 0.38, 0.47, 0.58, 0.69, 0.81, 0.93]
/** Seeds used for each misconception target, per difficulty. */
const TARGET_SEEDS = [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008]

type Point = Record<string, number>

function fixedPoints(vars: readonly string[], range: [number, number]): Point[] {
  const [lo, hi] = range
  return FRACTIONS.map((_, i) => {
    const p: Point = {}
    vars.forEach((v, k) => {
      const f = FRACTIONS[(i + 3 * k) % FRACTIONS.length] as number
      p[v] = Number((lo + (hi - lo) * f).toPrecision(12))
    })
    return p
  })
}

const finite = (v: number): number | null => (Number.isFinite(v) ? v : null)

type Samples =
  | { partId: string; kind: 'numeric'; value: number }
  | { partId: string; kind: 'expression'; vars: string[]; points: Point[]; values: (number | null)[]; parseError?: string }
  | { partId: string; kind: 'tuple' | 'set'; values: number[] }
  | { partId: string; kind: 'choice'; correct: string | null; label: string | null }

function sampleAnswer(partId: string, answer: AnswerSpec): Samples {
  switch (answer.kind) {
    case 'numeric':
      return { partId, kind: 'numeric', value: answer.value }
    case 'tuple':
    case 'set':
      return { partId, kind: answer.kind, values: [...answer.values] }
    case 'choice': {
      const c = answer.choices.find((ch) => ch.correct)
      return { partId, kind: 'choice', correct: c?.id ?? null, label: c?.label ?? null }
    }
    case 'expression': {
      const range = answer.sampleRange ?? [-3, 3]
      const points = fixedPoints(answer.vars, range)
      const compiled = compileExpression(answer.latex, answer.vars)
      if (!compiled.ok) return { partId, kind: 'expression', vars: [...answer.vars], points, values: points.map(() => null), parseError: compiled.reason }
      return { partId, kind: 'expression', vars: [...answer.vars], points, values: points.map((p) => finite(compiled.value.evaluate(p))) }
    }
  }
}

function gen(skill: Skill, seed: number, difficulty: Difficulty, target: string | null): Problem {
  const opts: GenerateOptions = target ? { difficulty, targetMisconception: target } : { difficulty }
  return { ...skill.generate(createRng(seed), opts), skillId: skill.id, seed, difficulty }
}

const args = parseArgs(process.argv.slice(2))
const published = new Set(allLessons().map((l) => l.lesson.id))
const skills = mcv4uSkills.filter((s) => (args.all || published.has(s.lessonId)) && (!args.skill || s.id === args.skill))
if (skills.length === 0) throw new Error('no skills matched')

const problems: unknown[] = []
let withMeta = 0
for (const skill of skills) {
  for (const d of [1, 2, 3] as Difficulty[]) {
    const cases: [number, string | null][] = []
    for (let seed = 1; seed <= args.seeds; seed++) cases.push([seed, null])
    for (const m of skill.misconceptionIds) for (const seed of TARGET_SEEDS) cases.push([seed, m])
    for (const [seed, target] of cases) {
      const p = gen(skill, seed, d, target)
      if (p.meta) withMeta++
      problems.push({
        skillId: skill.id,
        lessonId: skill.lessonId,
        seed,
        difficulty: d,
        target,
        meta: p.meta ?? null,
        parts: p.parts.map((q) => ({ id: q.id, answer: q.answer })),
        answerSamples: p.parts.map((q) => sampleAnswer(q.id, q.answer)),
      })
    }
  }
}

const out = resolve(args.out)
mkdirSync(dirname(out), { recursive: true })
writeFileSync(
  out,
  JSON.stringify({
    version: 1,
    fractions: FRACTIONS,
    skills: skills.map((s) => ({ id: s.id, lessonId: s.lessonId, published: published.has(s.lessonId), misconceptionIds: s.misconceptionIds })),
    problems,
  }),
)
const lessons = new Set(skills.map((s) => s.lessonId))
console.log(`exported ${problems.length} problems (${withMeta} with meta) from ${skills.length} skills in ${lessons.size} lessons to ${out}`)
