import type { Lesson, NotesBlock } from '../../types'
import { PRODUCT_RULE_SKILL_IDS as SKILL } from '../skills/product-rule'

/**
 * The Product Rule — video by the teacher, edited from three raw clips (see media/edl/product-rule.json):
 * the Nov 3 greeting (IMG_7684, only "Bismillahirrahmanirrahim. Welcome back calculus students.",
 * so nothing promises the quotient rule) and the Nov 4 examples (newbatch3, newbatch2). Practice
 * skills live in ../skills/product-rule.ts and follow the method used in the video.
 * There is no lesson quiz (owner decision): practice, then the unit test and the course exam.
 * Three factors, products with an unknown function, tangents and the proof are not in the video,
 * so nothing here asks for them.
 *
 * His Example 1 board drops + 9x² − 1 when expanding (x² + 1)(9x² − 1), so the board answer
 * 15x⁴ − 3x² is wrong; the correct P′(x) = 15x⁴ + 6x² − 1 is in two correction callouts and in
 * the notes. Callout and chapter times are FINAL-video seconds (source times mapped through
 * media/edl/product-rule.render.json) and were checked against frame grabs of the render.
 *
 * notesDoc follows the video chapter by chapter. Text fields are markdown with $latex$; an
 * example's steps[].math and answer are plain LaTeX (no $). [[word]] is a blank on the printable
 * blank notes. Example t = final-video second where it starts.
 */
const EX1_PLUG = "P'(x) = 2x(3x^{3} - x) + (x^{2} + 1)(9x^{2} - 1)"
const EX2_PLUG = "y' = \\tfrac{1}{2}x^{-\\frac{1}{2}}(x^{3} - x) + (x^{\\frac{1}{2}} + 2)(3x^{2} - 1)"
const EX2_ANSWER = '\\tfrac{7}{2}x^{\\frac{5}{2}} + 6x^{2} - \\tfrac{3}{2}x^{\\frac{1}{2}} - 2'

const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'pd-intro', kind: 'section', title: 'Intro: the product rule', chapter: 0 },
  {
    id: 'pd-intro-text',
    kind: 'text',
    md: 'The product rule is for two functions multiplied together. The derivative is the derivative of the [[first]] function times the second, plus the derivative of the second times the first.',
  },
  { id: 'pd-intro-rule', kind: 'rule', title: 'The product rule', md: "$$(f\\cdot g)' = f'g + fg'$$ For $P(x) = f(x)g(x)$: $P'(x) = f'(x)\\,g(x) + f(x)\\,g'(x)$." },
  {
    id: 'pd-intro-check',
    kind: 'check',
    prompt: 'Which is the product rule?',
    choices: [
      { id: 'right', label: "$(f\\cdot g)' = f'g + fg'$", correct: true, why: 'Right: the derivative of the first times the second, plus the first times the derivative of the second.' },
      { id: 'primes', label: "$(f\\cdot g)' = f'g'$", correct: false, why: 'Not quite. The derivative of a product is not the product of the two derivatives.' },
      { id: 'minus', label: "$(f\\cdot g)' = f'g - fg'$", correct: false, why: 'Not quite. The product rule adds the two pieces. The minus belongs to the quotient rule.' },
    ],
  },

  // ---- chapter 1: Example 1: identify f and g (0:19)
  { id: 'pd-ex1', kind: 'section', title: 'Example 1: identify f and g', chapter: 1 },
  {
    id: 'pd-ex1-text',
    kind: 'text',
    md: 'Always start by identifying $f$ and $g$. For a product this is usually easy, because you can tell them apart by the [[brackets]]: in $P(x) = (x^{2} + 1)(3x^{3} - x)$, $f(x)$ is the first bracket and $g(x)$ is the second.',
  },
  {
    id: 'pd-ex1-example',
    kind: 'example',
    title: 'Example 1: P(x) = (x² + 1)(3x³ − x)',
    prompt: "Find $P'(x)$ for $P(x) = (x^{2} + 1)(3x^{3} - x)$.",
    t: 19.1,
    steps: [
      { math: 'f(x) = x^{2} + 1 \\qquad g(x) = 3x^{3} - x', why: 'Identify $f$ and $g$ by the brackets.' },
      { math: "f'(x) = 2x \\qquad g'(x) = 3(3x^{2}) - 1 = 9x^{2} - 1", why: 'Take the two primes first, with the power rule. The constant $1$ goes to $0$; for $g$, take the 3 out and $x$ goes to $1$.' },
      { math: EX1_PLUG, why: "Plug in: $f'$ times $g$, plus $f$ times $g'$, each factor in brackets." },
      { math: '= 6x^{4} - 2x^{2} + 9x^{4} - x^{2} + 9x^{2} - 1', why: 'Expand, multiplying every term. The board leaves out the $+9x^{2} - 1$ from $+1$ times $(9x^{2} - 1)$.' },
      { math: "\\therefore P'(x) = 15x^{4} + 6x^{2} - 1", why: 'Collect like terms. The board shows $15x^{4} - 3x^{2}$ because of the missing terms.' },
    ],
    answer: "P'(x) = 15x^{4} + 6x^{2} - 1",
  },
  {
    id: 'pd-ex1-check',
    kind: 'check',
    prompt: 'For $P(x) = (2x - 5)(x^{2} + 4)$, which is $g(x)$?',
    choices: [
      { id: 'right', label: '$x^{2} + 4$', correct: true, why: 'Right: $g(x)$ is the second bracket.' },
      { id: 'first', label: '$2x - 5$', correct: false, why: 'Not quite. That is the first bracket, $f(x)$.' },
      { id: 'prime', label: '$2x$', correct: false, why: "Not quite. That is $g'(x)$. $g(x)$ is the bracket itself, $x^{2} + 4$." },
    ],
  },

  // ---- chapter 2: Take the two primes first (0:38)
  { id: 'pd-primes', kind: 'section', title: 'Take the two primes first', chapter: 2 },
  {
    id: 'pd-primes-text',
    kind: 'text',
    md: "Before plugging in, find $f'(x)$ and $g'(x)$ with the power rule, just like finding $f(x + h)$ first in first principles. For $3x^{3} - x$: take the 3 out, $x^{3}$ goes to $3x^{2}$, and $x$ goes to $1$, so $g'(x) = 3(3x^{2}) - 1 = 9x^{2} - 1$.",
  },
  { id: 'pd-primes-remember', kind: 'remember', md: "Constants always go to $0$: the $1$ in $x^{2} + 1$ disappears, so $f'(x) = 2x$." },
  {
    id: 'pd-primes-check',
    kind: 'check',
    prompt: 'For $f(x) = x^{2} - 7$ and $g(x) = 2x^{3} + 5x$, which pair is right?',
    choices: [
      { id: 'right', label: "$f'(x) = 2x$ and $g'(x) = 6x^{2} + 5$", correct: true, why: 'Right: the power rule on each term, and the constant $-7$ goes to $0$.' },
      { id: 'constant', label: "$f'(x) = 2x - 7$ and $g'(x) = 6x^{2} + 5$", correct: false, why: 'Not quite. Constants go to $0$, so the $-7$ disappears.' },
      { id: 'kept', label: "$f'(x) = 2x$ and $g'(x) = 6x^{3} + 5x$", correct: false, why: 'Not quite. Subtract 1 from each power too: $2x^{3} \\to 6x^{2}$ and $5x \\to 5$.' },
    ],
  },

  // ---- chapter 3: Plug into f′g + fg′ (1:32)
  { id: 'pd-plug', kind: 'section', title: 'Plug into f′g + fg′', chapter: 3 },
  {
    id: 'pd-plug-text',
    kind: 'text',
    md: "With all our components, plug them in: $f'(x)$ times $g(x)$, plus $f(x)$ times $g'(x)$. Keep each factor in [[brackets]]: $2x(3x^{3} - x) + (x^{2} + 1)(9x^{2} - 1)$.",
  },
  {
    id: 'pd-plug-ponder',
    kind: 'ponder',
    prompt: "He says \"G prime times F\" but writes $(x^{2} + 1)(9x^{2} - 1)$, which is $f$ times $g'$. Does the order inside a product matter?",
    reveal: 'No. Multiplication can be done in either order, so $g\'f = fg\'$. What matters is that each of the two products has exactly one prime.',
  },
  {
    id: 'pd-plug-check',
    kind: 'check',
    prompt: "For $P(x) = (x^{2} - 7)(2x^{3} + 5x)$, which line plugs in correctly?",
    choices: [
      { id: 'right', label: "$P'(x) = 2x(2x^{3} + 5x) + (x^{2} - 7)(6x^{2} + 5)$", correct: true, why: "Right: $f'g$ plus $fg'$, each factor in brackets." },
      { id: 'primes', label: "$P'(x) = 2x(6x^{2} + 5)$", correct: false, why: 'Not quite. That multiplies the two primes. Each product keeps one original function.' },
      { id: 'one', label: "$P'(x) = 2x(2x^{3} + 5x)$", correct: false, why: "Not quite. That is only $f'g$. Add $f$ times $g'$ as well." },
    ],
  },

  // ---- chapter 4: Expand and collect like terms (2:04)
  { id: 'pd-expand', kind: 'section', title: 'Expand and collect like terms', chapter: 4 },
  {
    id: 'pd-expand-text',
    kind: 'text',
    md: 'Expand each product, multiplying every term in one bracket by every term in the other, then collect like terms. $(x^{2} + 1)(9x^{2} - 1)$ has four pieces: $9x^{4} - x^{2} + 9x^{2} - 1$.',
  },
  {
    id: 'pd-expand-remember',
    kind: 'remember',
    md: "On the board the $+9x^{2} - 1$ (the $+1$ times $9x^{2} - 1$) was left out, so the board's $15x^{4} - 3x^{2}$ is wrong. The answer is $P'(x) = 15x^{4} + 6x^{2} - 1$.",
  },
  {
    id: 'pd-expand-check',
    kind: 'check',
    prompt: 'Expand and collect: $(x^{2} - 7)(6x^{2} + 5)$.',
    choices: [
      { id: 'right', label: '$6x^{4} - 37x^{2} - 35$', correct: true, why: 'Right: $6x^{4} + 5x^{2} - 42x^{2} - 35$, and $5x^{2} - 42x^{2} = -37x^{2}$.' },
      { id: 'partial', label: '$6x^{4} + 5x^{2}$', correct: false, why: 'Not quite. That only multiplies the $x^{2}$. The $-7$ multiplies both terms too.' },
      { id: 'ends', label: '$6x^{4} - 35$', correct: false, why: 'Not quite. Multiply every pair of terms: there are four pieces before collecting.' },
    ],
  },

  // ---- chapter 5: Example 2 (2:26)
  { id: 'pd-ex2', kind: 'section', title: 'Example 2: y = (√x + 2)(x³ − x)', chapter: 5 },
  {
    id: 'pd-ex2-text',
    kind: 'text',
    md: '$y$ has the same form, $f$ times $g$, so identify $f$ and $g$ by their brackets. Because of the square root, first rewrite it as a [[power]]: $f(x) = x^{\\frac{1}{2}} + 2$. Then $g(x) = x^{3} - x$ is already in power form, so take its prime straight away.',
  },
  { id: 'pd-ex2-rule', kind: 'rule', title: 'Square roots as powers', md: '$$\\sqrt{x} = x^{\\frac{1}{2}}$$' },
  {
    id: 'pd-ex2-example',
    kind: 'example',
    title: 'Example 2: y = (√x + 2)(x³ − x)',
    prompt: "Find $y'$ for $y = (\\sqrt{x} + 2)(x^{3} - x)$.",
    t: 146.4,
    steps: [
      { math: 'f(x) = x^{\\frac{1}{2}} + 2 \\qquad g(x) = x^{3} - x', why: 'Identify $f$ and $g$ by the brackets, and rewrite the square root as a power.' },
      { math: "f'(x) = \\tfrac{1}{2}x^{-\\frac{1}{2}} \\qquad g'(x) = 3x^{2} - 1", why: 'Bring the $\\frac{1}{2}$ forward and subtract 1 from it; the $2$ goes to $0$. For $g$: $x^{3} \\to 3x^{2}$ and $x \\to 1$.' },
      { math: EX2_PLUG, why: 'Plug in, writing $f$ as a power: it is much easier to expand like that.' },
      { math: '= \\tfrac{1}{2}x^{\\frac{5}{2}} - \\tfrac{1}{2}x^{\\frac{1}{2}} + 3x^{\\frac{5}{2}} - x^{\\frac{1}{2}} + 6x^{2} - 2', why: 'Multiply the coefficients and add the powers: $-\\frac{1}{2} + 3 = \\frac{5}{2}$, $-\\frac{1}{2} + 1 = \\frac{1}{2}$, $\\frac{1}{2} + 2 = \\frac{5}{2}$.' },
      { math: '= \\tfrac{7}{2}x^{\\frac{5}{2}} - \\tfrac{3}{2}x^{\\frac{1}{2}} + 6x^{2} - 2', why: 'Collect like terms.' },
      { math: `\\therefore y' = ${EX2_ANSWER}`, why: 'If you want, write the powers in order: $x^{2}$ is a bigger power than $x^{\\frac{1}{2}}$.' },
    ],
    answer: `y' = ${EX2_ANSWER}`,
  },
  {
    id: 'pd-ex2-check',
    kind: 'check',
    prompt: "Rewrite $f(x) = \\sqrt{x} - 3$ with a power. What is $f'(x)$?",
    choices: [
      { id: 'right', label: '$\\tfrac{1}{2}x^{-\\frac{1}{2}}$', correct: true, why: 'Right: $x^{\\frac{1}{2}}$, bring the $\\frac{1}{2}$ forward, $\\frac{1}{2} - 1 = -\\frac{1}{2}$, and the $-3$ goes to $0$.' },
      { id: 'kept', label: '$\\tfrac{1}{2}x^{\\frac{1}{2}}$', correct: false, why: 'Not quite. Subtract 1 from the power as well: $\\frac{1}{2} - 1 = -\\frac{1}{2}$.' },
      { id: 'constant', label: '$\\tfrac{1}{2}x^{-\\frac{1}{2}} - 3$', correct: false, why: 'Not quite. The constant $-3$ goes to $0$.' },
    ],
  },

  // ---- chapter 6: Plug in, writing f as a power (3:46)
  { id: 'pd-ex2-plug', kind: 'section', title: 'Plug in, writing f as a power', chapter: 6 },
  {
    id: 'pd-ex2-plug-text',
    kind: 'text',
    md: "Plug in exactly as before: $f'(x)$ times $g(x)$, plus $f(x)$ times $g'(x)$. In the plugged-in line, write $f(x)$ as $x^{\\frac{1}{2}} + 2$, not $\\sqrt{x} + 2$, so the expanding is easier.",
  },
  {
    id: 'pd-ex2-plug-check',
    kind: 'check',
    prompt: "Which line plugs in correctly for $y = (\\sqrt{x} + 2)(x^{3} - x)$?",
    choices: [
      { id: 'right', label: `$${EX2_PLUG}$`, correct: true, why: "Right: $f'g$ plus $fg'$, with $f$ written as a power." },
      { id: 'primes', label: "$y' = \\tfrac{1}{2}x^{-\\frac{1}{2}}(3x^{2} - 1)$", correct: false, why: 'Not quite. That multiplies the two primes.' },
      { id: 'minus', label: "$y' = \\tfrac{1}{2}x^{-\\frac{1}{2}}(x^{3} - x) - (x^{\\frac{1}{2}} + 2)(3x^{2} - 1)$", correct: false, why: 'Not quite. The product rule adds the two products.' },
    ],
  },

  // ---- chapter 7: Expand: multiply the coefficients, add the powers (4:20)
  { id: 'pd-powers', kind: 'section', title: 'Expand: multiply the coefficients, add the powers', chapter: 7 },
  {
    id: 'pd-powers-text',
    kind: 'text',
    md: "Don't be worried by weird powers of $x$. When two powers of $x$ multiply, multiply the coefficients and [[add]] the powers. A lone $x$ has an invisible coefficient of $1$: $\\tfrac{1}{2}x^{-\\frac{1}{2}}$ times $x^{3}$ is $\\tfrac{1}{2}x^{\\frac{5}{2}}$.",
  },
  { id: 'pd-powers-rule', kind: 'rule', title: 'Multiplying powers of x', md: '$$ax^{m}\\cdot bx^{n} = ab\\,x^{m+n}$$' },
  {
    id: 'pd-powers-check',
    kind: 'check',
    prompt: 'Simplify $x^{\\frac{1}{2}}\\cdot 3x^{2}$.',
    choices: [
      { id: 'right', label: '$3x^{\\frac{5}{2}}$', correct: true, why: 'Right: $1 \\cdot 3 = 3$ and $\\frac{1}{2} + 2 = \\frac{5}{2}$.' },
      { id: 'multiplied', label: '$3x$', correct: false, why: 'Not quite. Add the powers, do not multiply them: $\\frac{1}{2} + 2 = \\frac{5}{2}$.' },
      { id: 'added', label: '$4x^{\\frac{5}{2}}$', correct: false, why: 'Not quite. Multiply the coefficients: $1 \\cdot 3 = 3$.' },
    ],
  },

  // ---- chapter 8: Collect like terms; powers in order (5:40)
  { id: 'pd-collect', kind: 'section', title: 'Collect like terms; powers in order', chapter: 8 },
  {
    id: 'pd-collect-text',
    kind: 'text',
    md: 'Collect like terms: $\\tfrac{1}{2}x^{\\frac{5}{2}}$ and $3x^{\\frac{5}{2}}$ give $\\tfrac{7}{2}x^{\\frac{5}{2}}$, and $-\\tfrac{1}{2}x^{\\frac{1}{2}}$ and $-x^{\\frac{1}{2}}$ give $-\\tfrac{3}{2}x^{\\frac{1}{2}}$. Some courses and textbooks like the powers in order, so you can finish with the highest power first.',
  },
  {
    id: 'pd-collect-check',
    kind: 'check',
    prompt: 'Collect: $-\\tfrac{1}{2}x^{\\frac{1}{2}} - x^{\\frac{1}{2}}$.',
    choices: [
      { id: 'right', label: '$-\\tfrac{3}{2}x^{\\frac{1}{2}}$', correct: true, why: 'Right: like terms, so add the coefficients, $-\\frac{1}{2} - 1 = -\\frac{3}{2}$. The power stays.' },
      { id: 'power', label: '$-\\tfrac{3}{2}x$', correct: false, why: 'Not quite. Adding like terms keeps the power; only multiplying adds powers.' },
      { id: 'sign', label: '$\\tfrac{1}{2}x^{\\frac{1}{2}}$', correct: false, why: 'Not quite. Both terms are negative: $-\\frac{1}{2} - 1 = -\\frac{3}{2}$.' },
    ],
  },
]

export const productRule: Lesson = {
  id: 'mcv4u.u1.product-rule',
  slug: 'product-rule',
  title: 'The Product Rule',
  summary: 'Differentiate a product: find f′ and g′ first, then use f′g + fg′, expand and collect like terms.',
  status: 'ready',
  video: {
    src: '/media/videos/product-rule.mp4',
    srcSd: '/media/videos/product-rule-720p.mp4',
    poster: '/media/posters/product-rule.jpg',
    captions: '/media/captions/product-rule.vtt',
    durationSec: 391.3,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Intro: the product rule' },
      { t: 19.1, title: 'Example 1: identify f and g' },
      { t: 37.9, title: 'Take the two primes first' },
      { t: 92.2, title: 'Plug into f′g + fg′' },
      { t: 123.8, title: 'Expand and collect like terms' },
      { t: 146.4, title: 'Example 2: y = (√x + 2)(x³ − x)' },
      { t: 226.1, title: 'Plug in, writing f as a power' },
      { t: 260.4, title: 'Expand: multiply the coefficients, add the powers' },
      { t: 339.6, title: 'Collect like terms; powers in order' },
    ],
    callouts: [
      // The greeting is from the Nov 3 board, titled "Derivatives Using Product & Quotient Rule".
      { t: 0.2, until: 3.4, kind: 'title', text: 'Derivatives Using the Product Rule' },
      // The rule in his words (the board's (f·g)' = f'g + fg' is small, at the left edge).
      { t: 5.0, until: 16.8, kind: 'key-step', text: "Product rule: $(f\\cdot g)' = f'g + fg'$\n$P'(x) = f'(x)\\,g(x) + f(x)\\,g'(x)$" },
      // "so here I have my f of x here and I have my g of x right here" (labels by the brackets)
      { t: 32.2, until: 38.0, kind: 'key-step', text: '$f(x) = x^{2} + 1 \\qquad g(x) = 3x^{3} - x$' },
      // both primes are on the board by 1:30
      { t: 90.4, until: 100.4, kind: 'key-step', text: "$f'(x) = 2x$\n$g'(x) = 3(3x^{2}) - 1 = 9x^{2} - 1$" },
      // the plugged-in line is complete by ~2:03
      { t: 116.0, until: 129.2, kind: 'key-step', text: `$${EX1_PLUG}$` },
      // BOARD ERROR: "this expansion will be 9x to the 4 minus x squared" (the +1 times the bracket is missing)
      { t: 129.4, until: 141.4, kind: 'correction', text: '$(x^{2} + 1)(9x^{2} - 1) = 9x^{4} - x^{2} + 9x^{2} - 1$\nThe board leaves out the $+9x^{2} - 1$.' },
      // BOARD ERROR: the collected line 15x^4 - 3x^2 (it stays on the board through Example 2)
      { t: 141.6, until: 155.4, kind: 'correction', text: "Correct answer: $P'(x) = 15x^{4} + 6x^{2} - 1$\n(not $15x^{4} - 3x^{2}$)" },
      // Example 2: f, f', g' are all on the board by 3:46
      { t: 225.6, until: 238.6, kind: 'key-step', text: "$f(x) = x^{\\frac{1}{2}} + 2 \\qquad f'(x) = \\tfrac{1}{2}x^{-\\frac{1}{2}}$\n$g'(x) = 3x^{2} - 1$" },
      // the plugged-in line is complete by 4:20
      { t: 259.0, until: 271.0, kind: 'key-step', text: `$${EX2_PLUG}$` },
      // "multiply the coefficients and then we add the powers" applied to the first piece
      { t: 278.2, until: 291.8, kind: 'key-step', text: "Multiply the coefficients, add the powers:\n$\\tfrac{1}{2}x^{-\\frac{1}{2}}\\cdot x^{3} = \\tfrac{1}{2}x^{\\frac{5}{2}}$" },
      // the expanded line (complete when the aside was cut, 5:40)
      { t: 339.8, until: 352.4, kind: 'key-step', text: '$= \\tfrac{1}{2}x^{\\frac{5}{2}} - \\tfrac{1}{2}x^{\\frac{1}{2}} + 3x^{\\frac{5}{2}} - x^{\\frac{1}{2}} + 6x^{2} - 2$' },
      // the collected line is complete by 6:03
      { t: 363.2, until: 373.6, kind: 'key-step', text: '$= \\tfrac{7}{2}x^{\\frac{5}{2}} - \\tfrac{3}{2}x^{\\frac{1}{2}} + 6x^{2} - 2$' },
      // powers in order (written while he reads it, 6:14-6:25)
      { t: 378.0, until: 391.0, kind: 'key-step', text: `Powers in order:\n$y' = ${EX2_ANSWER}$` },
    ],
  },
  notes: [
    "**The product rule:** $(f\\cdot g)' = f'g + fg'$: the derivative of the first times the second, **plus** the derivative of the second times the first.",
    [
      '**1. Identify $f$ and $g$** by the brackets. Rewrite a square root as a power first: $\\sqrt{x} = x^{\\frac{1}{2}}$.',
      "**2. Take the two primes first:** $f'(x)$ and $g'(x)$ with the power rule. Constants always go to $0$.",
      "**3. Plug in:** $f'(x)$ times $g(x)$, plus $f(x)$ times $g'(x)$, each factor in brackets.",
      '**4. Expand every product:** multiply every term by every term; multiply the coefficients and **add** the powers.',
      '**5. Collect like terms.** If you want, write the powers in order.',
    ].join('\n'),
    "**Example 1:** $P(x) = (x^{2} + 1)(3x^{3} - x)$ gives $P'(x) = 15x^{4} + 6x^{2} - 1$. (The board shows $15x^{4} - 3x^{2}$: the $+9x^{2} - 1$ from $+1$ times $(9x^{2} - 1)$ was left out.)",
    `**Example 2:** $y = (\\sqrt{x} + 2)(x^{3} - x)$ gives $y' = ${EX2_ANSWER}$.`,
    "*Tips from us (not from the video):* the derivative of a product is **not** $f'g'$. You can check Example 1 by expanding first: $P(x) = 3x^{5} + 2x^{3} - x$, so $P'(x) = 15x^{4} + 6x^{2} - 1$. Any equivalent answer is marked correct.",
  ].join('\n\n'),
  skills: [SKILL.stepByStep, SKILL.differentiate, SKILL.root, SKILL.errorAnalysis, SKILL.expandCollect],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts).
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.stepByStep, count: 1, difficulty: 1 },
      // his Example 1's shape, step by step, opens the harder questions
      { skillId: SKILL.stepByStep, count: 1, difficulty: 2 },
      { skillId: SKILL.expandCollect, count: 1, difficulty: 1 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 2 },
      { skillId: SKILL.root, count: 1, difficulty: 2 },
      { skillId: SKILL.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 3 },
      { skillId: SKILL.root, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can identify f(x) and g(x) by the brackets and take the two primes f′(x) and g′(x) first.',
    'I can plug into the product rule, f′g + fg′, keeping each factor in brackets.',
    'I can expand every product (multiply the coefficients, add the powers) and collect like terms.',
    'I can rewrite a square root as a power before using the product rule.',
  ],
  notesDoc,
}
