import type { Lesson, NotesBlock } from '../../types'
import { CHAIN_RULE_SKILL_IDS as SKILL } from '../skills/chain-rule'

/**
 * The Chain Rule — video by the teacher (recorded 2026-11-03), edited from three raw clips (see
 * media/edl/chain-rule.json): the intro take IMG_7686(1), the examples clip newbatch1 and the last
 * example newbatch4. Practice skills live in ../skills/chain-rule.ts and follow his method.
 * There is no lesson quiz (owner decision): practice, then the unit test and the course exam.
 *
 * He teaches the chain rule f(g(x))' = f'(g(x))·g'(x) (naming f and g) and the power case
 * n[g(x)]^(n-1)·g'(x), which he says is the only chain-rule case used in this unit, so this one
 * lesson replaces the planned "Function Notation" and "Chain Rule with Power Rule" lessons.
 * Leibniz notation, products and quotients of powers, abstract and nested chains are other lessons.
 *
 * Callout and chapter times are FINAL-video seconds (source times mapped through
 * media/edl/chain-rule.render.json) and were checked against frame grabs of the render.
 * notesDoc follows the video chapter by chapter; [[word]] is a blank on the printable notes.
 */
const EX2_ANSWER = '-20(5x - 2)^{-5} = \\frac{-20}{(5x - 2)^{5}}'
const EX3_ANSWER = '\\frac{3x^{2} + 4}{2\\sqrt{x^{3} + 4x}}'

const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'cr-intro', kind: 'section', title: 'Intro: the chain rule and the power case', chapter: 0 },
  {
    id: 'cr-intro-text',
    kind: 'text',
    md: 'Today we take derivatives using the [[chain rule]]. The board shows its formal definition and its power case. In this unit, the power case is really the only case you will use.',
  },
  { id: 'cr-intro-rule', kind: 'rule', title: 'The chain rule', md: "$$[f(g(x))]' = f'(g(x))\\cdot g'(x)$$" },
  { id: 'cr-intro-pc', kind: 'rule', title: 'The power case', md: "$$\\left([g(x)]^{n}\\right)' = n[g(x)]^{n-1}\\cdot g'(x)$$" },
  {
    id: 'cr-intro-check',
    kind: 'check',
    prompt: 'Which is the power case of the chain rule?',
    choices: [
      { id: 'right', label: "$n[g(x)]^{n-1}\\cdot g'(x)$", correct: true, why: "Right: the power forward, the power lowered by 1, then times $g'(x)$." },
      { id: 'no-inner', label: '$n[g(x)]^{n-1}$', correct: false, why: "Not quite. You also multiply by the derivative of the inside, $g'(x)$." },
      { id: 'inner', label: "$n[g'(x)]^{n-1}$", correct: false, why: "Not quite. The inside stays as $g(x)$; $g'(x)$ is a separate factor." },
    ],
  },

  // ---- chapter 1: What the chain rule says (0:29)
  { id: 'cr-what', kind: 'section', title: 'What the chain rule says', chapter: 1 },
  {
    id: 'cr-what-text',
    kind: 'text',
    md: 'A composite function is a function [[inside]] another function. Its derivative is the derivative of the outside shell, with whatever is inside left in, multiplied by the derivative of the inside.',
  },
  {
    id: 'cr-what-check',
    kind: 'check',
    prompt: 'In $(x^{2} + 1)^{3}$, what is the inside function?',
    choices: [
      { id: 'right', label: '$x^{2} + 1$', correct: true, why: 'Right: it is inside the bracket, under the power.' },
      { id: 'outer', label: '$x^{3}$', correct: false, why: 'Not quite. The power of 3 is the outside shell.' },
      { id: 'prime', label: '$2x$', correct: false, why: 'Not quite. That is the derivative of the inside.' },
    ],
  },

  // ---- chapter 2: Why the power case (0:59)
  { id: 'cr-why', kind: 'section', title: 'Why the power case', chapter: 2 },
  {
    id: 'cr-why-text',
    kind: 'text',
    md: 'Until more calculus topics are added, every chain-rule question in this unit falls under the power case: a bracket raised to a power. So the outside function is always a power, $x^{n}$.',
  },
  { id: 'cr-why-remember', kind: 'remember', md: "The power case is the chain rule with the outside $f(x) = x^{n}$: then $f'(g(x)) = n[g(x)]^{n-1}$, times $g'(x)$." },
  {
    id: 'cr-why-check',
    kind: 'check',
    prompt: 'Which of these needs the power case?',
    choices: [
      { id: 'right', label: '$(2x + 5)^{6}$', correct: true, why: 'Right: a whole bracket raised to a power.' },
      { id: 'power', label: '$x^{6} + 5$', correct: false, why: 'Not quite. There is no bracket under the power, so the power rule alone does it.' },
      { id: 'product', label: '$(x + 1)(x - 4)$', correct: false, why: 'Not quite. That is a product of two brackets.' },
    ],
  },

  // ---- chapter 3: Example 1 (1:40)
  { id: 'cr-ex1', kind: 'section', title: 'Example 1: y = (2x² − 3x)⁵', chapter: 3 },
  {
    id: 'cr-ex1-text',
    kind: 'text',
    md: 'First name the two functions. $g(x) = 2x^{2} - 3x$ is the inside, because it is encapsulated by the power of 5, and $f(x) = x^{5}$ is the outside [[shell]].',
  },
  {
    id: 'cr-ex1-example',
    kind: 'example',
    title: 'Example 1: y = (2x² − 3x)⁵',
    prompt: "Find $y'$ for $y = (2x^{2} - 3x)^{5}$.",
    t: 100.0,
    steps: [
      { math: 'f(x) = x^{5} \\qquad g(x) = 2x^{2} - 3x', why: 'Name the outside shell $f$ and the inside $g$.' },
      { math: "f'(x) = 5x^{4}", why: 'Power rule on $f$.' },
      { math: "f'(g(x)) = 5(2x^{2} - 3x)^{4}", why: 'Take the $x$ out of $f\'(x)$ and put $g(x)$ in.' },
      { math: "g'(x) = 4x - 3", why: 'Power rule on the inside.' },
      { math: "\\therefore y' = 5(2x^{2} - 3x)^{4}(4x - 3)", why: "Multiply $f'(g(x))$ by $g'(x)$." },
    ],
    answer: "y' = 5(2x^{2} - 3x)^{4}(4x - 3)",
  },
  {
    id: 'cr-ex1-check',
    kind: 'check',
    prompt: 'For $y = (4x^{2} + 1)^{3}$, which pair is right?',
    choices: [
      { id: 'right', label: '$f(x) = x^{3}$ and $g(x) = 4x^{2} + 1$', correct: true, why: 'Right: the power is the outside, the bracket is the inside.' },
      { id: 'swapped', label: '$f(x) = 4x^{2} + 1$ and $g(x) = x^{3}$', correct: false, why: 'Not quite. That swaps them: the bracket is inside the power.' },
      { id: 'prime', label: '$f(x) = 3x^{2}$ and $g(x) = 4x^{2} + 1$', correct: false, why: "Not quite. $3x^{2}$ is $f'(x)$; $f(x)$ itself is $x^{3}$." },
    ],
  },

  // ---- chapter 4: f′(x), then f′(g(x)) (2:23)
  { id: 'cr-fg', kind: 'section', title: 'f′(x), then f′(g(x)): put g(x) in for x', chapter: 4 },
  {
    id: 'cr-fg-text',
    kind: 'text',
    md: "Take $f'(x) = 5x^{4}$ with the power rule. Then take the $x$ out and put $g(x)$ in its place: $f'(g(x)) = 5(2x^{2} - 3x)^{4}$.",
  },
  {
    id: 'cr-fg-ponder',
    kind: 'ponder',
    prompt: 'He says this is the same logic as finding $f(x + h)$ in first principles. Why?',
    reveal: 'In both, you take the $x$ out of a function and put something else in. There it was $x + h$; here it is the whole inside function, $g(x)$.',
  },
  {
    id: 'cr-fg-check',
    kind: 'check',
    prompt: "If $f'(x) = 4x^{3}$ and $g(x) = 3x - 1$, what is $f'(g(x))$?",
    choices: [
      { id: 'right', label: '$4(3x - 1)^{3}$', correct: true, why: 'Right: every $x$ in $4x^{3}$ is replaced by $3x - 1$.' },
      { id: 'times', label: '$4x^{3}(3x - 1)$', correct: false, why: 'Not quite. Put $g(x)$ in for $x$; do not multiply by it.' },
      { id: 'deriv', label: '$12x^{2}$', correct: false, why: "Not quite. That differentiates $f'(x)$ again." },
    ],
  },

  // ---- chapter 5: g′(x), then multiply (3:14)
  { id: 'cr-mult', kind: 'section', title: 'g′(x), then multiply', chapter: 5 },
  {
    id: 'cr-mult-text',
    kind: 'text',
    md: "The second thing we need is $g'(x)$: $2x^{2} - 3x$ gives $4x - 3$. Then multiply the two pieces: $y' = f'(g(x))\\cdot g'(x) = 5(2x^{2} - 3x)^{4}(4x - 3)$.",
  },
  { id: 'cr-mult-remember', kind: 'remember', md: "The answer is $f'(g(x))$ **times** $g'(x)$. Leaving out $g'(x)$ is the most common slip." },
  {
    id: 'cr-mult-check',
    kind: 'check',
    prompt: "$f'(g(x)) = 3(x^{2} + 4)^{2}$ and $g'(x) = 2x$. What is the derivative?",
    choices: [
      { id: 'right', label: '$6x(x^{2} + 4)^{2}$', correct: true, why: 'Right: $3(x^{2} + 4)^{2}$ times $2x$.' },
      { id: 'forgot', label: '$3(x^{2} + 4)^{2}$', correct: false, why: "Not quite. Multiply by $g'(x) = 2x$ as well." },
      { id: 'inner', label: '$3(2x)^{2}$', correct: false, why: 'Not quite. The inside stays $x^{2} + 4$; $2x$ multiplies at the end.' },
    ],
  },

  // ---- chapter 6: Example 1 is already the power case (4:07)
  { id: 'cr-pc1', kind: 'section', title: 'Example 1 is already the power case', chapter: 6 },
  {
    id: 'cr-pc1-text',
    kind: 'text',
    md: 'Look back at Example 1: the 5 came forward, the power went down by one to 4, and we multiplied by the prime of what was inside. That is exactly the power case, with $n = 5$ and $n - 1 = 4$.',
  },
  {
    id: 'cr-pc1-check',
    kind: 'check',
    prompt: 'With the power case, what is the derivative of $(3x + 2)^{7}$?',
    choices: [
      { id: 'right', label: '$21(3x + 2)^{6}$', correct: true, why: 'Right: $7(3x + 2)^{6}$ times $3$.' },
      { id: 'forgot', label: '$7(3x + 2)^{6}$', correct: false, why: 'Not quite. Multiply by the inside\'s derivative, $3$.' },
      { id: 'power', label: '$21(3x + 2)^{7}$', correct: false, why: 'Not quite. Lower the power by 1: $7 - 1 = 6$.' },
    ],
  },

  // ---- chapter 7: Example 2 with f and g (4:45)
  { id: 'cr-ex2', kind: 'section', title: 'Example 2: h(x) = 1/(5x − 2)⁴ with f and g', chapter: 7 },
  {
    id: 'cr-ex2-text',
    kind: 'text',
    md: 'We don\'t want the bracket in the denominator, so bring it up to the numerator and switch the sign on the power: $h(x) = (5x - 2)^{-4}$. Now the outside is $f(x) = x^{-4}$ and the inside is $g(x) = 5x - 2$.',
  },
  { id: 'cr-ex2-rule', kind: 'rule', title: 'Bringing it up', md: '$$\\frac{1}{[g(x)]^{n}} = [g(x)]^{-n}$$' },
  {
    id: 'cr-ex2-example',
    kind: 'example',
    title: 'Example 2: h(x) = 1/(5x − 2)⁴ with f and g',
    prompt: "Find $h'(x)$ for $h(x) = \\dfrac{1}{(5x - 2)^{4}}$.",
    t: 284.6,
    steps: [
      { math: 'h(x) = (5x - 2)^{-4}', why: 'Bring it up to the numerator and switch the sign on the power.' },
      { math: 'f(x) = x^{-4} \\qquad g(x) = 5x - 2', why: 'The inside is $5x - 2$; the outside shell is the power $-4$.' },
      { math: "f'(x) = -4x^{-5}", why: 'Bring the $-4$ forward and subtract 1: $-4 - 1 = -5$.' },
      { math: "f'(g(x)) = -4(5x - 2)^{-5}", why: 'Take the $x$ out and put $g(x)$ in.' },
      { math: "g'(x) = 5", why: 'Power rule; the $-2$ goes to $0$.' },
      { math: `\\therefore h'(x) = ${EX2_ANSWER}`, why: 'Multiply: $-4 \\cdot 5 = -20$. If you want, write the negative power as a fraction.' },
    ],
    answer: `h'(x) = ${EX2_ANSWER}`,
  },
  {
    id: 'cr-ex2-check',
    kind: 'check',
    prompt: 'Rewrite $\\dfrac{1}{(2x + 3)^{5}}$ as a power.',
    choices: [
      { id: 'right', label: '$(2x + 3)^{-5}$', correct: true, why: 'Right: bringing it up switches the sign of the power.' },
      { id: 'sign', label: '$(2x + 3)^{5}$', correct: false, why: 'Not quite. Moving it to the numerator switches the sign: $-5$.' },
      { id: 'front', label: '$-(2x + 3)^{5}$', correct: false, why: 'Not quite. The negative goes on the power, not in front.' },
    ],
  },

  // ---- chapter 8: Example 2 with the power case (6:43)
  { id: 'cr-ex2pc', kind: 'section', title: 'Example 2 with the power case', chapter: 8 },
  {
    id: 'cr-ex2pc-text',
    kind: 'text',
    md: "With the power case we don't need $f$ and $g$ at all. Bring the $-4$ forward, keep $5x - 2$ inside, subtract 1 from the power, and multiply by $g'(x) = 5$: the exact same answer in far fewer steps.",
  },
  {
    id: 'cr-ex2pc-example',
    kind: 'example',
    title: 'Example 2 with the power case',
    prompt: "Find $h'(x)$ for $h(x) = \\dfrac{1}{(5x - 2)^{4}}$ with the power case.",
    t: 402.5,
    steps: [
      { math: 'h(x) = (5x - 2)^{-4}', why: 'The same first step: bring it up to the numerator.' },
      { math: "h'(x) = -4(5x - 2)^{-5}\\cdot 5", why: 'Power case: the $-4$ forward, the inside kept, $-4 - 1 = -5$, times the derivative of the inside.' },
      { math: `\\therefore h'(x) = ${EX2_ANSWER}`, why: 'Multiply the numbers. On the board these lines continue from $h(x) =$; they are $h\'(x)$.' },
    ],
    answer: `h'(x) = ${EX2_ANSWER}`,
  },
  {
    id: 'cr-ex2pc-check',
    kind: 'check',
    prompt: 'With the power case, what is the derivative of $\\dfrac{1}{(3x - 1)^{2}}$?',
    choices: [
      { id: 'right', label: '$-6(3x - 1)^{-3}$', correct: true, why: 'Right: $-2(3x - 1)^{-3}$ times $3$.' },
      { id: 'forgot', label: '$-2(3x - 1)^{-3}$', correct: false, why: 'Not quite. Multiply by the inside\'s derivative, $3$.' },
      { id: 'step', label: '$-6(3x - 1)^{-1}$', correct: false, why: 'Not quite. $-2 - 1 = -3$: a negative power gets more negative.' },
    ],
  },

  // ---- chapter 9: Example 3 (8:08)
  { id: 'cr-ex3', kind: 'section', title: 'Example 3: f(x) = √(x³ + 4x)', chapter: 9 },
  {
    id: 'cr-ex3-text',
    kind: 'text',
    md: "First, as always, change the square root into a power: $(x^{3} + 4x)^{\\frac{1}{2}}$. Then use the power case: the $\\frac{1}{2}$ comes forward, $\\frac{1}{2} - 1 = -\\frac{1}{2}$, times the inside's derivative $3x^{2} + 4$. If you want, put it back in fraction and [[square root]] form.",
  },
  {
    id: 'cr-ex3-example',
    kind: 'example',
    title: 'Example 3: f(x) = √(x³ + 4x)',
    prompt: "Find $f'(x)$ for $f(x) = \\sqrt{x^{3} + 4x}$ with the power case.",
    t: 488.0,
    steps: [
      { math: 'f(x) = (x^{3} + 4x)^{\\frac{1}{2}}', why: 'Change the square root into a power.' },
      { math: "f'(x) = \\tfrac{1}{2}(x^{3} + 4x)^{-\\frac{1}{2}}\\cdot(3x^{2} + 4)", why: "Power case. The board leaves out the brackets around $3x^{2} + 4$; they are needed." },
      { math: `\\therefore f'(x) = ${EX3_ANSWER}`, why: 'The negative power goes to the bottom as a square root.' },
    ],
    answer: `f'(x) = ${EX3_ANSWER}`,
  },
  {
    id: 'cr-ex3-check',
    kind: 'check',
    prompt: 'What is the derivative of $\\sqrt{x^{2} + 9}$?',
    choices: [
      { id: 'right', label: '$\\dfrac{x}{\\sqrt{x^{2} + 9}}$', correct: true, why: 'Right: $\\frac{1}{2}(x^{2} + 9)^{-\\frac{1}{2}}$ times $2x$, and $\\frac{1}{2}\\cdot 2x = x$.' },
      { id: 'forgot', label: '$\\tfrac{1}{2}(x^{2} + 9)^{-\\frac{1}{2}}$', correct: false, why: 'Not quite. Multiply by the inside\'s derivative, $2x$.' },
      { id: 'power', label: '$\\tfrac{1}{2}(x^{2} + 9)^{\\frac{1}{2}}(2x)$', correct: false, why: 'Not quite. Lower the power: $\\frac{1}{2} - 1 = -\\frac{1}{2}$.' },
    ],
  },
]

export const chainRule: Lesson = {
  id: 'mcv4u.u1.chain-rule',
  slug: 'chain-rule',
  title: 'The Chain Rule',
  summary: 'Differentiate a bracket raised to a power: name f and g, or use the power case n[g(x)]ⁿ⁻¹·g′(x).',
  status: 'ready',
  video: {
    src: '/media/videos/chain-rule.mp4',
    srcSd: '/media/videos/chain-rule-720p.mp4',
    poster: '/media/posters/chain-rule.jpg',
    captions: '/media/captions/chain-rule.vtt',
    durationSec: 553.7,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Intro: the chain rule and the power case' },
      { t: 29.4, title: 'What the chain rule says' },
      { t: 59.0, title: 'Why the power case' },
      { t: 100.0, title: 'Example 1: y = (2x² − 3x)⁵' },
      { t: 143.3, title: 'f′(x), then f′(g(x)): put g(x) in for x' },
      { t: 193.6, title: 'g′(x), then multiply' },
      { t: 246.6, title: 'Example 1 is already the power case' },
      { t: 284.6, title: 'Example 2: h(x) = 1/(5x − 2)⁴ with f and g' },
      { t: 402.5, title: 'Example 2 with the power case' },
      { t: 488.0, title: 'Example 3: f(x) = √(x³ + 4x)' },
    ],
    callouts: [
      // the formulas on the working board are small (top left)
      { t: 29.6, until: 43.0, kind: 'key-step', text: "$[f(g(x))]' = f'(g(x))\\cdot g'(x)$\nthe outside's derivative (inside left in), times the inside's derivative" },
      { t: 59.4, until: 73.0, kind: 'key-step', text: "Power case: $\\left([g(x)]^{n}\\right)' = n[g(x)]^{n-1}\\cdot g'(x)$" },
      // "our f of x function will be x to the power of 5 and our g of x function equals 2x squared minus 3x"
      { t: 113.2, until: 127.0, kind: 'key-step', text: '$f(x) = x^{5}$ (outside) $\\qquad g(x) = 2x^{2} - 3x$ (inside)' },
      { t: 150.0, until: 163.0, kind: 'key-step', text: "$f'(x) = 5x^{4}$" },
      // He says "2x cubed minus 3x" and the inner exponent on the board looks like a 3 until ~3:27.
      { t: 187.9, until: 201.9, kind: 'correction', text: "“$2x$ cubed” should be $2x^{2}$:\n$f'(g(x)) = 5(2x^{2} - 3x)^{4}$" },
      { t: 226.9, until: 236.8, kind: 'key-step', text: "$g'(x) = 4x - 3$\n$y' = 5(2x^{2} - 3x)^{4}(4x - 3)$" },
      // He reads the question as "1 over 5x minus 2".
      { t: 239.4, until: 246.4, kind: 'correction', text: 'The question is $h(x) = \\dfrac{1}{(5x - 2)^{4}}$' },
      // "our n here is five and n minus one is four"
      { t: 258.0, until: 271.5, kind: 'key-step', text: "Power case with $n = 5$:\n$y' = 5(2x^{2} - 3x)^{4}\\cdot(4x - 3)$" },
      { t: 285.0, until: 298.0, kind: 'key-step', text: 'Bring it up and switch the sign on the power:\n$\\dfrac{1}{(5x - 2)^{4}} = (5x - 2)^{-4}$' },
      { t: 302.6, until: 316.0, kind: 'key-step', text: '$f(x) = x^{-4} \\qquad g(x) = 5x - 2$' },
      // He says "x prime of g of x".
      { t: 330.0, until: 343.2, kind: 'correction', text: "“$x$ prime of $g$ of $x$” means $f'(g(x))$:\n$f'(g(x)) = -4(5x - 2)^{-5}$" },
      // He says "negative 4 times 5 which is 20 ... to the power of 5" (the board is right).
      { t: 370.4, until: 384.2, kind: 'correction', text: "$-4\\cdot 5 = -20$, and the power stays $-5$:\n$h'(x) = -20(5x - 2)^{-5} = \\dfrac{-20}{(5x - 2)^{5}}$" },
      // The power-case column continues "h(x) = ... = -4(5x - 2)^-5 · 5"; these lines are h'(x).
      { t: 435.6, until: 449.4, kind: 'correction', text: "This line is $h'(x)$, not $h(x)$:\n$h'(x) = -4(5x - 2)^{-5}\\cdot 5$" },
      { t: 454.6, until: 468.0, kind: 'key-step', text: `$h'(x) = ${EX2_ANSWER}$` },
      { t: 494.0, until: 506.0, kind: 'key-step', text: '$f(x) = \\sqrt{x^{3} + 4x} = (x^{3} + 4x)^{\\frac{1}{2}}$' },
      // The board writes "· 3x² + 4" with no brackets, still continuing "f(x) = ...".
      { t: 521.8, until: 533.0, kind: 'correction', text: "Brackets on the inside's derivative (and this is $f'(x)$):\n$f'(x) = \\tfrac{1}{2}(x^{3} + 4x)^{-\\frac{1}{2}}\\cdot(3x^{2} + 4)$" },
      { t: 533.2, until: 546.6, kind: 'key-step', text: `$f'(x) = ${EX3_ANSWER}$` },
    ],
  },
  notes: [
    "**The chain rule:** $[f(g(x))]' = f'(g(x))\\cdot g'(x)$: the derivative of the outside, with the inside left in, **times** the derivative of the inside.",
    [
      '**With $f$ and $g$:**',
      '**1. Rewrite first** if needed: $\\dfrac{1}{[g(x)]^{n}} = [g(x)]^{-n}$ and $\\sqrt{g(x)} = [g(x)]^{\\frac{1}{2}}$.',
      '**2. Name** the outside $f(x) = x^{n}$ and the inside $g(x)$.',
      "**3.** Find $f'(x)$, then $f'(g(x))$: take the $x$ out and put $g(x)$ in.",
      "**4.** Find $g'(x)$, then **multiply**.",
    ].join('\n'),
    "**The power case** (every chain-rule question in this unit): $\\left([g(x)]^{n}\\right)' = n[g(x)]^{n-1}\\cdot g'(x)$. Bring the power forward, keep the inside, subtract 1, times the inside's derivative.",
    `**Examples:** $(2x^{2} - 3x)^{5} \\to 5(2x^{2} - 3x)^{4}(4x - 3)$; $\\dfrac{1}{(5x - 2)^{4}} \\to ${EX2_ANSWER}$; $\\sqrt{x^{3} + 4x} \\to ${EX3_ANSWER}$.`,
    "*Tips from us (not from the video):* a negative power gets more negative when you subtract 1 ($-4 - 1 = -5$). Any equivalent answer is marked correct, in power form or as a fraction.",
  ].join('\n\n'),
  skills: [SKILL.nameFG, SKILL.fAndG, SKILL.powerCase, SKILL.rewrite, SKILL.errorAnalysis],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts).
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.nameFG, count: 1, difficulty: 1 },
      { skillId: SKILL.fAndG, count: 1, difficulty: 1 },
      { skillId: SKILL.powerCase, count: 1, difficulty: 1 },
      // his Example 1's shape with f and g
      { skillId: SKILL.fAndG, count: 1, difficulty: 2 },
      { skillId: SKILL.rewrite, count: 1, difficulty: 2 },
      { skillId: SKILL.powerCase, count: 1, difficulty: 2 },
      { skillId: SKILL.errorAnalysis, count: 1, difficulty: 2 },
      // naming f and g when the outside is a negative power or a square root
      { skillId: SKILL.nameFG, count: 1, difficulty: 3 },
      // his Example 2 (a bracket in the denominator) with f and g, then roots
      { skillId: SKILL.fAndG, count: 1, difficulty: 3 },
      { skillId: SKILL.powerCase, count: 1, difficulty: 3 },
      { skillId: SKILL.rewrite, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can name the outside function f and the inside function g of a bracket raised to a power.',
    'I can find f′(g(x)) by putting g(x) in for x, find g′(x), and multiply them.',
    'I can use the power case n[g(x)]ⁿ⁻¹·g′(x) in one line.',
    'I can rewrite a fraction or a square root as a power before differentiating.',
  ],
  notesDoc,
}
