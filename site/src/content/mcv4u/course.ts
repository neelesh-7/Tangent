import type { Course, Lesson, Unit } from '../types'
import { firstPrinciples } from './lessons/first-principles'
import { powerRule } from './lessons/power-rule'
import { quotientRule } from './lessons/quotient-rule'

/**
 * Ontario MCV4U — Calculus and Vectors (Grade 12, university prep).
 *
 * Units and lesson order follow the class's own course materials (the course
 * Drive: "1. Derivatives", "2. Related Rates", … — see
 * docs/curriculum/COURSE_MAP.md), not a textbook. A lesson becomes `ready`
 * only once its video is recorded; practice is authored from that video.
 *
 * This file is the full plan. The site only ever sees the published view
 * (src/content/index.ts): units with a ready lesson, and only their ready
 * lessons. Nothing else is mentioned anywhere except `comingSoon`.
 *
 * The three recorded lessons keep their original ids (progress keys) even
 * though power and quotient rule now sit in Unit 1.
 */

const soon = (unit: string, slug: string, title: string, summary: string, opts: { extension?: boolean } = {}): Lesson => ({
  id: `mcv4u.u${unit}.${slug}`,
  slug,
  title,
  summary,
  status: 'coming-soon',
  skills: [],
  ...(opts.extension ? { extension: true } : {}),
})

const units: Unit[] = [
  {
    id: 'mcv4u.u1',
    slug: 'derivatives',
    number: 1,
    title: 'Derivatives',
    summary: 'The derivative from first principles, differentiability, limit laws, and every differentiation rule: power, product, quotient and chain.',
    test: { targetMinutes: 30 },
    lessons: [
      firstPrinciples,
      soon('1', 'differentiability', 'Differentiability', 'Use a graph to decide where f is not differentiable (cusp, corner, jump, hole) and explain why a unique tangent does not exist.'),
      soon('1', 'limit-laws', 'Limit Laws', 'Evaluate a limit using one limit law per line, and recognise when a law can’t be used.', { extension: true }),
      powerRule,
      soon('1', 'equations-of-tangents', 'Equations of Tangents', 'Find a tangent line in standard form Ax + By + C = 0, and find the points where the slope has a given value.'),
      soon('1', 'product-rule', 'The Product Rule', 'Differentiate products (including three factors and abstract functions), prove the rule, and use it for tangents.'),
      quotientRule,
      soon('1', 'composite-functions', 'Composite Functions', 'Write a function as f(g(x)) by choosing an easy outer and inner function.'),
      soon('1', 'chain-rule-function-notation', 'The Chain Rule (Part I: Function Notation)', 'Apply h′(x) = f′[g(x)]·g′(x) using the “let f, let g” layout.'),
      soon('1', 'chain-rule-leibniz', 'The Chain Rule Part II: Leibniz Notation', 'Write the chain rule as d(outer)/d(inner) · d(inner)/dx — the layout expected on tests.'),
      soon('1', 'chain-rule-with-power-rule', 'Chain Rule with Power Rule', 'Use the n[f(x)]ⁿ⁻¹·f′(x) shortcut, including products of powers.'),
      soon('1', 'combining-the-rules', 'The Chain Rule Part III: Combining the Rules', 'Combine the product, quotient and chain rules, then factor out the lowest powers.'),
    ],
  },
  {
    id: 'mcv4u.u2',
    slug: 'derivative-applications',
    test: { targetMinutes: 30 },
    number: 2,
    title: 'Derivative Applications',
    summary: 'Higher derivatives, velocity and acceleration, implicit differentiation and related rates.',
    lessons: [
      soon('2', 'higher-order-derivatives', 'Second & Higher-Order Derivatives', 'Use the notation for f″, y⁽³⁾ and so on, and differentiate repeatedly.'),
      soon('2', 'velocity-and-acceleration', 'Velocity and Acceleration', 'Use v = s′ and a = v′ = s″: maximum height, velocity at a given height, and when an object moves forward.'),
      soon('2', 'implicit-differentiation', 'Implicit Differentiation', 'Differentiate implicitly in Leibniz layout, then find slopes, tangents and second derivatives.', { extension: true }),
      soon('2', 'related-rates-circles-spheres-squares', 'Related Rates – Part I: Circles, Spheres, Squares', 'Relate rates through time with the chain rule using the Find/Given template.', { extension: true }),
      soon('2', 'related-rates-spheres-cylinders-prisms', 'Related Rates – Part II: Spheres, Cylinders, Prisms', 'Find instant values from volume or elapsed time, and use the product rule when two dimensions change.', { extension: true }),
      soon('2', 'related-rates-cartesian', 'Related Rates – Part III: Cartesian Problems', 'Ladders and moving objects with signed positions and rates.', { extension: true }),
      soon('2', 'related-rates-similar-triangles', 'Related Rates – Part IV: Similar Triangles and Cones', 'Eliminate a variable with similar triangles before differentiating.', { extension: true }),
      soon('2', 'related-rates-strategy', 'Related Rates – Recap: the 6-Step Strategy', 'Choose the formula and constants yourself, and never substitute a changing value before differentiating.', { extension: true }),
    ],
  },
  {
    id: 'mcv4u.u3',
    slug: 'exponential-and-logarithmic-derivatives',
    test: { targetMinutes: 30 },
    number: 3,
    title: 'Derivatives of Exponential & Logarithmic Functions',
    summary: 'The number e, the natural logarithm, and derivatives of bˣ and logᵦ x.',
    lessons: [
      soon('3', 'the-number-e', 'The Number e', 'See why eˣ is its own derivative and differentiate e^{g(x)} with the chain rule.'),
      soon('3', 'natural-logarithm', 'The Natural Logarithm and Its Derivative', 'Define ln x as the inverse of eˣ, show d/dx ln x = 1/x, and simplify with log laws first.', { extension: true }),
      soon('3', 'derivative-of-b-to-the-x', 'Derivative of the Exponential Function bˣ', 'Derive d/dx bˣ = bˣ ln b and apply it to b^{g(x)} and to products.'),
      soon('3', 'derivative-of-log-b', 'Derivative of the Logarithmic Function logᵦ x', 'Derive 1/(x ln b), differentiate logᵦ(g(x)), and find tangents in standard form.', { extension: true }),
      soon('3', 'exponential-logarithmic-recap', 'Exponential & Logarithmic Derivatives: Recap', 'Compare routes with and without log laws and practise the test’s application questions.', { extension: true }),
    ],
  },
  {
    id: 'mcv4u.u4',
    slug: 'optimization',
    test: { targetMinutes: 30 },
    number: 4,
    title: 'Optimization',
    summary: 'Absolute extrema on an interval and the optimization template for area, volume, cost, distance and time.',
    lessons: [
      soon('4', 'absolute-extrema', 'Absolute Maximum & Minimum on an Interval', 'Find critical numbers, then test them and the endpoints to find the absolute max/min on [a, b].'),
      soon('4', 'maximizing-area', 'Steps to Solving Optimization Problems: Maximizing Area', 'Work through the optimization template on fencing and pen problems.'),
      soon('4', 'volume-and-surface-area', 'Max Volume / Min Surface Area', 'Open boxes from a sheet and cans or cylinders with “at least” constraints.'),
      soon('4', 'exponential-optimization', 'Optimization Involving Exponential Functions', 'Exponential models (factor out e^{…}) and open domains.'),
      soon('4', 'cost-distance-time', 'Minimize Cost / Distance / Time', 'Pythagorean cost and time problems, and set-up-only questions.'),
    ],
  },
  {
    id: 'mcv4u.u5',
    slug: 'curve-sketching',
    test: { targetMinutes: 30 },
    number: 5,
    title: 'Curve Sketching',
    summary: 'Use the first and second derivatives to find where a function rises, falls, peaks and bends — then sketch it.',
    lessons: [
      soon('5', 'increasing-decreasing', 'Increasing & Decreasing Functions', 'Link the sign of f′ to intervals where a function rises and falls.'),
      soon('5', 'first-derivative-test', 'First Derivative Test for Local Extrema', 'Find critical numbers, classify them on a sign line and state the intervals.'),
      soon('5', 'concavity-and-inflection', 'Concavity and Points of Inflection', 'Use the sign of f″ for concavity; a point of inflection only where f″ changes sign.'),
      soon('5', 'second-derivative-test', 'Second Derivative Test for Local Extrema', 'Classify critical points with f″(c), falling back to the first derivative test when it’s inconclusive.'),
      soon('5', 'sketching-polynomials', 'Sketching Polynomial Functions', 'The full checklist: intercepts, both sign lines and a labelled sketch.'),
      soon('5', 'holes-and-asymptotes', 'Holes and Asymptotes', 'Vertical asymptotes, holes, horizontal asymptotes and oblique (linear) asymptotes.', { extension: true }),
      soon('5', 'sketching-rational-functions', 'Sketching Rational Functions', 'Sketch from f, f′ and f″ with asymptotes on both sign lines.', { extension: true }),
      soon('5', 'sketching-more-rational-functions', 'Sketching More Rational Functions', 'Rational functions with a hole, an oblique asymptote or odd symmetry.', { extension: true }),
    ],
  },
  {
    id: 'mcv4u.u5-5',
    slug: 'trigonometric-derivatives',
    test: { targetMinutes: 30 },
    number: 5.5,
    title: 'Derivatives of Trigonometric Functions',
    summary: 'Trig limits and the derivatives of sine, cosine and tangent.',
    lessons: [
      soon('5-5', 'derivative-of-sine', 'Limits of Trig Functions & the Derivative of Sine', 'Use the basic trig limits (radians), derive d/dx sin x and apply the chain rule to sine.'),
      soon('5-5', 'derivatives-of-cosine-and-tangent', 'Derivatives of Cosine and Tangent', 'Derive cos and tan, then use the chain, product and power rules with trig functions.'),
    ],
  },
  { id: 'mcv4u.u6', slug: 'geometric-vectors', number: 6, title: 'Geometric Vectors', summary: 'Coming later.', lessons: [] },
  { id: 'mcv4u.u7', slug: 'algebraic-vectors', number: 7, title: 'Algebraic Vectors', summary: 'Coming later.', lessons: [] },
  { id: 'mcv4u.u8', slug: 'lines-in-a-plane', number: 8, title: 'Lines in a Plane', summary: 'Coming later.', lessons: [] },
  { id: 'mcv4u.u9', slug: 'equations-of-planes', number: 9, title: 'Equations of Planes', summary: 'Coming later.', lessons: [] },
]

export const mcv4u: Course = {
  id: 'mcv4u',
  slug: 'calculus-and-vectors',
  // no course code anywhere on the site (owner request); the UI falls back to the title
  code: '',
  title: 'Calculus & Vectors',
  level: 'Grade 12',
  category: 'high-school',
  summary: 'Grade 12 university-prep calculus and vectors, in the order your class teaches it.',
  status: 'ready',
  accent: 'indigo',
  units,
  exam: { targetMinutes: 90 },
  comingSoon: [{ title: 'Vectors' }],
}
