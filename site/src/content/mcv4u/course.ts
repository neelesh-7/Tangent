import type { Course, Lesson, Unit } from '../types'

/**
 * Ontario MCV4U — Calculus and Vectors (Grade 12, university prep).
 * Unit/lesson order follows the sequence most Peel schools teach (same order
 * as jensenmath.ca). Lessons become `ready` once their video + practice exist.
 */

const soon = (unit: number, n: number, slug: string, title: string, summary: string): Lesson => ({
  id: `mcv4u.u${unit}.l${n}`,
  slug,
  title,
  summary,
  status: 'coming-soon',
  skills: [],
})

const units: Unit[] = [
  {
    id: 'mcv4u.u1',
    slug: 'derivative-rules',
    number: 1,
    title: 'Derivative Rules',
    summary: 'Limits, the definition of the derivative, and every rule you need to differentiate: power, product, quotient and chain.',
    lessons: [
      // DEMO lesson so the full flow works before the real videos are processed.
      // The content phase replaces the video, notes and skills with ones built from the recordings.
      {
        id: 'mcv4u.u1.l1',
        slug: 'derivatives-of-polynomials',
        title: 'Derivatives of Polynomial Functions',
        summary: 'The power rule, constant multiple, sum and difference rules.',
        status: 'ready',
        video: {
          src: '/media/videos/demo.mp4',
          poster: '/media/posters/demo.jpg',
          captions: '/media/captions/demo.vtt',
          durationSec: 90,
          chapters: [
            { t: 0, title: 'The power rule' },
            { t: 30, title: 'Example 1: differentiate a polynomial' },
            { t: 60, title: 'Example 2: slope of a tangent' },
          ],
        },
        notes:
          '**Power rule:** if $f(x) = x^n$ then $f\'(x) = nx^{n-1}$.\n\n**Constant multiple:** $\\frac{d}{dx}[c\\,f(x)] = c\\,f\'(x)$.\n\n**Sum/difference:** differentiate term by term.\n\nThe slope of the tangent at $x = a$ is $f\'(a)$.',
        skills: ['mcv4u.u1.l1.power-rule', 'mcv4u.u1.l1.tangent-slope', 'mcv4u.u1.l1.tangent-line'],
        practice: {
          targetMinutes: 20,
          items: [
            { skillId: 'mcv4u.u1.l1.power-rule', count: 4 },
            { skillId: 'mcv4u.u1.l1.tangent-slope', count: 3 },
            { skillId: 'mcv4u.u1.l1.tangent-line', count: 3 },
          ],
        },
        quiz: {
          timeLimitMinutes: 20,
          items: [
            { skillId: 'mcv4u.u1.l1.power-rule', count: 4 },
            { skillId: 'mcv4u.u1.l1.tangent-slope', count: 3 },
            { skillId: 'mcv4u.u1.l1.tangent-line', count: 2 },
          ],
        },
      },
      soon(1, 2, 'product-rule', 'Product Rule', 'Differentiate a product of two functions.'),
      soon(1, 3, 'displacement-velocity-acceleration', 'Displacement, Velocity & Acceleration', 'Use first and second derivatives to describe motion.'),
      soon(1, 4, 'quotient-rule', 'Quotient Rule', 'Differentiate a quotient of two functions.'),
      soon(1, 5, 'chain-rule', 'Chain Rule', 'Differentiate composite functions.'),
      soon(1, 6, 'rates-of-change-applications', 'Rates of Change Applications', 'Apply derivatives to real-world rates of change.'),
    ],
  },
  {
    id: 'mcv4u.u2',
    slug: 'curve-sketching',
    number: 2,
    title: 'Curve Sketching',
    summary: 'Use the first and second derivatives to find where a function rises, falls, peaks and bends — then optimize.',
    lessons: [
      soon(2, 1, 'increasing-decreasing', 'Increasing vs. Decreasing', 'Use the sign of f′(x) to find intervals of increase and decrease.'),
      soon(2, 2, 'local-absolute-extrema', 'Local & Absolute Max/Min', 'Find critical numbers and classify extreme values.'),
      soon(2, 3, 'second-derivative-concavity', 'Second Derivative & Concavity', 'Concavity, points of inflection and the second derivative test.'),
      soon(2, 4, 'rational-functions', 'Rational Functions', 'Asymptotes and behaviour of rational functions.'),
      soon(2, 5, 'curve-sketching', 'Curve Sketching', 'Put it all together to sketch a function by hand.'),
      soon(2, 6, 'optimization', 'Optimization', 'Find the best possible value in a real-world problem.'),
    ],
  },
  {
    id: 'mcv4u.u3',
    slug: 'trig-and-exponential-derivatives',
    number: 3,
    title: 'Derivatives of Trig & Exponential Functions',
    summary: 'Differentiate sine, cosine, tangent, eˣ and other exponentials, plus implicit differentiation and logs.',
    lessons: [
      soon(3, 1, 'derivatives-of-trig', 'Derivatives of Trig Functions', 'The derivatives of sin x, cos x and tan x.'),
      soon(3, 2, 'trig-derivative-rules', 'Derivative Rules with Trig Functions', 'Product, quotient and chain rule with trig functions.'),
      soon(3, 3, 'derivatives-of-exponentials', 'Derivatives of Exponential Functions', 'The derivatives of eˣ and bˣ.'),
      soon(3, 4, 'exponential-derivative-rules', 'Derivative Rules with Exponential Functions', 'Product, quotient and chain rule with exponentials.'),
      soon(3, 5, 'implicit-differentiation-and-logs', 'Implicit Differentiation & Logs', 'Differentiate implicitly defined relations and logarithms.'),
      soon(3, 6, 'trig-exponential-applications', 'Applications of Trig & Exponential Derivatives', 'Growth, decay and periodic motion problems.'),
    ],
  },
  {
    id: 'mcv4u.u4',
    slug: 'geometric-vectors',
    number: 4,
    title: 'Geometric Vectors',
    summary: 'Vectors as arrows: adding, scaling, and resolving them in physical problems.',
    lessons: [
      soon(4, 1, 'intro-to-vectors', 'Intro to Vectors', 'Magnitude, direction and vector notation.'),
      soon(4, 2, 'vector-addition', 'Vector Addition', 'Add and subtract vectors geometrically.'),
      soon(4, 3, 'scalar-multiplication', 'Scalar Multiplication of Vectors', 'Scale vectors and recognise collinear vectors.'),
      soon(4, 4, 'force-velocity-tension', 'Force, Velocity & Tension', 'Vectors in physics problems.'),
      soon(4, 5, 'resolution-of-components', 'Resolution of Vector Components', 'Split a vector into perpendicular components.'),
    ],
  },
  {
    id: 'mcv4u.u5',
    slug: 'algebraic-vectors',
    number: 5,
    title: 'Algebraic Vectors',
    summary: 'Vectors as coordinates in 2D and 3D, the dot product and the cross product.',
    lessons: [
      soon(5, 1, 'cartesian-vectors', 'Cartesian (Algebraic) Vectors', 'Vectors written with components.'),
      soon(5, 2, 'dot-product', 'Dot Product', 'Compute and interpret the dot product.'),
      soon(5, 3, 'dot-product-applications', 'Applications of Dot Product', 'Angles, projections and work.'),
      soon(5, 4, 'vectors-in-3-space', 'Vectors in 3-Space', 'Extend everything to three dimensions.'),
      soon(5, 5, 'cross-product', 'Cross Product', 'Compute and interpret the cross product.'),
      soon(5, 6, 'cross-dot-applications', 'Applications of Cross & Dot Product', 'Area, volume and torque.'),
    ],
  },
  {
    id: 'mcv4u.u6',
    slug: 'lines-and-planes',
    number: 6,
    title: 'Lines & Planes',
    summary: 'Equations of lines and planes in 2D and 3D, and how they intersect.',
    lessons: [
      soon(6, 1, 'lines-in-2-space', 'Vector Equation of a Line in 2-Space', 'Vector, parametric and scalar forms of a line.'),
      soon(6, 2, 'lines-in-3-space', 'Vector Equation of a Line in 3-Space', 'Lines in three dimensions.'),
      soon(6, 3, 'vector-equation-of-plane', 'Vector Equation of a Plane', 'Describe a plane with vectors.'),
      soon(6, 4, 'scalar-equation-of-plane', 'Scalar Equation of a Plane', 'Normal vectors and the scalar equation.'),
      soon(6, 5, 'intersections-of-lines', 'Intersections of Lines in 2 & 3 Space', 'When and where lines meet.'),
      soon(6, 6, 'intersections-lines-planes', 'Intersections of Lines and Planes', 'Where a line meets a plane.'),
      soon(6, 7, 'intersections-of-planes', 'Intersections of Planes', 'Where two or three planes meet.'),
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
