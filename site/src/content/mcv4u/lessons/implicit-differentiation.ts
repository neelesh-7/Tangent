import type { Lesson, NotesBlock } from '../../types'
import { IMPLICIT_SKILL_IDS as SKILL } from '../skills/implicit-differentiation'

/**
 * Implicit Differentiation — video by the teacher (recorded 2026-11-05), edited from the raw clips
 * IMG_7722_15MB, IMG_7723_209MB and IMG_7723_734MB (see media/edl/implicit-differentiation.json and
 * media/analysis/). Practice skills live in ../skills/implicit-differentiation.ts and follow the
 * method used in the video (Leibniz layout, his order of steps). No lesson quiz (owner decision).
 * Taught by the class beyond the 2007 Ontario expectations, so `extension: true`.
 *
 * Callout and chapter times are FINAL-video seconds (media/edl/implicit-differentiation.render.json),
 * checked against a word-timed transcript of the render and frame grabs. He stands in front of the
 * line he is writing for most of the video, so the key lines are typeset as callouts.
 *
 * notesDoc follows the video chapter by chapter; each board example sits in the chapter where it
 * starts. Text fields are markdown with $latex$; an example's steps[].math and answer are plain
 * LaTeX (no $). [[word]] is a blank on the printable blank notes. Example t = final-video second.
 */

const D = '\\frac{dy}{dx}'

const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'imp-intro', kind: 'section', title: 'Intro', chapter: 0 },
  {
    id: 'imp-intro-text',
    kind: 'text',
    md: `Today we find $${D}$ using [[implicit]] differentiation, for equations where $y$ is mixed in with $x$ instead of written on its own. We always use Leibniz notation.`,
  },
  {
    id: 'imp-intro-rule',
    kind: 'rule',
    title: 'The chain step for a y-term',
    md: `$$\\frac{d(y^{n})}{dx} = \\frac{d(y^{n})}{dy}\\cdot${D} = ny^{n-1}${D}$$`,
  },
  {
    id: 'imp-intro-check',
    kind: 'check',
    prompt: `Why does a $y$-term get an extra $${D}$?`,
    choices: [
      { id: 'right', label: 'We differentiate with respect to $x$, not $y$', correct: true, why: `Right: a $y$-term is differentiated with respect to $y$, then times $${D}$.` },
      { id: 'const', label: '$y$ is a constant', correct: false, why: 'Not quite. $y$ changes with $x$; a constant would go to $0$.' },
      { id: 'every', label: 'Every term gets one', correct: false, why: 'Not quite. An $x$-term is just the power rule, with no $\\frac{dy}{dx}$.' },
    ],
  },

  // ---- chapter 1: Example 1 (0:08)
  { id: 'imp-ex1', kind: 'section', title: 'Example 1: x³ + y³ = 9, find dy/dx', chapter: 1 },
  {
    id: 'imp-ex1-text',
    kind: 'text',
    md: 'Apply $\\frac{d}{dx}$ to [[every term]], on both sides. An $x$-term is just the power rule, because we differentiate $x$ with respect to $x$, and a constant goes to $0$ with respect to any variable.',
  },
  {
    id: 'imp-ex1-example',
    kind: 'example',
    title: 'Example 1: x³ + y³ = 9, find dy/dx',
    prompt: `Find $${D}$ for $x^{3} + y^{3} = 9$.`,
    t: 8.1,
    steps: [
      { math: '\\frac{d(x^{3})}{dx} + \\frac{d(y^{3})}{dx} = \\frac{d(9)}{dx}', why: 'Leibniz notation: $\\frac{d}{dx}$ of every term.' },
      { math: `3x^{2} + \\frac{d(y^{3})}{dy}\\cdot${D} = 0`, why: '$x^{3}$ is the power rule and $9$ is a constant. The $y$-term is differentiated with respect to $y$, times $\\frac{dy}{dx}$.' },
      { math: `3x^{2} + 3y^{2}${D} = 0`, why: 'The power rule on $y^{3}$ (the chain rule).' },
      { math: `3x^{2} = -3y^{2}${D}`, why: 'Move the $\\frac{dy}{dx}$ term to the other side: its sign changes.' },
      { math: `-\\frac{3x^{2}}{3y^{2}} = ${D}`, why: 'Divide both sides by $-3y^{2}$.' },
      { math: `\\therefore ${D} = -\\frac{x^{2}}{y^{2}}`, why: 'Cancel the 3s.' },
    ],
    answer: `${D} = -\\frac{x^{2}}{y^{2}}`,
  },
  {
    id: 'imp-ex1-check',
    kind: 'check',
    prompt: 'What is $\\frac{d(9)}{dx}$?',
    choices: [
      { id: 'right', label: '$0$', correct: true, why: 'Right: a constant goes to $0$ with respect to any variable.' },
      { id: 'nine', label: '$9$', correct: false, why: 'Not quite. The derivative of a constant is $0$, not the constant.' },
      { id: 'dy', label: `$9${D}$`, correct: false, why: 'Not quite. Only $y$-terms get $\\frac{dy}{dx}$; a constant goes to $0$.' },
    ],
  },

  // ---- chapter 2: The y-term (0:57)
  { id: 'imp-yterm', kind: 'section', title: 'The y-term: d(y³)/dy · dy/dx', chapter: 2 },
  {
    id: 'imp-yterm-text',
    kind: 'text',
    md: `Because we are not differentiating $y$ with $y$, a $y$-term is first differentiated with respect to $y$ and then multiplied by $${D}$: the [[chain rule]]. Then solve for $${D}$.`,
  },
  { id: 'imp-yterm-remember', kind: 'remember', md: `Keep the terms without $${D}$ on one side and move the $${D}$ terms to the other. A term that moves changes sign.` },
  {
    id: 'imp-yterm-check',
    kind: 'check',
    prompt: 'Which is $\\frac{d(y^{4})}{dx}$?',
    choices: [
      { id: 'right', label: `$4y^{3}${D}$`, correct: true, why: 'Right: the power rule on $y^{4}$, times $\\frac{dy}{dx}$.' },
      { id: 'missing', label: '$4y^{3}$', correct: false, why: 'Not quite. We differentiate with respect to $x$, so it needs $\\frac{dy}{dx}$.' },
      { id: 'x', label: '$4x^{3}$', correct: false, why: 'Not quite. The variable stays $y$; only the $\\frac{dy}{dx}$ is added.' },
    ],
  },

  // ---- chapter 3: Example 2 (1:56)
  { id: 'imp-ex2', kind: 'section', title: 'Example 2: 3√x + 2/y = 4', chapter: 3 },
  {
    id: 'imp-ex2-text',
    kind: 'text',
    md: `To find the tangent we first need the slope, and for the slope we need $${D}$. Take the numbers out and [[rewrite]] the root and the fraction as powers: $3x^{\\frac{1}{2}}$ and $2y^{-1}$.`,
  },
  {
    id: 'imp-ex2-example',
    kind: 'example',
    title: 'Example 2: 3√x + 2/y = 4, the tangent at (1, 2)',
    prompt: 'Find the tangent to $3\\sqrt{x} + \\frac{2}{y} = 4$ at $(1, 2)$.',
    t: 115.9,
    steps: [
      { math: `3\\frac{d(x^{\\frac{1}{2}})}{dx} + 2\\frac{d(y^{-1})}{dy}\\cdot${D} = \\frac{d(4)}{dx}`, why: 'Numbers out, powers in, and the chain step on the $y$-term.' },
      { math: `3\\left(\\tfrac{1}{2}x^{-\\frac{1}{2}}\\right) + 2\\left(-y^{-2}${D}\\right) = 0`, why: 'The power rule on each term; $4$ is a constant.' },
      { math: `\\frac{3}{2}x^{-\\frac{1}{2}} = 2y^{-2}${D}`, why: 'Bring the $\\frac{dy}{dx}$ term to the other side: the negative becomes a positive.' },
      { math: `\\frac{3x^{-\\frac{1}{2}}}{4y^{-2}} = ${D}`, why: 'Divide both sides by $2y^{-2}$.' },
      { math: `${D} = \\frac{3y^{2}}{4\\sqrt{x}}`, why: 'Both powers are negative, so they switch spots; the half turns into a root.' },
      { math: `${D} = \\frac{3(2)^{2}}{4\\sqrt{1}} = 3`, why: 'Plug in the point $(1, 2)$: the slope is $3$.' },
      { math: '3 = \\frac{y - 2}{x - 1}', why: 'The slope formula with the point $(1, 2)$ and any point $(x, y)$ on the line.' },
      { math: '3x - 3 = y - 2', why: 'Cross-multiply.' },
      { math: '\\therefore 3x - y - 1 = 0', why: 'Move everything to one side: the tangent in standard form.' },
    ],
    answer: `${D} = \\frac{3y^{2}}{4\\sqrt{x}}, \\quad 3x - y - 1 = 0`,
  },
  {
    id: 'imp-ex2-check',
    kind: 'check',
    prompt: 'What is $\\frac{2}{y}$ written as a power?',
    choices: [
      { id: 'right', label: '$2y^{-1}$', correct: true, why: 'Right: $y$ on the bottom is $y^{-1}$, and the 2 stays in front.' },
      { id: 'pos', label: '$2y$', correct: false, why: 'Not quite. Moving $y$ up from the bottom makes the power negative.' },
      { id: 'square', label: '$y^{-2}$', correct: false, why: 'Not quite. The 2 is a number in front, not the power.' },
    ],
  },

  // ---- chapter 4: The slope at (1, 2) (3:55)
  { id: 'imp-slope', kind: 'section', title: 'The slope at (1, 2)', chapter: 4 },
  {
    id: 'imp-slope-text',
    kind: 'text',
    md: `Find $${D}$ in general first, then plug in the point: $x = 1$ and $y = 2$ give $\\frac{3(2)^{2}}{4\\sqrt{1}} = \\frac{12}{4} = 3$. That is $m$, the slope of the tangent.`,
  },
  {
    id: 'imp-slope-ponder',
    kind: 'ponder',
    prompt: 'Would you get the same slope by substituting $x = 1$ and $y = 2$ into $\\frac{3x^{-\\frac{1}{2}}}{4y^{-2}}$, before switching the powers?',
    reveal: 'Yes: $\\frac{3(1)^{-\\frac{1}{2}}}{4(2)^{-2}} = \\frac{3}{4 \\cdot \\frac{1}{4}} = 3$. Switching the negative powers only rewrites the same expression.',
  },
  {
    id: 'imp-slope-check',
    kind: 'check',
    prompt: 'On $x^{3} + y^{3} = 9$, $\\frac{dy}{dx} = -\\frac{x^{2}}{y^{2}}$. What is the slope at $(2, 1)$?',
    choices: [
      { id: 'right', label: '$-4$', correct: true, why: 'Right: $-\\frac{2^{2}}{1^{2}} = -4$.' },
      { id: 'swap', label: '$-\\frac{1}{4}$', correct: false, why: 'Not quite. Put $x = 2$ and $y = 1$ into their own letters.' },
      { id: 'sign', label: '$4$', correct: false, why: 'Not quite. Keep the negative from $\\frac{dy}{dx}$.' },
    ],
  },

  // ---- chapter 5: The tangent line (4:21)
  { id: 'imp-tangent', kind: 'section', title: 'The tangent line in standard form', chapter: 5 },
  {
    id: 'imp-tangent-text',
    kind: 'text',
    md: 'With $m$ and the point, use the slope formula: $3 = \\frac{y - 2}{x - 1}$. [[Cross-multiply]] to get $3x - 3 = y - 2$, then move everything to one side: $3x - y - 1 = 0$.',
  },
  { id: 'imp-tangent-rule', kind: 'rule', title: 'The tangent line', md: '$$m = \\frac{y_{2} - y_{1}}{x_{2} - x_{1}} \\quad\\Rightarrow\\quad Ax + By + C = 0$$' },
  {
    id: 'imp-tangent-check',
    kind: 'check',
    prompt: 'Which is the tangent at $(2, 1)$ when the slope is $-4$?',
    choices: [
      { id: 'right', label: '$4x + y - 9 = 0$', correct: true, why: 'Right: $-4(x - 2) = y - 1$, so $-4x + 8 = y - 1$ and $4x + y - 9 = 0$.' },
      { id: 'sign', label: '$4x - y - 7 = 0$', correct: false, why: 'Not quite. That line has slope $+4$.' },
      { id: 'swap', label: '$4x + y - 6 = 0$', correct: false, why: 'Not quite. That line goes through $(1, 2)$: the point was swapped.' },
    ],
  },

  // ---- chapter 6: Example 3 (4:58)
  { id: 'imp-ex3', kind: 'section', title: 'Example 3: x²y + xy² = 5, the product rule', chapter: 6 },
  {
    id: 'imp-ex3-text',
    kind: 'text',
    md: '$x^{2}y$ is a product of $x$ and $y$, so it needs the [[product rule]], with each derivative written in Leibniz form: $\\frac{d(x^{2})}{dx}\\cdot y + x^{2}\\frac{d(y)}{dx}$.',
  },
  {
    id: 'imp-ex3-example',
    kind: 'example',
    title: 'Example 3: x²y + xy² = 5, find dy/dx',
    prompt: `Find $${D}$ for $x^{2}y + xy^{2} = 5$.`,
    t: 298.4,
    steps: [
      { math: '\\frac{d(x^{2}y)}{dx} + \\frac{d(xy^{2})}{dx} = \\frac{d(5)}{dx}', why: '$\\frac{d}{dx}$ of every term.' },
      {
        math: '\\left(\\frac{d(x^{2})}{dx}\\cdot y + x^{2}\\frac{d(y)}{dx}\\right) + \\left(\\frac{d(x)}{dx}\\cdot y^{2} + x\\cdot\\frac{d(y^{2})}{dx}\\right) = 0',
        why: 'The product rule, one bracket per term; the $5$ goes to $0$.',
      },
      { math: `2xy + x^{2}${D} + y^{2} + x\\cdot 2y${D} = 0`, why: '$\\frac{d(y)}{dx} = \\frac{dy}{dy}\\cdot\\frac{dy}{dx} = \\frac{dy}{dx}$, $\\frac{d(x)}{dx} = 1$ and $\\frac{d(y^{2})}{dx} = 2y\\frac{dy}{dx}$.' },
      { math: `2xy + y^{2} + (2xy + x^{2})${D} = 0`, why: 'The terms with no $\\frac{dy}{dx}$ together; factor $\\frac{dy}{dx}$ out of the rest.' },
      { math: `2xy + y^{2} = (-2xy - x^{2})${D}`, why: 'Move the bracket to the other side: both signs change.' },
      { math: `\\therefore \\frac{2xy + y^{2}}{-2xy - x^{2}} = ${D}`, why: 'Divide both sides by the bracket.' },
    ],
    answer: `${D} = \\frac{2xy + y^{2}}{-2xy - x^{2}}`,
  },
  {
    id: 'imp-ex3-check',
    kind: 'check',
    prompt: 'Which is $\\frac{d(x^{3}y)}{dx}$?',
    choices: [
      { id: 'right', label: `$3x^{2}y + x^{3}${D}$`, correct: true, why: 'Right: the derivative of $x^{3}$ times $y$, plus $x^{3}$ times $\\frac{dy}{dx}$.' },
      { id: 'mult', label: `$3x^{2}${D}$`, correct: false, why: "Not quite. That multiplies the two derivatives; use the product rule." },
      { id: 'half', label: '$3x^{2}y$', correct: false, why: 'Not quite. The second part, $x^{3}\\frac{dy}{dx}$, is missing.' },
    ],
  },

  // ---- chapter 7: Factor out dy/dx and solve (7:00)
  { id: 'imp-solve', kind: 'section', title: 'Factor out dy/dx and solve', chapter: 7 },
  {
    id: 'imp-solve-text',
    kind: 'text',
    md: `Put the terms with no $${D}$ on one side, factor $${D}$ out of the others and move that bracket across, then divide. It is a small pattern for every $y$-term: we differentiate with respect to $x$, so each $y$-term picks up a $${D}$.`,
  },
  { id: 'imp-solve-remember', kind: 'remember', md: 'Moving a bracket to the other side changes the sign of every term in it: $(2xy + x^{2})$ becomes $(-2xy - x^{2})$.' },
  {
    id: 'imp-solve-check',
    kind: 'check',
    prompt: `Solve $4x + (2y - x)${D} = 0$ for $${D}$.`,
    choices: [
      { id: 'right', label: '$\\frac{4x}{x - 2y}$', correct: true, why: 'Right: $4x = (x - 2y)\\frac{dy}{dx}$, then divide by the bracket.' },
      { id: 'sign', label: '$\\frac{4x}{2y - x}$', correct: false, why: 'Not quite. Moving the bracket across changes both of its signs.' },
      { id: 'flip', label: '$\\frac{x - 2y}{4x}$', correct: false, why: 'Not quite. The bracket that multiplies $\\frac{dy}{dx}$ goes on the bottom.' },
    ],
  },
]

export const implicitDifferentiation: Lesson = {
  id: 'mcv4u.u2.implicit-differentiation',
  slug: 'implicit-differentiation',
  title: 'Implicit Differentiation',
  summary: 'Find dy/dx in Leibniz notation when y is mixed in with x, then the slope and the tangent at a point.',
  status: 'ready',
  extension: true,
  video: {
    src: '/media/videos/implicit-differentiation.mp4',
    srcSd: '/media/videos/implicit-differentiation-720p.mp4',
    poster: '/media/posters/implicit-differentiation.jpg',
    captions: '/media/captions/implicit-differentiation.vtt',
    durationSec: 501.7,
    // each chapter starts on the first words of that step
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 8.1, title: 'Example 1: x³ + y³ = 9, find dy/dx' },
      { t: 57.2, title: 'The y-term: d(y³)/dy · dy/dx' },
      { t: 115.9, title: 'Example 2: 3√x + 2/y = 4' },
      { t: 235.4, title: 'The slope at (1, 2)' },
      { t: 261.0, title: 'The tangent line in standard form' },
      { t: 298.4, title: 'Example 3: x²y + xy² = 5, the product rule' },
      { t: 419.9, title: 'Factor out dy/dx and solve' },
    ],
    callouts: [
      // "This will then become 3x squared equals 3y squared dy over dx equals 0" (1:12.8)
      { t: 72.7, until: 79.8, kind: 'correction', text: `It is $3x^{2} + 3y^{2}\\dfrac{dy}{dx} = 0$: plus, not equals.` },
      // "It becomes 3x squared minus equals negative y squared dy over dx" (1:23.8)
      { t: 83.8, until: 92.6, kind: 'correction', text: `Moving the $\\dfrac{dy}{dx}$ term across: $3x^{2} = -3y^{2}\\dfrac{dy}{dx}$` },
      // he stands in front of each line while he writes it
      { t: 152.9, until: 166.2, kind: 'key-step', text: `$3\\dfrac{d(x^{\\frac{1}{2}})}{dx} + 2\\dfrac{d(y^{-1})}{dy}\\cdot\\dfrac{dy}{dx} = \\dfrac{d(4)}{dx}$` },
      { t: 167.3, until: 181.0, kind: 'key-step', text: `$3\\left(\\dfrac{1}{2}x^{-\\frac{1}{2}}\\right) + 2\\left(-y^{-2}\\dfrac{dy}{dx}\\right) = 0$` },
      { t: 190.3, until: 204.0, kind: 'key-step', text: `Move the $\\dfrac{dy}{dx}$ term across:\n$\\dfrac{3}{2}x^{-\\frac{1}{2}} = 2y^{-2}\\dfrac{dy}{dx}$` },
      // "Divide this by 2y squared on both sides" (3:26.1)
      { t: 206.0, until: 213.0, kind: 'correction', text: 'Divide both sides by $2y^{-2}$ (2y to the power $-2$).' },
      // "Because these are both negative, we can just switch their spots"
      { t: 221.1, until: 234.6, kind: 'key-step', text: `$\\dfrac{3x^{-\\frac{1}{2}}}{4y^{-2}} = \\dfrac{3y^{2}}{4\\sqrt{x}}$\nboth powers are negative, so they switch spots` },
      { t: 240.3, until: 254.0, kind: 'key-step', text: `At $(1, 2)$: $\\dfrac{dy}{dx} = \\dfrac{3(2)^{2}}{4\\sqrt{1}} = \\dfrac{12}{4} = 3$` },
      // "Now we have our m and we have two points"
      { t: 261.0, until: 275.0, kind: 'key-step', text: 'The point $(1, 2)$ and any point $(x, y)$ on the line:\n$m = \\dfrac{y_{2} - y_{1}}{x_{2} - x_{1}}$, so $3 = \\dfrac{y - 2}{x - 1}$' },
      { t: 280.6, until: 293.0, kind: 'key-step', text: '$3x - 3 = y - 2$\nStandard form: $3x - y - 1 = 0$' },
      // the product rule lines, written while he blocks the right column
      { t: 343.5, until: 357.0, kind: 'key-step', text: '$\\dfrac{d(x^{2}y)}{dx} = \\dfrac{d(x^{2})}{dx}\\cdot y + x^{2}\\dfrac{d(y)}{dx}$' },
      { t: 358.2, until: 372.0, kind: 'key-step', text: '$\\dfrac{d(xy^{2})}{dx} = \\dfrac{d(x)}{dx}\\cdot y^{2} + x\\dfrac{d(y^{2})}{dx}$' },
      { t: 387.3, until: 396.0, kind: 'key-step', text: '$\\dfrac{d(y)}{dx} = \\dfrac{dy}{dy}\\cdot\\dfrac{dy}{dx} = \\dfrac{dy}{dx}$' },
      { t: 405.0, until: 418.9, kind: 'key-step', text: '$x\\dfrac{d(y^{2})}{dx} = x\\cdot\\dfrac{d(y^{2})}{dy}\\cdot\\dfrac{dy}{dx} = x\\cdot 2y\\dfrac{dy}{dx}$' },
      // "Then on the other side, we can have plus 2xy plus x squared" (both groups stay on the left)
      { t: 428.6, until: 441.0, kind: 'correction', text: 'Both groups stay on the left for now:\n$2xy + y^{2} + (2xy + x^{2})\\dfrac{dy}{dx} = 0$' },
      // "negative 2xy plus x, or minus x squared"
      { t: 444.1, until: 457.6, kind: 'correction', text: 'Moving the bracket changes both signs:\n$2xy + y^{2} = (-2xy - x^{2})\\dfrac{dy}{dx}$' },
      { t: 459.6, until: 472.2, kind: 'key-step', text: '$\\dfrac{2xy + y^{2}}{-2xy - x^{2}} = \\dfrac{dy}{dx}$' },
    ],
  },
  notes: [
    `**Implicit differentiation** finds $${D}$ when $y$ is mixed in with $x$. It is always done in Leibniz notation.`,
    [
      '**1. Apply $\\frac{d}{dx}$ to every term**, on both sides: $\\frac{d(x^{3})}{dx} + \\frac{d(y^{3})}{dx} = \\frac{d(9)}{dx}$.',
      `**2. Differentiate each term.** An $x$-term: the power rule. A constant: $0$. A $y$-term: $\\frac{d(y^{3})}{dy}\\cdot${D} = 3y^{2}${D}$ (the chain rule). A product of $x$ and $y$: the product rule, $\\frac{d(x^{2})}{dx}\\cdot y + x^{2}\\frac{d(y)}{dx}$. Rewrite roots and fractions as powers first.`,
      `**3. Collect:** terms with no $${D}$ on one side; factor $${D}$ out of the others and move them across. Their signs change.`,
      `**4. Divide** by the bracket in front of $${D}$, and switch negative powers to positive ones.`,
    ].join('\n'),
    `**Slope and tangent:** find $${D}$ first, then plug in the point for $m$. Then $m = \\dfrac{y - y_{1}}{x - x_{1}}$, cross-multiply, and move everything to one side: $Ax + By + C = 0$.`,
    `**The examples:** $x^{3} + y^{3} = 9$ gives $${D} = -\\dfrac{x^{2}}{y^{2}}$. $3\\sqrt{x} + \\dfrac{2}{y} = 4$ gives $${D} = \\dfrac{3y^{2}}{4\\sqrt{x}}$, slope $3$ at $(1, 2)$ and the tangent $3x - y - 1 = 0$. $x^{2}y + xy^{2} = 5$ gives $${D} = \\dfrac{2xy + y^{2}}{-2xy - x^{2}}$.`,
    `*Tips from us (not from the video):* $${D}$ can contain both $x$ and $y$; that is a full answer. In standard form, use whole numbers and a positive $x$-term. Any equivalent answer is marked correct here.`,
  ].join('\n\n'),
  skills: [SKILL.sumOfPowers, SKILL.rootsAndFractions, SKILL.products, SKILL.slopeAtPoint, SKILL.tangentLine, SKILL.leibnizLayout, SKILL.errorAnalysis],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts)
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.sumOfPowers, count: 1, difficulty: 1 },
      { skillId: SKILL.leibnizLayout, count: 1, difficulty: 1 },
      { skillId: SKILL.rootsAndFractions, count: 1, difficulty: 2 },
      { skillId: SKILL.products, count: 1, difficulty: 2 },
      { skillId: SKILL.slopeAtPoint, count: 1, difficulty: 2 },
      { skillId: SKILL.tangentLine, count: 1, difficulty: 2 },
      { skillId: SKILL.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: SKILL.products, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can differentiate implicitly in Leibniz notation: d/dx of every term, and d(yⁿ)/dy · dy/dx for every y-term.',
    'I can use the product rule on terms like x²y, factor out dy/dx and solve for it.',
    'I can find the slope at a point and the equation of the tangent in standard form.',
  ],
  notesDoc,
}
