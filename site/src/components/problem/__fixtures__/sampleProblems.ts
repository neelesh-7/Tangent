import type { Problem } from '../../../engine/types'

/**
 * Hand-written problems covering every answer kind, for the dev gallery and
 * tests. Not used by the app itself.
 */
export const sampleProblems: Problem[] = [
  {
    skillId: 'fixture.power-rule',
    seed: 11,
    difficulty: 1,
    stem: 'Differentiate $f(x) = 4x^3 - 5x^2 + 7x - 2$.',
    parts: [
      {
        id: 'a',
        prompt: '',
        answer: { kind: 'expression', latex: '12x^2-10x+7', vars: ['x'], prefixLatex: "f'(x) =" },
        misconceptions: [
          {
            id: 'forgot-multiply-power',
            label: 'Forgot to multiply by the power',
            explanation: 'The power rule is $\\frac{d}{dx}x^n = nx^{n-1}$: bring the power **down** as a factor, then subtract one from it.',
            wrongAnswer: { kind: 'expression', latex: '4x^2-5x+7', vars: ['x'] },
          },
        ],
        steps: [
          { text: 'Differentiate term by term using the power rule $\\frac{d}{dx}x^n = nx^{n-1}$.' },
          { text: 'For $4x^3$: multiply by 3 and lower the power by one.', math: '4\\cdot 3x^{2} = 12x^2' },
          { text: 'For $-5x^2$ and $7x$: same idea. The constant $-2$ has derivative $0$.', math: '-10x + 7' },
          { text: 'Put it together.', math: "f'(x) = 12x^2 - 10x + 7" },
        ],
      },
    ],
    hint: 'Bring each power down in front, then subtract **one** from the power.',
    video: { lessonId: 'mcv4u.u1.l1', t: 34, label: 'Example 1' },
    estSeconds: 90,
  },
  {
    skillId: 'fixture.tangent-slope',
    seed: 12,
    difficulty: 2,
    stem: 'The graph of $f(x) = x^2 - 3x$ is shown. Find the slope of the tangent at the point where $x = 2$.',
    figure: {
      kind: 'graph',
      functions: [{ expr: 'x**2 - 3*x', label: 'f' }, { expr: 'x - 4', label: 'tangent', dashed: true }],
      points: [{ x: 2, y: -2, label: 'P(2, −2)' }],
      xRange: [-2, 5],
      yRange: [-4, 6],
    },
    parts: [
      {
        id: 'a',
        prompt: 'Slope of the tangent at $x = 2$:',
        answer: { kind: 'numeric', value: 1, latex: '1' },
        misconceptions: [
          {
            id: 'used-f-not-fprime',
            label: 'Substituted into $f(x)$ instead of $f\'(x)$',
            explanation: 'The **slope** of the tangent is $f\'(a)$, not $f(a)$. Differentiate first, then substitute.',
            wrongAnswer: { kind: 'numeric', value: -2, latex: '-2' },
          },
        ],
        steps: [
          { text: 'Differentiate.', math: "f'(x) = 2x - 3" },
          { text: 'Substitute $x = 2$.', math: "f'(2) = 2(2) - 3 = 1" },
        ],
      },
    ],
    estSeconds: 75,
  },
  {
    skillId: 'fixture.concept',
    seed: 13,
    difficulty: 1,
    stem: 'Which expression is the derivative of $g(x) = \\sqrt{x}$?',
    parts: [
      {
        id: 'a',
        prompt: '',
        answer: {
          kind: 'choice',
          choices: [
            { id: 'a', label: '$\\frac{1}{2\\sqrt{x}}$', correct: true },
            { id: 'b', label: '$\\frac{1}{2}\\sqrt{x}$', correct: false, misconceptionId: 'kept-power' },
            { id: 'c', label: '$2\\sqrt{x}$', correct: false },
            { id: 'd', label: '$\\frac{1}{\\sqrt{x}}$', correct: false },
          ],
        },
        misconceptions: [
          {
            id: 'kept-power',
            label: 'Didn’t lower the power',
            explanation: 'Write $\\sqrt{x} = x^{1/2}$. The new power is $\\frac{1}{2} - 1 = -\\frac{1}{2}$, which puts $\\sqrt{x}$ in the denominator.',
          },
        ],
        steps: [
          { text: 'Rewrite with a rational exponent.', math: 'g(x) = x^{1/2}' },
          { text: 'Apply the power rule.', math: "g'(x) = \\tfrac{1}{2}x^{-1/2} = \\frac{1}{2\\sqrt{x}}" },
        ],
      },
    ],
    estSeconds: 45,
  },
  {
    skillId: 'fixture.vectors',
    seed: 14,
    difficulty: 2,
    stem: 'Let $\\vec{u} = [2, -1, 3]$ and $\\vec{v} = [1, 4, -2]$.',
    parts: [
      {
        id: 'a',
        prompt: 'Find $\\vec{u} + \\vec{v}$.',
        answer: { kind: 'tuple', values: [3, 3, 1], latex: ['3', '3', '1'], labels: ['x', 'y', 'z'], style: 'vector' },
        misconceptions: [],
        steps: [{ text: 'Add matching components.', math: '[2+1,\\ -1+4,\\ 3+(-2)] = [3, 3, 1]' }],
      },
      {
        id: 'b',
        prompt: 'Find the point that is the tip of $\\vec{u}$ when drawn from the origin in the $xy$-plane projection.',
        answer: { kind: 'tuple', values: [2, -1], latex: ['2', '-1'], labels: ['x', 'y'], style: 'point' },
        misconceptions: [],
        steps: [{ text: 'Drop the $z$-component.', math: '(2, -1)' }],
      },
    ],
    estSeconds: 120,
  },
  {
    skillId: 'fixture.critical-numbers',
    seed: 15,
    difficulty: 3,
    stem: 'Find all critical numbers of $h(x) = x^3 - 3x^2 - 9x + 1$.',
    parts: [
      {
        id: 'a',
        prompt: '',
        answer: { kind: 'set', values: [-1, 3], latex: ['-1', '3'], prefixLatex: 'x =' },
        misconceptions: [],
        steps: [
          { text: 'Differentiate.', math: "h'(x) = 3x^2 - 6x - 9" },
          { text: 'Set $h\'(x) = 0$ and factor.', math: '3(x - 3)(x + 1) = 0' },
          { text: 'Solve.', math: 'x = -1 \\text{ or } x = 3' },
        ],
      },
    ],
    estSeconds: 150,
  },
]
