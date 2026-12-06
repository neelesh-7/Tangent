/**
 * How an expression answer is compared: at deterministic sample points seeded by the answer's LaTeX,
 * within a small tolerance. check.ts uses it on parsed answers; ./sound.ts uses it on the LaTeX a skill
 * generator writes, to see what the checker will make of an instance without loading the answer
 * checker and its LaTeX parser.
 */
import { createRng, hashString } from './rng'
import type { ExpressionAnswer } from './types'

export const EXPR_TOL = 1e-6
export const MIN_VALID_POINTS = 4
const FIRST_POINTS = 8
const MAX_POINTS = 32

export type Point = Record<string, number>

const pointCache = new Map<string, Point[]>()

/** Deterministic sample points for an expression answer (seeded by its LaTeX). */
export function samplePoints(spec: ExpressionAnswer, count = MAX_POINTS): Point[] {
  const [lo, hi] = spec.sampleRange ?? [-3, 3]
  const key = `${spec.latex}|${spec.vars.join(',')}|${lo}|${hi}|${count}`
  const hit = pointCache.get(key)
  if (hit) return hit
  const rng = createRng(hashString(key))
  const points: Point[] = []
  for (let i = 0; i < count; i++) {
    const p: Point = {}
    for (const v of spec.vars) p[v] = lo + (hi - lo) * (0.02 + 0.96 * rng.next())
    points.push(p)
  }
  if (pointCache.size > 500) pointCache.clear()
  pointCache.set(key, points)
  return points
}

/** [reference, student] values at the spec's sample points where both are finite (the first 8, or more until 4). */
export function evaluatePairs(reference: (p: Point) => number, student: (p: Point) => number, spec: ExpressionAnswer): [number, number][] {
  const points = samplePoints(spec)
  const pairs: [number, number][] = []
  for (let i = 0; i < points.length; i++) {
    if (i >= FIRST_POINTS && pairs.length >= MIN_VALID_POINTS) break
    const p = points[i] as Point
    const a = reference(p)
    const b = student(p)
    if (Number.isFinite(a) && Number.isFinite(b)) pairs.push([a, b])
  }
  return pairs
}

export const exprClose = (a: number, b: number): boolean => Math.abs(a - b) <= EXPR_TOL * Math.max(1, Math.abs(a), Math.abs(b))

/** The checker's "equal": enough finite pairs, and every pair within tolerance. */
export function pairsEqual(pairs: readonly (readonly [number, number])[]): boolean {
  return pairs.length >= MIN_VALID_POINTS && pairs.every(([a, b]) => exprClose(a, b))
}
