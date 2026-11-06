import type { Lesson, NotesBlock } from '../../types'
import { LOG_B_SKILL_IDS as S } from '../skills/derivative-of-log-b'

/**
 * Derivative of the Logarithmic Function logₐ x — video by the teacher (recorded 2026-11-05), edited from the raw
 * clips IMG_7727_15MB (greeting) and IMG_7727_762MB (see media/edl/derivative-of-log-a.json).
 * Practice skills live in ../skills/derivative-of-log-b.ts and follow the method used in the video.
 * There is no lesson quiz (owner decision): practice, then the unit test and the course exam.
 *
 * The id keeps the planned "log-b" slug (progress key); the video and the title use his letter, a.
 * He builds on the ln and e^x lessons, which are not on the site (their footage is incomplete): the notes
 * quote what he assumes instead of teaching it.
 *
 * Callout times are FINAL-video seconds (source times mapped through
 * media/edl/derivative-of-log-a.render.json) and were checked against frame grabs of the render.
 *
 * notesDoc follows the video chapter by chapter, one example block per board example (Example 3's
 * change of base is its own chapter, so its steps are in the Example 3 block). Text fields are markdown
 * with $latex$; an example's steps[].math and answer are plain LaTeX (no $). [[word]] is a blank on the
 * printable blank notes. Example t = final-video second where it starts.
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'lg-intro', kind: 'section', title: 'Intro', chapter: 0 },
  { id: 'lg-intro-text', kind: 'text', md: 'Today we take derivatives of [[logarithmic]] functions, $y = \\log_{a} b$: base $a$, and $b$ is the inside.' },
  {
    id: 'lg-intro-check',
    kind: 'check',
    prompt: 'In $y = \\log_{4} 5x$, what are the base and the inside?',
    choices: [
      { id: 'right', label: 'Base $4$, inside $5x$', correct: true, why: 'Right: the small number is the base, and the log is of the inside, $5x$.' },
      { id: 'swap', label: 'Base $5x$, inside $4$', correct: false, why: 'Not quite. The base is the small number written low, $4$.' },
      { id: 'five', label: 'Base $5$, inside $4x$', correct: false, why: 'Not quite. The base is $4$; the inside is everything the log is of, $5x$.' },
    ],
  },

  // ---- chapter 1: The rule (0:08)
  { id: 'lg-rule', kind: 'section', title: 'The rule: y = logₐ b → y′ = b′/(b ln a)', chapter: 1 },
  {
    id: 'lg-rule-box',
    kind: 'rule',
    title: 'The derivative of logₐ b',
    md: "$$y = \\log_{a} b \\quad\\Rightarrow\\quad y' = \\frac{1}{b\\ln a}\\cdot b'$$ One over the inside times $\\ln$ of the base, multiplied by the derivative of the inside.",
  },
  {
    id: 'lg-rule-text',
    kind: 'text',
    md: 'It is the exact same as the derivative of $\\ln$. The only difference is that we multiply by this [[ln a]] factor, just like the derivative of $a^{x}$ was $a^{x}$ times $\\ln a$.',
  },
  {
    id: 'lg-rule-remember',
    kind: 'remember',
    md: 'He builds on the $\\ln$ and $e^{x}$ lessons, which aren\'t on the site yet: "the exact same as when we were taking the derivatives of ln", and "when we had e to the x, the derivative was e to the x".',
  },
  {
    id: 'lg-rule-check',
    kind: 'check',
    prompt: "Which is $y'$ for $y = \\log_{6} x$?",
    choices: [
      { id: 'right', label: '$\\frac{1}{x\\ln 6}$', correct: true, why: 'Right: one over the inside times $\\ln 6$, times the derivative of $x$, which is 1.' },
      { id: 'top', label: '$\\frac{\\ln 6}{x}$', correct: false, why: 'Not quite. The $\\ln 6$ goes on the bottom, next to the inside.' },
      { id: 'no-ln', label: '$\\frac{1}{x}$', correct: false, why: 'Not quite. That is the $\\ln$ rule. For base 6, multiply by the $\\ln 6$ factor on the bottom.' },
    ],
  },

  // ---- chapter 2: Example 1 (0:39)
  { id: 'lg-ex1', kind: 'section', title: 'Example 1: y = log₄ 5x', chapter: 2 },
  {
    id: 'lg-ex1-example',
    kind: 'example',
    title: 'Example 1: y = log₄ 5x',
    prompt: "Find $y'$ for $y = \\log_{4} 5x$.",
    t: 39.1,
    steps: [
      { math: "y' = \\frac{1}{5x\\ln 4}\\cdot 5", why: 'One over the inside, $5x$, times $\\ln 4$, multiplied by the derivative of $5x$, which is $5$.' },
      { math: "\\therefore y' = \\frac{1}{x\\ln 4}", why: 'These 5s cancel out.' },
    ],
    answer: "y' = \\frac{1}{x\\ln 4}",
  },
  { id: 'lg-ex1-text', kind: 'text', md: 'The $5$ on the bottom and the $5$ from the derivative of $5x$ [[cancel]] out.' },
  {
    id: 'lg-ex1-check',
    kind: 'check',
    prompt: "Which is $y'$ for $y = \\log_{3} 7x$?",
    choices: [
      { id: 'right', label: '$\\frac{1}{x\\ln 3}$', correct: true, why: 'Right: $\\frac{1}{7x\\ln 3}\\cdot 7$, and the 7s cancel.' },
      { id: 'inner', label: '$\\frac{1}{7x\\ln 3}$', correct: false, why: 'Not quite. Multiply by the derivative of $7x$, which is 7; then the 7s cancel.' },
      { id: 'seven', label: '$\\frac{7}{x\\ln 3}$', correct: false, why: 'Not quite. The 7 on top cancels with the 7 on the bottom.' },
    ],
  },

  // ---- chapter 3: Example 2 (0:58)
  { id: 'lg-ex2', kind: 'section', title: 'Example 2: y = log₃(5x² − 2x)', chapter: 3 },
  {
    id: 'lg-ex2-text',
    kind: 'text',
    md: 'In Leibniz notation: $d$ of the whole function over $d$ of the inside, multiplied by $d$ of the inside over $dx$.',
  },
  {
    id: 'lg-ex2-example',
    kind: 'example',
    title: 'Example 2: y = log₃(5x² − 2x)',
    prompt: 'Find $\\frac{dy}{dx}$ for $y = \\log_{3}\\left(5x^{2} - 2x\\right)$ using Leibniz notation.',
    t: 57.8,
    steps: [
      {
        math: '\\frac{dy}{dx} = \\frac{d\\left(\\log_{3}\\left(5x^{2} - 2x\\right)\\right)}{d\\left(5x^{2} - 2x\\right)}\\cdot\\frac{d\\left(5x^{2} - 2x\\right)}{dx}',
        why: 'Our chain rule in Leibniz notation. The inside is $5x^{2} - 2x$.',
      },
      {
        math: '= \\frac{1}{\\left(5x^{2} - 2x\\right)\\ln 3}\\cdot\\left(10x - 2\\right)',
        why: 'One over the inside, multiplied by the factor $\\ln 3$ because our base is 3. Then the power rule on the inside: $10x - 2$.',
      },
      { math: '\\therefore \\frac{dy}{dx} = \\frac{10x - 2}{\\left(5x^{2} - 2x\\right)\\ln 3}', why: 'If you want, put it on top.' },
    ],
    answer: '\\frac{dy}{dx} = \\frac{10x - 2}{\\left(5x^{2} - 2x\\right)\\ln 3}',
  },
  { id: 'lg-ex2-remember', kind: 'remember', md: 'The whole inside goes on the bottom, in brackets, next to $\\ln 3$: $\\left(5x^{2} - 2x\\right)\\ln 3$.' },
  {
    id: 'lg-ex2-check',
    kind: 'check',
    prompt: 'For $y = \\log_{5}\\left(x^{2} + 4x\\right)$, which is $\\frac{dy}{dx}$?',
    choices: [
      { id: 'right', label: '$\\frac{2x + 4}{\\left(x^{2} + 4x\\right)\\ln 5}$', correct: true, why: "Right: one over the inside times $\\ln 5$, times the inside's derivative." },
      { id: 'inner', label: '$\\frac{1}{\\left(x^{2} + 4x\\right)\\ln 5}$', correct: false, why: "Not quite. Multiply by the inside's derivative, $2x + 4$." },
      { id: 'top', label: '$\\frac{\\left(2x + 4\\right)\\ln 5}{x^{2} + 4x}$', correct: false, why: 'Not quite. The $\\ln 5$ goes on the bottom.' },
    ],
  },

  // ---- chapter 4: Example 3 (2:06)
  { id: 'lg-ex3', kind: 'section', title: 'Example 3: y = x³ log₅ x', chapter: 4 },
  {
    id: 'lg-ex3-text',
    kind: 'text',
    md: 'Two functions multiplied together, so use the [[product rule]] (he calls it the "power rule" once): the derivative of the first times the second, plus the first times the derivative of the second.',
  },
  {
    id: 'lg-ex3-example',
    kind: 'example',
    title: 'Example 3: y = x³ log₅ x',
    prompt: "Find $y'$ for $y = x^{3}\\log_{5} x$, with natural logarithms only.",
    t: 126.4,
    steps: [
      {
        math: "y' = 3x^{2}\\cdot\\log_{5} x + x^{3}\\left(\\frac{1}{x\\ln 5}\\right)",
        why: 'The derivative of the first, $3x^{2}$, times $\\log_{5} x$; plus $x^{3}$, which stays the same, times the derivative of $\\log_{5} x$. Its inside is $x$, with derivative 1.',
      },
      { math: '= 3x^{2}\\log_{5} x + \\frac{x^{2}}{\\ln 5}', why: 'An $x^{3}$ on top and an $x$ at the bottom: one $x$ cancels, leaving $x^{2}$.' },
      { math: '= \\frac{3x^{2}\\ln x}{\\ln 5} + \\frac{x^{2}}{\\ln 5}', why: 'Change of base on our log: $\\log_{5} x = \\frac{\\ln x}{\\ln 5}$.' },
      { math: "\\therefore y' = \\frac{3x^{2}\\ln x + x^{2}}{\\ln 5}", why: 'Same denominator, so add the two terms.' },
    ],
    answer: "y' = \\frac{3x^{2}\\ln x + x^{2}}{\\ln 5}",
  },
  {
    id: 'lg-ex3-check',
    kind: 'check',
    prompt: "In $3x^{2}\\log_{5} x + x^{3}\\left(\\frac{1}{x\\ln 5}\\right)$, what does the second term simplify to?",
    choices: [
      { id: 'right', label: '$\\frac{x^{2}}{\\ln 5}$', correct: true, why: 'Right: one $x$ cancels with the $x$ on the bottom.' },
      { id: 'x3', label: '$\\frac{x^{3}}{\\ln 5}$', correct: false, why: 'Not quite. The $x$ on the bottom cancels one $x$ from $x^{3}$.' },
      { id: 'five', label: '$\\frac{x^{2}}{5}$', correct: false, why: 'Not quite. The bottom keeps the natural log: $\\ln 5$, not $5$.' },
    ],
  },

  // ---- chapter 5: Change of base (3:13)
  { id: 'lg-cob', kind: 'section', title: 'Change of base: natural logs only', chapter: 5 },
  {
    id: 'lg-cob-rule',
    kind: 'rule',
    title: 'Change of base',
    md: '$$\\log_{a} b = \\frac{\\log_{c} b}{\\log_{c} a}$$ for any base $c$ (on the board he writes $x$ for it). $\\ln$ is just log base $e$, so $\\log_{5} x = \\frac{\\ln x}{\\ln 5}$.',
  },
  {
    id: 'lg-cob-text',
    kind: 'text',
    md: 'After the change of base, both terms have the [[same denominator]], $\\ln 5$, so we can add them into one fraction.',
  },
  { id: 'lg-cob-remember', kind: 'remember', md: 'You can also factor the $x^{2}$ out, but that is not required.' },
  {
    id: 'lg-cob-check',
    kind: 'check',
    prompt: 'Write $\\log_{7} x$ with natural logs.',
    choices: [
      { id: 'right', label: '$\\frac{\\ln x}{\\ln 7}$', correct: true, why: 'Right: the log of the inside over the log of the base.' },
      { id: 'flip', label: '$\\frac{\\ln 7}{\\ln x}$', correct: false, why: 'Not quite. That is upside down: the inside goes on top, the base on the bottom.' },
      { id: 'times', label: '$\\ln 7\\cdot\\ln x$', correct: false, why: 'Not quite. Change of base divides by $\\ln 7$; it does not multiply.' },
    ],
  },

  // ---- chapter 6: Example 4 (4:24)
  { id: 'lg-ex4', kind: 'section', title: 'Example 4: y = log₇ e^(x⁵)', chapter: 6 },
  {
    id: 'lg-ex4-text',
    kind: 'text',
    md: 'Three functions: the log; inside it, $e^{x^{5}}$; and inside that, $x^{5}$. Leibniz notation gets one fraction for each.',
  },
  {
    id: 'lg-ex4-example',
    kind: 'example',
    title: 'Example 4: y = log₇ e^(x⁵)',
    prompt: 'Find $\\frac{dy}{dx}$ for $y = \\log_{7} e^{x^{5}}$.',
    t: 264.2,
    steps: [
      {
        math: '\\frac{dy}{dx} = \\frac{d\\left(\\log_{7} e^{x^{5}}\\right)}{d\\left(e^{x^{5}}\\right)}\\cdot\\frac{d\\left(e^{x^{5}}\\right)}{d\\left(x^{5}\\right)}\\cdot\\frac{d\\left(x^{5}\\right)}{dx}',
        why: 'Three functions, so three fractions.',
      },
      {
        math: '= \\frac{1}{e^{x^{5}}\\ln 7}\\cdot e^{x^{5}}\\cdot 5x^{4}',
        why: 'First: one over $e^{x^{5}}$ times $\\ln 7$, the new addition because the base is 7. Second: the derivative of $e^{x^{5}}$ "is always just going to be" $e^{x^{5}}$. Third: the power rule on $x^{5}$.',
      },
      { math: '\\therefore \\frac{dy}{dx} = \\frac{5x^{4}}{\\ln 7}', why: 'These two $e^{x^{5}}$ cancel out.' },
    ],
    answer: '\\frac{dy}{dx} = \\frac{5x^{4}}{\\ln 7}',
  },
  {
    id: 'lg-ex4-remember',
    kind: 'remember',
    md: 'The middle fraction uses the $e^{x}$ rule from an earlier lesson (not on the site yet): "we know that it\'s always just going to be e x to the power of 5".',
  },
  {
    id: 'lg-ex4-ponder',
    kind: 'ponder',
    prompt: 'Why is there no $e$ in the final answer?',
    reveal: '$e^{x^{5}}$ is on the bottom of the first fraction and is the whole second fraction, so they cancel: $\\frac{1}{e^{x^{5}}\\ln 7}\\cdot e^{x^{5}} = \\frac{1}{\\ln 7}$.',
  },
  {
    id: 'lg-ex4-check',
    kind: 'check',
    prompt: 'For $y = \\log_{2} e^{3x^{2}}$, which is $\\frac{dy}{dx}$?',
    choices: [
      { id: 'right', label: '$\\frac{6x}{\\ln 2}$', correct: true, why: 'Right: the $e^{3x^{2}}$ cancel, leaving the power rule on $3x^{2}$ over $\\ln 2$.' },
      { id: 'no-ln', label: '$6x$', correct: false, why: 'Not quite. Keep the $\\ln 2$ from the first fraction on the bottom.' },
      { id: 'middle', label: '$\\frac{6x}{e^{3x^{2}}\\ln 2}$', correct: false, why: 'Not quite. Multiply by the middle fraction, $e^{3x^{2}}$, too; then the $e$ parts cancel.' },
    ],
  },
]

export const derivativeOfLogB: Lesson = {
  id: 'mcv4u.u3.derivative-of-log-b',
  slug: 'derivative-of-log-b',
  title: 'Derivative of the Logarithmic Function logₐ x',
  summary: 'Differentiate logₐ of a function of x: one over the inside times ln a, times the inside’s derivative. Then use the product rule and change of base to write answers with natural logs only.',
  status: 'ready',
  extension: true,
  video: {
    src: '/media/videos/derivative-of-log-a.mp4',
    srcSd: '/media/videos/derivative-of-log-a-720p.mp4',
    poster: '/media/posters/derivative-of-log-a.jpg',
    captions: '/media/captions/derivative-of-log-a.vtt',
    durationSec: 396,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 7.55, title: 'The rule: y = logₐ b → y′ = b′/(b ln a)' },
      { t: 39.1, title: 'Example 1: y = log₄ 5x' },
      { t: 57.8, title: 'Example 2: y = log₃(5x² − 2x)' },
      { t: 126.4, title: 'Example 3: y = x³ log₅ x' },
      { t: 192.8, title: 'Change of base: natural logs only' },
      { t: 264.2, title: 'Example 4: y = log₇ e^(x⁵)' },
    ],
    callouts: [
      { t: 10.5, until: 17.5, kind: 'key-step', text: "$y = \\log_{a} b \\;\\Rightarrow\\; y' = \\dfrac{1}{b\\ln a}\\cdot b'$" },
      // he never reads Example 1's function aloud
      { t: 39.2, until: 45.5, kind: 'key-step', text: 'Example 1: $y = \\log_{4} 5x$' },
      { t: 51.6, until: 57.5, kind: 'key-step', text: "$y' = \\dfrac{1}{5x\\ln 4}\\cdot 5 = \\dfrac{1}{x\\ln 4}$ (the 5s cancel)" },
      // the board writes "· 10x − 2" without brackets
      { t: 108, until: 115.5, kind: 'correction', text: "Brackets round the inside's derivative:\n$\\dfrac{1}{(5x^{2} - 2x)\\ln 3}\\cdot(10x - 2)$" },
      { t: 119.5, until: 126.2, kind: 'key-step', text: '$\\dfrac{dy}{dx} = \\dfrac{10x - 2}{(5x^{2} - 2x)\\ln 3}$' },
      // "we'll be using our power rule for this example because it follows the form of two functions"
      { t: 131.6, until: 138.5, kind: 'correction', text: 'He means the **product rule**: $y$ is two functions multiplied together.' },
      // "multiplied by the x to the power of 1, which is just x"
      { t: 165.5, until: 172, kind: 'correction', text: "The inside is $x$, and its derivative is $1$: $\\dfrac{1}{x\\ln 5}\\cdot 1$.\nThat's why he just closes the bracket." },
      // "an x cubed and x squared at the bottom": the bottom has an x
      { t: 172.3, until: 179, kind: 'correction', text: 'One $x$ cancels: $x^{3}\\cdot\\dfrac{1}{x\\ln 5} = \\dfrac{x^{2}}{\\ln 5}$' },
      { t: 186, until: 192.6, kind: 'key-step', text: "$y' = 3x^{2}\\log_{5} x + \\dfrac{x^{2}}{\\ln 5}$" },
      // the board's change of base uses x, the variable's letter, as the new base
      { t: 206, until: 213.5, kind: 'key-step', text: 'Change of base: $\\log_{a} b = \\dfrac{\\log_{c} b}{\\log_{c} a}$ for any base $c$\n(on the board, $c$ is written $x$)' },
      { t: 226, until: 233, kind: 'key-step', text: 'With base $e$: $\\log_{5} x = \\dfrac{\\ln x}{\\ln 5}$' },
      { t: 252, until: 261, kind: 'key-step', text: "$y' = \\dfrac{3x^{2}\\ln x + x^{2}}{\\ln 5}$" },
      { t: 265.5, until: 272, kind: 'key-step', text: 'Example 4: $y = \\log_{7} e^{x^{5}}$' },
      {
        t: 320,
        until: 327,
        kind: 'key-step',
        text: '$\\dfrac{dy}{dx} = \\dfrac{d\\left(\\log_{7} e^{x^{5}}\\right)}{d\\left(e^{x^{5}}\\right)}\\cdot\\dfrac{d\\left(e^{x^{5}}\\right)}{d\\left(x^{5}\\right)}\\cdot\\dfrac{d\\left(x^{5}\\right)}{dx}$',
      },
      { t: 352, until: 358, kind: 'key-step', text: '$= \\dfrac{1}{e^{x^{5}}\\ln 7}\\cdot e^{x^{5}}\\cdot 5x^{4}$' },
      { t: 359, until: 366.5, kind: 'key-step', text: '$\\dfrac{dy}{dx} = \\dfrac{5x^{4}}{\\ln 7}$' },
    ],
  },
  notes: [
    "**The rule:** $y = \\log_{a} b$ gives $y' = \\frac{1}{b\\ln a}\\cdot b'$: one over the inside times $\\ln$ of the base, multiplied by the derivative of the inside. It is the derivative of $\\ln$ with an extra $\\ln a$ factor.",
    "**A number times $x$ inside cancels:** $\\log_{4} 5x$ gives $\\frac{1}{5x\\ln 4}\\cdot 5 = \\frac{1}{x\\ln 4}$.",
    "**Leibniz notation:** $\\frac{dy}{dx} = \\frac{d(\\log_{a} g)}{d(g)}\\cdot\\frac{d(g)}{dx} = \\frac{1}{g\\ln a}\\cdot g'$; if you want, put $g'$ on top.",
    "**Products:** the product rule, then cancel. For natural logs only, use change of base, $\\log_{a} b = \\frac{\\ln b}{\\ln a}$, and add over the same denominator. Factoring out is not required.",
    '**Three functions:** three Leibniz fractions. In $\\log_{a} e^{g}$ the $e^{g}$ cancels.',
    "**What he assumes** (from the $\\ln$ and $e^{x}$ lessons, not on the site yet): the log rule is \"the exact same as when we were taking the derivatives of ln\", plus the $\\ln a$ factor; and the derivative of $e^{x^{5}}$ \"is always just going to be\" $e^{x^{5}}$.",
    '*From us (not in the video):* tests often ask for "natural logarithms only" and "factored form": $\\frac{10x - 2}{(5x^{2} - 2x)\\ln 3} = \\frac{2(5x - 1)}{(5x^{2} - 2x)\\ln 3}$. Any equivalent answer is marked correct here; type $\\ln 3$ as $\\ln(3)$.',
  ].join('\n\n'),
  skills: [S.rule, S.chain, S.productNaturalLogs, S.tripleChain, S.errorAnalysis],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts).
  // Shapes like the class's Day 4 handout and Unit 3 test: log_b(kx) and log_b(linear) one-liners,
  // log_b(polynomial) in Leibniz layout, a product with natural logs only, and a triple chain.
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: S.rule, count: 1, difficulty: 1 },
      { skillId: S.rule, count: 1, difficulty: 2 },
      { skillId: S.chain, count: 1, difficulty: 1 },
      { skillId: S.chain, count: 1, difficulty: 2 },
      { skillId: S.productNaturalLogs, count: 1, difficulty: 1 },
      { skillId: S.tripleChain, count: 1, difficulty: 1 },
      { skillId: S.tripleChain, count: 1, difficulty: 2 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: S.productNaturalLogs, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can differentiate logₐ of a function of x: one over the inside times ln a, times the inside’s derivative.',
    'I can write the chain rule for logₐ in Leibniz notation and put the derivative on top.',
    'I can use the product rule with logₐ and change of base to give an answer with natural logs only.',
    'I can break logₐ of e to a power into three Leibniz fractions and cancel.',
  ],
  notesDoc,
}
