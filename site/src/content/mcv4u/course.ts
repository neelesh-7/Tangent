import type { Course, Lesson, Unit } from '../types'
import { firstPrinciples } from './lessons/first-principles'
import { powerRule } from './lessons/power-rule'
import { quotientRule } from './lessons/quotient-rule'

/**
 * Ontario MCV4U — Calculus and Vectors (Grade 12, university prep).
 *
 * Order: calculus first, as most Peel/GTA schools teach it (Nelson Calculus
 * and Vectors 12 sequence), lessons named by topic rather than section
 * number because Nelson and McGraw-Hill number sections differently. Limits
 * and first principles are required MCV4U expectations (A1.4–A1.6, A2.3).
 * See reports/MCV4U curriculum misconceptions mastery.md.
 *
 * A lesson becomes `ready` once its video, practice and quiz exist.
 */

const soon = (unit: number, slug: string, title: string, summary: string): Lesson => ({
  id: `mcv4u.u${unit}.${slug}`,
  slug,
  title,
  summary,
  status: 'coming-soon',
  skills: [],
})

const units: Unit[] = [
  {
    id: 'mcv4u.u1',
    slug: 'limits-and-first-principles',
    number: 1,
    title: 'Limits & First Principles',
    summary: 'Rates of change, limits, and finding the derivative from its definition.',
    lessons: [
      soon(1, 'rationalizing-with-the-conjugate', 'Rationalizing with the Conjugate', 'Multiply by the conjugate to simplify expressions with square roots.'),
      soon(1, 'slope-of-a-tangent', 'Slope of a Tangent & Rates of Change', 'Secant slopes, tangent slopes and average vs. instantaneous rate of change.'),
      soon(1, 'limits', 'Limits & Properties of Limits', 'What a limit is and how to evaluate one.'),
      soon(1, 'indeterminate-limits', 'Limits in Indeterminate Form (0/0)', 'Factor, expand or rationalize to evaluate a 0/0 limit.'),
      soon(1, 'continuity', 'Continuity', 'Where a function is continuous, and the kinds of discontinuity.'),
      firstPrinciples,
    ],
  },
  {
    id: 'mcv4u.u2',
    slug: 'derivative-rules',
    number: 2,
    title: 'Derivative Rules',
    summary: 'Shortcuts for differentiating: the power, product, quotient and chain rules.',
    lessons: [
      powerRule,
      soon(2, 'product-rule', 'The Product Rule', 'Differentiate a product of two functions.'),
      quotientRule,
      soon(2, 'chain-rule', 'The Chain Rule', 'Differentiate composite functions, starting with the power case.'),
      soon(2, 'combining-the-rules', 'Combining the Rules', 'Questions that need more than one rule.'),
    ],
  },
  {
    id: 'mcv4u.u3',
    slug: 'applications-of-derivatives',
    number: 3,
    title: 'Applications of Derivatives',
    summary: 'Velocity, acceleration, rates of change in context, extreme values and optimization.',
    lessons: [
      soon(3, 'velocity-and-acceleration', 'Higher-Order Derivatives, Velocity & Acceleration', 'Use first and second derivatives to describe motion.'),
      soon(3, 'rates-of-change-in-context', 'Rates of Change in Context', 'Apply derivatives to real-world rates.'),
      soon(3, 'extreme-values', 'Extreme Values on an Interval', 'Absolute maximum and minimum on a closed interval.'),
      soon(3, 'optimization', 'Optimization', 'Find the best possible value in a real-world problem.'),
    ],
  },
  {
    id: 'mcv4u.u4',
    slug: 'curve-sketching',
    number: 4,
    title: 'Curve Sketching',
    summary: 'Use the first and second derivatives to find where a function rises, falls, peaks and bends.',
    lessons: [
      soon(4, 'increasing-decreasing', 'Increasing & Decreasing', 'Use the sign of f′(x) to find intervals of increase and decrease.'),
      soon(4, 'critical-points', 'Critical Points, Local Max & Min', 'Find critical numbers and classify them.'),
      soon(4, 'asymptotes', 'Rational Functions & Asymptotes', 'Vertical, horizontal and oblique asymptotes.'),
      soon(4, 'concavity', 'Concavity & Points of Inflection', 'The second derivative and the shape of a graph.'),
      soon(4, 'curve-sketching', 'The Curve-Sketching Algorithm', 'Put it all together to sketch a function by hand.'),
    ],
  },
  {
    id: 'mcv4u.u5',
    slug: 'exponential-and-trig-derivatives',
    number: 5,
    title: 'Derivatives of Exponential & Trig Functions',
    summary: 'Differentiate eˣ, bˣ, sine, cosine and tangent, and apply them.',
    lessons: [
      soon(5, 'derivative-of-e-to-the-x', 'The Derivative of eˣ', 'Why eˣ is its own derivative.'),
      soon(5, 'derivative-of-b-to-the-x', 'The Derivative of bˣ', 'Exponential functions with any base.'),
      soon(5, 'derivatives-of-sin-and-cos', 'Derivatives of sin x and cos x', 'The derivatives of sine and cosine.'),
      soon(5, 'derivative-of-tan', 'The Derivative of tan x', 'Using the quotient rule on sin x / cos x.'),
      soon(5, 'exponential-trig-applications', 'Applications of Exponential & Trig Derivatives', 'Growth, decay and periodic motion.'),
    ],
  },
  {
    id: 'mcv4u.u6',
    slug: 'vectors',
    number: 6,
    title: 'Vectors',
    summary: 'Geometric and Cartesian vectors, the dot product and the cross product.',
    lessons: [
      soon(6, 'geometric-vectors', 'Geometric Vectors & Bearings', 'Magnitude, direction and vector notation.'),
      soon(6, 'vector-operations', 'Vector Operations', 'Add, subtract and scale vectors.'),
      soon(6, 'cartesian-vectors', 'Cartesian Vectors in 2-Space & 3-Space', 'Vectors written with components.'),
      soon(6, 'dot-product', 'The Dot Product', 'Compute and interpret the dot product.'),
      soon(6, 'cross-product', 'The Cross Product', 'Compute and interpret the cross product.'),
      soon(6, 'vector-applications', 'Applications of Vectors', 'Projections, work, area and torque.'),
    ],
  },
  {
    id: 'mcv4u.u7',
    slug: 'lines-and-planes',
    number: 7,
    title: 'Lines & Planes',
    summary: 'Equations of lines and planes in 2D and 3D, and how they intersect.',
    lessons: [
      soon(7, 'equations-of-lines', 'Equations of Lines', 'Vector, parametric and symmetric equations of a line.'),
      soon(7, 'equations-of-planes', 'Equations of Planes', 'Vector and scalar equations of a plane.'),
      soon(7, 'intersections', 'Intersections of Lines & Planes', 'When and where lines and planes meet.'),
      soon(7, 'distances', 'Distances', 'Distance from a point to a line or a plane.'),
    ],
  },
]

export const mcv4u: Course = {
  id: 'mcv4u',
  slug: 'calculus-and-vectors',
  code: 'MCV4U',
  title: 'Calculus & Vectors',
  level: 'Grade 12',
  category: 'high-school',
  summary: 'Grade 12 university-prep calculus and vectors, taught the way Peel and GTA schools teach it.',
  status: 'ready',
  accent: 'indigo',
  units,
}
