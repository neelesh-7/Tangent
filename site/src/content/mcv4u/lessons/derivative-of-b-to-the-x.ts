import type { Lesson, NotesBlock } from '../../types'
import { B_TO_THE_X_SKILL_IDS as S } from '../skills/derivative-of-b-to-the-x'

/**
 * Derivative of the Exponential Function aˣ — video by the teacher (recorded 2026-11-05), edited from the raw
 * clips IMG_7725_15MB (greeting), IMG_7726_230MB and IMG_7726_323MB (see media/edl/derivative-of-a-to-the-x.json).
 * Practice skills live in ../skills/derivative-of-b-to-the-x.ts and follow the method used in the video.
 * There is no lesson quiz (owner decision): practice, then the unit test and the course exam.
 *
 * The id keeps the planned "b-to-the-x" slug (progress key); the video and the title use his letter, a.
 * He builds on an e^x lesson and an ln lesson that are not on the site (their footage is incomplete):
 * the notes quote what he assumes instead of teaching it.
 *
 * Callout times are FINAL-video seconds (source times mapped through
 * media/edl/derivative-of-a-to-the-x.render.json) and were checked against frame grabs of the render.
 *
 * notesDoc follows the video chapter by chapter, one example block per board example. Text fields are
 * markdown with $latex$; an example's steps[].math and answer are plain LaTeX (no $). [[word]] is a blank
 * on the printable blank notes. Example t = final-video second where it starts.
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'ax-intro', kind: 'section', title: 'Intro', chapter: 0 },
  {
    id: 'ax-intro-text',
    kind: 'text',
    md: 'Today we take derivatives of [[exponential]] functions, $y = a^{x}$: the base $a$ is a number and the variable is in the power.',
  },
  {
    id: 'ax-intro-check',
    kind: 'check',
    prompt: 'In $y = 5^{x}$, where is the variable?',
    choices: [
      { id: 'right', label: 'In the power', correct: true, why: 'Right: the base is the number 5 and $x$ is the power.' },
      { id: 'base', label: 'In the base', correct: false, why: 'Not quite. The base is the number 5; the $x$ is up in the power.' },
      { id: 'none', label: 'Nowhere: $5^{x}$ is a constant', correct: false, why: 'Not quite. $5^{x}$ changes as $x$ changes, so it is not a constant.' },
    ],
  },

  // ---- chapter 1: The rule (0:08)
  { id: 'ax-rule', kind: 'section', title: 'The rule: y = aˣ → y′ = aˣ ln a', chapter: 1 },
  { id: 'ax-rule-box', kind: 'rule', title: 'The derivative of aˣ', md: "$$y = a^{x} \\quad\\Rightarrow\\quad y' = a^{x}\\ln a$$ Keep $a^{x}$ and multiply by the factor $\\ln a$." },
  {
    id: 'ax-rule-text',
    kind: 'text',
    md: 'It is very close to what $e$ was. The only difference: when $y = a^{x}$, the derivative is $a^{x}$ multiplied by a [[factor]]. This factor is $\\ln a$, or "ln whatever number you have".',
  },
  {
    id: 'ax-rule-remember',
    kind: 'remember',
    md: "He builds on the $e^{x}$ lesson, which isn't on the site yet. His board shows it: $y = e^{x}$ gives $y' = e^{x}$. For $a^{x}$, add the factor $\\ln a$.",
  },
  {
    id: 'ax-rule-check',
    kind: 'check',
    prompt: 'Which is the derivative of $y = 7^{x}$?',
    choices: [
      { id: 'right', label: '$7^{x}\\ln 7$', correct: true, why: 'Right: keep $7^{x}$ and multiply by the factor $\\ln 7$.' },
      { id: 'power', label: '$x\\cdot 7^{x-1}$', correct: false, why: 'Not quite. That is the power rule, for $x^{n}$. Here the variable is in the power.' },
      { id: 'no-ln', label: '$7^{x}$', correct: false, why: 'Not quite. That is the $e^{x}$ rule. For $7^{x}$, multiply by the factor $\\ln 7$.' },
    ],
  },

  // ---- chapter 2: Example 1 (0:32)
  { id: 'ax-ex1', kind: 'section', title: 'Example 1: y = 5ˣ', chapter: 2 },
  {
    id: 'ax-ex1-example',
    kind: 'example',
    title: 'Example 1: y = 5ˣ',
    prompt: "Find $y'$ for $y = 5^{x}$.",
    t: 32.5,
    steps: [
      { math: 'y = 5^{x}', why: 'Here $a = 5$. (He fixes the board first: "there should be 5 to the x".)' },
      { math: "\\therefore y' = 5^{x}\\ln 5", why: 'Keep $5^{x}$ and multiply by the factor $\\ln 5$.' },
    ],
    answer: "y' = 5^{x}\\ln 5",
  },
  {
    id: 'ax-ex1-check',
    kind: 'check',
    prompt: 'What is the factor for $y = 12^{x}$?',
    choices: [
      { id: 'right', label: '$\\ln 12$', correct: true, why: 'Right: "ln whatever number you have", here 12.' },
      { id: 'twelve', label: '$12$', correct: false, why: 'Not quite. The factor is the natural log of the base, $\\ln 12$, not the base itself.' },
      { id: 'lnx', label: '$\\ln x$', correct: false, why: 'Not quite. The factor is $\\ln$ of the base, the number 12.' },
    ],
  },

  // ---- chapter 3: Example 2 (0:46)
  { id: 'ax-ex2', kind: 'section', title: 'Example 2: y = 3^(2x² − 7)', chapter: 3 },
  {
    id: 'ax-ex2-text',
    kind: 'text',
    md: 'When the power is a function of $x$, use [[Leibniz]] notation, our chain rule: $d$ of the whole function over $d$ of the power, multiplied by $d$ of the power over $dx$.',
  },
  {
    id: 'ax-ex2-example',
    kind: 'example',
    title: 'Example 2: y = 3^(2x² − 7)',
    prompt: 'Find $\\frac{dy}{dx}$ for $y = 3^{2x^{2}-7}$ using Leibniz notation.',
    t: 45.8,
    steps: [
      {
        math: '\\frac{dy}{dx} = \\frac{d\\left(3^{2x^{2}-7}\\right)}{d\\left(2x^{2}-7\\right)}\\cdot\\frac{d\\left(2x^{2}-7\\right)}{dx}',
        why: 'Our chain rule in Leibniz notation. The inside is the power, $2x^{2} - 7$.',
      },
      {
        math: '= 3^{2x^{2}-7}\\cdot\\ln 3\\cdot 4x',
        why: 'First fraction: the rule for $a^{x}$ with the inside as the variable, $3^{2x^{2}-7}$ times $\\ln 3$. Second: the power rule on $2x^{2} - 7$ gives $4x$; the $-7$ is a constant, so it goes to $0$.',
      },
      {
        math: '\\therefore \\frac{dy}{dx} = \\ln 3\\left(3^{2x^{2}-7}\\right)(4x)',
        why: 'You could keep it like that, or write it with brackets. He keeps the $\\ln 3$ in front.',
      },
    ],
    answer: '\\frac{dy}{dx} = \\ln 3\\left(3^{2x^{2}-7}\\right)(4x)',
  },
  { id: 'ax-ex2-remember', kind: 'remember', md: 'A constant in the power goes to $0$ in its derivative: $\\frac{d(2x^{2} - 7)}{dx} = 4x$.' },
  {
    id: 'ax-ex2-ponder',
    kind: 'ponder',
    prompt: 'In Example 2, what is lost if you stop after the first fraction?',
    reveal: 'The derivative of the power, $4x$. The chain rule multiplies by $\\frac{d(2x^{2} - 7)}{dx}$ too.',
  },
  {
    id: 'ax-ex2-check',
    kind: 'check',
    prompt: 'For $y = 4^{x^{3} + 2x}$, what is the second fraction, $\\frac{d(x^{3} + 2x)}{dx}$?',
    choices: [
      { id: 'right', label: '$3x^{2} + 2$', correct: true, why: 'Right: the power rule on the inside.' },
      { id: 'first', label: '$4^{x^{3} + 2x}\\ln 4$', correct: false, why: 'Not quite. That is the first fraction, the whole function over $d$ of the power.' },
      { id: 'kept', label: '$3x^{2} + 2x$', correct: false, why: 'Not quite. With the power rule, $2x$ goes to $2$.' },
    ],
  },

  // ---- chapter 4: Example 3 (1:55)
  { id: 'ax-ex3', kind: 'section', title: 'Example 3: y = x²·2ˣ', chapter: 4 },
  {
    id: 'ax-ex3-text',
    kind: 'text',
    md: "Two functions multiplied together, so use our [[product rule]]: the first function's derivative times the second function, plus the first function times the second function's derivative.",
  },
  { id: 'ax-ex3-rule', kind: 'rule', title: 'The product rule', md: "$$(f\\cdot g)' = f'g + fg'$$" },
  {
    id: 'ax-ex3-example',
    kind: 'example',
    title: 'Example 3: y = x²·2ˣ',
    prompt: "Find $y'$ for $y = x^{2}\\cdot 2^{x}$.",
    t: 115.1,
    steps: [
      {
        math: "y' = 2x\\cdot 2^{x} + x^{2}\\cdot 2^{x}\\ln 2",
        why: "The first function's derivative, $2x$, times the second, $2^{x}$; plus the first, $x^{2}$, times the second's derivative, $2^{x}\\ln 2$.",
      },
      { math: "\\therefore y' = x\\cdot 2^{x}\\left(2 + x\\ln 2\\right)", why: 'If we want, factor out $x\\cdot 2^{x}$: the first term leaves $2$, the second leaves $x\\ln 2$.' },
    ],
    answer: "y' = x\\cdot 2^{x}\\left(2 + x\\ln 2\\right)",
  },
  { id: 'ax-ex3-remember', kind: 'remember', md: 'Each line is $y\'$: "this is all obviously y prime, I should have included that."' },
  {
    id: 'ax-ex3-check',
    kind: 'check',
    prompt: "For $y = x^{3}\\cdot 5^{x}$, which is $y'$?",
    choices: [
      { id: 'right', label: '$3x^{2}\\cdot 5^{x} + x^{3}\\cdot 5^{x}\\ln 5$', correct: true, why: "Right: first's derivative times the second, plus the first times the second's derivative." },
      { id: 'times', label: '$3x^{2}\\cdot 5^{x}\\ln 5$', correct: false, why: 'Not quite. That multiplies the two derivatives. The product rule adds two products.' },
      { id: 'no-ln', label: '$3x^{2}\\cdot 5^{x} + x^{3}\\cdot 5^{x}$', correct: false, why: "Not quite. The second's derivative needs the factor $\\ln 5$." },
    ],
  },

  // ---- chapter 5: Example 4 (2:43)
  { id: 'ax-ex4', kind: 'section', title: 'Example 4: y = 8^(ln 2x³)', chapter: 5 },
  {
    id: 'ax-ex4-text',
    kind: 'text',
    md: 'With a lot of powers, use Leibniz notation to break it down, one fraction for each layer. Here there are three layers, so it is a [[triple chain rule]].',
  },
  {
    id: 'ax-ex4-example',
    kind: 'example',
    title: 'Example 4: y = 8^(ln 2x³)',
    prompt: 'Find $\\frac{dy}{dx}$ for $y = 8^{\\ln 2x^{3}}$.',
    t: 162.9,
    steps: [
      {
        math: '\\frac{dy}{dx} = \\frac{d\\left(8^{\\ln 2x^{3}}\\right)}{d\\left(\\ln 2x^{3}\\right)}\\cdot\\frac{d\\left(\\ln 2x^{3}\\right)}{d\\left(2x^{3}\\right)}\\cdot\\frac{d\\left(2x^{3}\\right)}{dx}',
        why: 'The outside is 8 to a power. Inside it is $\\ln 2x^{3}$, and inside that is $2x^{3}$.',
      },
      {
        math: '= \\left(8^{\\ln 2x^{3}}\\cdot\\ln 8\\right)\\left(\\frac{1}{2x^{3}}\\right)\\left(6x^{2}\\right)',
        why: 'First: keep $8^{\\ln 2x^{3}}$, times $\\ln 8$. Second: $\\frac{1}{2x^{3}}$, "what happened when we take the derivative of ln". Third: 2 times the power rule on $x^{3}$, $6x^{2}$.',
      },
      {
        math: '\\therefore \\frac{dy}{dx} = \\frac{3\\ln 8\\left(8^{\\ln 2x^{3}}\\right)}{x}',
        why: 'Multiply and reduce: the 2 with the 6 gives 3, and $x^{2}$ over $x^{3}$ leaves one $x$ on the bottom.',
      },
    ],
    answer: '\\frac{dy}{dx} = \\frac{3\\ln 8\\left(8^{\\ln 2x^{3}}\\right)}{x}',
  },
  {
    id: 'ax-ex4-remember',
    kind: 'remember',
    md: 'The middle fraction uses the derivative of $\\ln$ from an earlier lesson (not on the site yet): $\\frac{d(\\ln 2x^{3})}{d(2x^{3})} = \\frac{1}{2x^{3}}$.',
  },
  {
    id: 'ax-ex4-ponder',
    kind: 'ponder',
    prompt: 'He says this is "pretty similar to our exponent e to the x case". What is the one thing $a^{x}$ adds?',
    reveal: 'The factor $\\ln$ of the base: "all that we have to do now is add that factor of ln of whatever number".',
  },
  {
    id: 'ax-ex4-check',
    kind: 'check',
    prompt: 'For $y = 6^{\\ln x^{4}}$, which is the middle fraction, $\\frac{d(\\ln x^{4})}{d(x^{4})}$?',
    choices: [
      { id: 'right', label: '$\\frac{1}{x^{4}}$', correct: true, why: 'Right: one over the inside, from the derivative of $\\ln$.' },
      { id: 'last', label: '$4x^{3}$', correct: false, why: 'Not quite. That is the last fraction, the power rule on $x^{4}$.' },
      { id: 'first', label: '$6^{\\ln x^{4}}\\ln 6$', correct: false, why: 'Not quite. That is the first fraction.' },
    ],
  },
]

export const derivativeOfBToTheX: Lesson = {
  id: 'mcv4u.u3.derivative-of-b-to-the-x',
  slug: 'derivative-of-b-to-the-x',
  title: 'Derivative of the Exponential Function aˣ',
  summary: 'Differentiate aˣ by multiplying by ln a, use the chain rule in Leibniz notation when the power is a function of x, and use the product rule with aˣ.',
  status: 'ready',
  video: {
    src: '/media/videos/derivative-of-a-to-the-x.mp4',
    srcSd: '/media/videos/derivative-of-a-to-the-x-720p.mp4',
    poster: '/media/posters/derivative-of-a-to-the-x.jpg',
    captions: '/media/captions/derivative-of-a-to-the-x.vtt',
    durationSec: 286.7,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 7.95, title: 'The rule: y = aˣ → y′ = aˣ ln a' },
      { t: 32.5, title: 'Example 1: y = 5ˣ' },
      { t: 45.8, title: 'Example 2: y = 3^(2x² − 7)' },
      { t: 115.1, title: 'Example 3: y = x²·2ˣ' },
      { t: 162.9, title: 'Example 4: y = 8^(ln 2x³)' },
    ],
    callouts: [
      // the board's "y = a^x ln a" gets its prime at ~0:15.8, as he says "y prime"
      { t: 8.2, until: 15.8, kind: 'correction', text: "The rule's second line is $y' = a^{x}\\ln a$: he adds the prime here." },
      // his e^x note from the cut false start is on the board until he erases it (~0:24.5)
      { t: 21.8, until: 28.6, kind: 'key-step', text: "For $e^{x}$: $y' = e^{x}$\nFor $a^{x}$: $y' = a^{x}$ multiplied by the factor $\\ln a$" },
      // the board reads "y = 5x" until he fixes it (0:35.4–0:38.6)
      { t: 32.6, until: 38.8, kind: 'correction', text: 'Example 1 is $y = 5^{x}$: he fixes the board\'s "5x" here.' },
      { t: 40, until: 45.5, kind: 'correction', text: "He reads $5^{x}$ as \"5x\": $y' = 5^{x}\\ln 5$." },
      // the Leibniz set-up is complete and visible from ~1:24
      {
        t: 84.5,
        until: 91,
        kind: 'key-step',
        text: '$\\dfrac{dy}{dx} = \\dfrac{d\\left(3^{2x^{2}-7}\\right)}{d\\left(2x^{2}-7\\right)}\\cdot\\dfrac{d\\left(2x^{2}-7\\right)}{dx}$',
      },
      { t: 101, until: 107.5, kind: 'key-step', text: '$= 3^{2x^{2}-7}\\cdot\\ln 3\\cdot 4x$' },
      { t: 108, until: 115, kind: 'key-step', text: '$= \\ln 3\\left(3^{2x^{2}-7}\\right)(4x)$' },
      // "which is 2 to the x, log of 2" (src 23.8)
      { t: 137, until: 144.5, kind: 'correction', text: 'He says "log of 2": the factor is $\\ln 2$, as on the board.\n$(2^{x})\' = 2^{x}\\ln 2$' },
      { t: 145, until: 151.5, kind: 'key-step', text: "$y' = 2x\\cdot 2^{x} + x^{2}\\cdot 2^{x}\\ln 2$" },
      { t: 157, until: 162.8, kind: 'key-step', text: "$y' = x\\cdot 2^{x}\\left(2 + x\\ln 2\\right)$" },
      // he reads the power as "ln 2x to the power of 3"
      { t: 163, until: 169.5, kind: 'key-step', text: 'Example 4: $y = 8^{\\ln\\left(2x^{3}\\right)}$' },
      {
        t: 213,
        until: 220,
        kind: 'key-step',
        text: '$\\dfrac{dy}{dx} = \\dfrac{d\\left(8^{\\ln 2x^{3}}\\right)}{d\\left(\\ln 2x^{3}\\right)}\\cdot\\dfrac{d\\left(\\ln 2x^{3}\\right)}{d\\left(2x^{3}\\right)}\\cdot\\dfrac{d\\left(2x^{3}\\right)}{dx}$',
      },
      { t: 246, until: 252, kind: 'key-step', text: '$= \\left(8^{\\ln 2x^{3}}\\cdot\\ln 8\\right)\\left(\\dfrac{1}{2x^{3}}\\right)\\left(6x^{2}\\right)$' },
      // "this 3 which with this x squared" means x³ with x²
      { t: 252, until: 259, kind: 'correction', text: 'Reduce: $\\dfrac{6x^{2}}{2x^{3}} = \\dfrac{3}{x}$ ("this 3" is the $x^{3}$).' },
      // he reads the answer as "8 ln 2x to the x cubed"
      { t: 262, until: 271, kind: 'key-step', text: '$\\dfrac{dy}{dx} = \\dfrac{3\\ln 8\\left(8^{\\ln 2x^{3}}\\right)}{x}$' },
    ],
  },
  notes: [
    "**The rule:** $y = a^{x}$ gives $y' = a^{x}\\ln a$. Keep $a^{x}$ and multiply by the factor $\\ln a$ (\"ln whatever number you have\").",
    '**A power that is a function of $x$:** Leibniz notation, our chain rule: $\\frac{dy}{dx} = \\frac{d(a^{g})}{d(g)}\\cdot\\frac{d(g)}{dx} = a^{g}\\cdot\\ln a\\cdot g\'$. A constant in the power goes to $0$. Then keep $\\ln a$ in front, with brackets: $\\ln 3\\left(3^{2x^{2}-7}\\right)(4x)$.',
    "**Products:** the product rule, first′ · second + first · second′, then (if you want) factor out what both terms share: $x\\cdot 2^{x}(2 + x\\ln 2)$.",
    '**Many layers:** one Leibniz fraction per layer (a triple chain rule), multiply them together, and reduce.',
    "**What he assumes** (from the $e^{x}$ and $\\ln$ lessons, not on the site yet): for $e^{x}$ the derivative is $e^{x}$ (his board: $y = e^{x}$, $y' = e^{x}$; \"it's very close, similar to what e was\"), and in Example 4, $\\frac{d(\\ln 2x^{3})}{d(2x^{3})} = \\frac{1}{2x^{3}}$, \"because that's what happened when we take the derivative of ln\".",
    '*From us (not in the video):* $\\ln a$ is the natural log (log base $e$); a plain $\\log$ on a test means base 10. Tests usually want the constant factor first, e.g. $(4\\ln 9)\\left(9^{4x+3}\\right)$. Any equivalent answer is marked correct here; type $\\ln 3$ as $\\ln(3)$.',
  ].join('\n\n'),
  skills: [S.rule, S.chain, S.product, S.tripleChain, S.errorAnalysis],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts).
  // Shapes like the class's Day 3 handout and Unit 3 test: bˣ and b^(linear) one-liners, b^(polynomial)
  // in Leibniz layout, a product with bˣ, and b^(ln …).
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: S.rule, count: 1, difficulty: 1 },
      { skillId: S.rule, count: 1, difficulty: 2 },
      { skillId: S.chain, count: 1, difficulty: 1 },
      { skillId: S.chain, count: 1, difficulty: 2 },
      { skillId: S.product, count: 1, difficulty: 1 },
      { skillId: S.product, count: 1, difficulty: 2 },
      { skillId: S.tripleChain, count: 1, difficulty: 1 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: S.tripleChain, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can differentiate aˣ: keep aˣ and multiply by the factor ln a.',
    'I can differentiate a to a power of x with the chain rule in Leibniz notation, writing ln a in front.',
    'I can use the product rule with aˣ and factor out what both terms share.',
    'I can break a^(ln g(x)) into three Leibniz fractions, then multiply and reduce.',
  ],
  notesDoc,
}
