import type { Lesson, NotesBlock } from '../../types'
import { POWER_RULE_SKILL_IDS as S } from '../skills/power-rule'

/**
 * The Power Rule — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/power-rule.json). Practice skills live in
 * ../skills/power-rule.ts and follow the method used in the video.
 * There is no lesson quiz (owner decision): practice, then the unit test and the course exam.
 * Tangent lines are their own class lesson ("Equations of Tangents"), so nothing here asks for one.
 *
 * Callout times are FINAL-video seconds (media/edl/power-rule.render.json), each
 * checked against a frame grab of media/videos/power-rule.mp4.
 *
 * notesDoc follows the video chapter by chapter (one 'section' per chapter, one example
 * block per board example) and paraphrases him (media/captions/power-rule.vtt, board:
 * media/analysis/IMG_7676_439MB, IMG_7681_277MB, IMG_7681_1_646MB). Text fields are markdown
 * with $latex$; an example's steps[].math and answer are plain LaTeX (no $). [[word]] is a
 * blank on the printable blank notes. Example t = final-video second where it starts.
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'pr-intro', kind: 'section', title: 'Intro: the power rule', chapter: 0 },
  { id: 'pr-intro-text', kind: 'text', md: 'Today we take derivatives using our [[power rule]]. It works on any term of the form $x^{n}$.' },
  { id: 'pr-intro-rule', kind: 'rule', title: 'The power rule', md: "If $f(x) = x^{n}$, then $f'(x) = nx^{n-1}$." },
  {
    id: 'pr-intro-check',
    kind: 'check',
    prompt: 'What is the derivative of $x^{7}$?',
    choices: [
      { id: 'right', label: '$7x^{6}$', correct: true, why: 'Right: bring the 7 in front of the $x$ and subtract 1 from the power.' },
      { id: 'kept', label: '$7x^{7}$', correct: false, why: 'Not quite. Bring the 7 in front, and also subtract 1 from the power.' },
      { id: 'not-down', label: '$x^{6}$', correct: false, why: 'Not quite. Subtract 1 from the power, and also bring the 7 in front.' },
    ],
  },

  // ---- chapter 1: Example 1 (0:08)
  { id: 'pr-ex1', kind: 'section', title: 'Example 1: f(x) = x³ − x² + x', chapter: 1 },
  {
    id: 'pr-ex1-text',
    kind: 'text',
    md: 'All three terms have the form $x^{n}$, so apply the power rule three times, once for each term, and keep the signs between them. Write the new power as $n - 1$ first, then simplify.',
  },
  {
    id: 'pr-ex1-one',
    kind: 'text',
    md: 'The last term, $x$, seems to have no power, but it has an [[invisible]] power of 1, because any number to the power of 1 is itself: $x = x^{1}$. And any nonzero number to the power of $0$ is $1$, so $x^{0} = 1$.',
  },
  {
    id: 'pr-ex1-ponder',
    kind: 'ponder',
    prompt: 'He points at the last term of $x^{3} - x^{2} + x$: you might think it has no power. What power does it have, and what does it become?',
    reveal: 'An invisible power of 1: $x = x^{1}$. The power rule gives $1x^{1-1} = 1x^{0} = 1$.',
  },
  {
    id: 'pr-ex1-example',
    kind: 'example',
    title: 'Example 1: f(x) = x³ − x² + x',
    prompt: "Find $f'(x)$ for $f(x) = x^{3} - x^{2} + x$.",
    t: 8.3,
    steps: [
      { math: 'f(x) = x^{3} - x^{2} + x^{1}', why: 'The $x$ has an invisible power of 1.' },
      { math: "f'(x) = 3x^{3-1} - 2x^{2-1} + 1x^{1-1}", why: 'Power rule on each term: bring the $n$ in front of the $x$ and subtract 1 from the power.' },
      { math: '= 3x^{2} - 2x^{1} + 1x^{0}', why: '$3 - 1 = 2$, $2 - 1 = 1$ and $1 - 1 = 0$.' },
      { math: '= 3x^{2} - 2x + (1)(1)', why: 'We don\'t need to write the power of 1, and $x^{0} = 1$.' },
      { math: "\\therefore f'(x) = 3x^{2} - 2x + 1", why: '$1$ times $1$ is $1$.' },
    ],
    answer: "f'(x) = 3x^{2} - 2x + 1",
  },
  { id: 'pr-ex1-remember', kind: 'remember', md: 'We don\'t need to write a power of 1: $2x^{1}$ is just $2x$.' },
  {
    id: 'pr-ex1-check',
    kind: 'check',
    prompt: 'What is the derivative of $x$?',
    choices: [
      { id: 'right', label: '$1$', correct: true, why: 'Right: $x = x^{1}$, so it becomes $1x^{0} = 1$.' },
      { id: 'zero', label: '$0$', correct: false, why: 'Not quite. Only a constant goes to $0$. $x$ has an invisible power of 1, so it becomes $1x^{0} = 1$.' },
      { id: 'x', label: '$x$', correct: false, why: 'Not quite. Bring the 1 in front and subtract 1 from the power: $1x^{0} = 1$.' },
    ],
  },

  // ---- chapter 2: Example 2 (2:26)
  { id: 'pr-ex2', kind: 'section', title: 'Example 2: y = 3x² + 5x + 12', chapter: 2 },
  {
    id: 'pr-ex2-factor',
    kind: 'text',
    md: "With a number at the beginning, take that [[factor]] out and do the power rule inside the brackets: $3x^{2} \\to 3\\left(2x^{1}\\right)$. The derivative of $y$ is written $y'$.",
  },
  {
    id: 'pr-ex2-constant',
    kind: 'text',
    md: 'A [[constant]] is a number with no variable attached to it. When we take the derivative with respect to $x$, a constant always goes straight to $0$.',
  },
  {
    id: 'pr-ex2-example',
    kind: 'example',
    title: 'Example 2: y = 3x² + 5x + 12',
    prompt: "Find $y'$ for $y = 3x^{2} + 5x + 12$.",
    t: 146.2,
    steps: [
      { math: "y' = 3\\left(2x^{1}\\right) + 5\\left(1x^{0}\\right) + 0", why: 'Take each factor out and do the power rule in brackets. The constant 12 goes straight to $0$.' },
      { math: "\\therefore y' = 6x + 5", why: '$2 \\times 3 = 6$, and $x^{0} = 1$, so $5(1)(1) = 5$.' },
    ],
    answer: "y' = 6x + 5",
  },
  { id: 'pr-ex2-remember', kind: 'remember', md: 'Constants always go to $0$: $12 \\to 0$.' },
  {
    id: 'pr-ex2-check',
    kind: 'check',
    prompt: "Let $y = 4x^{3} - 7x + 9$. Which is $y'$?",
    choices: [
      { id: 'right', label: '$12x^{2} - 7$', correct: true, why: 'Right: $4\\left(3x^{2}\\right) - 7\\left(1x^{0}\\right) + 0$.' },
      { id: 'constant', label: '$12x^{2} - 7 + 9$', correct: false, why: 'Not quite. The constant 9 has no variable attached, so it goes straight to $0$.' },
      { id: 'factor', label: '$3x^{2} - 7$', correct: false, why: 'Not quite. Multiply the factor back in: $4\\left(3x^{2}\\right) = 12x^{2}$.' },
    ],
  },

  // ---- chapter 3: Example 3 (3:46)
  { id: 'pr-ex3', kind: 'section', title: 'Example 3: h(x) = 6/x² − 4/x³', chapter: 3 },
  {
    id: 'pr-ex3-text',
    kind: 'text',
    md: "Don't worry if this looks different. Before we take $h'(x)$, stay at $h(x)$ and change how it looks, so the terms have the form $x^{n}$ and no fractions are left. Then the power rule works as before.",
  },
  { id: 'pr-ex3-rule', kind: 'rule', title: 'Negative powers', md: '$$\\frac{1}{x^{n}} = x^{-n}$$ The number stays on top: $\\frac{6}{x^{2}} = 6x^{-2}$.' },
  {
    id: 'pr-ex3-neg',
    kind: 'text',
    md: 'With a [[negative power]], $n$ is the negative number itself. For $x^{-2}$, bring the $-2$ down and subtract 1: $-2 - 1 = -3$.',
  },
  {
    id: 'pr-ex3-example',
    kind: 'example',
    title: 'Example 3: h(x) = 6/x² − 4/x³',
    prompt: "Find $h'(x)$ for $h(x) = \\frac{6}{x^{2}} - \\frac{4}{x^{3}}$.",
    t: 226.9,
    steps: [
      { math: 'h(x) = 6x^{-2} - 4x^{-3}', why: 'Rewrite first with $\\frac{1}{x^{n}} = x^{-n}$.' },
      { math: "h'(x) = 6\\left(-2x^{-2-1}\\right) - 4\\left(-3x^{-3-1}\\right)", why: 'Take each factor out, bring the negative power down and subtract 1 from it.' },
      { math: '= -12x^{-3} + 12x^{-4}', why: '$6 \\times (-2) = -12$, and the two negatives in $-4\\left(-3\\right)$ cancel to give $12$.' },
      { math: "\\therefore h'(x) = -\\frac{12}{x^{3}} + \\frac{12}{x^{4}}", why: 'If you want, use the identity again to get back to the original form: a negative power goes to the denominator.' },
    ],
    answer: "h'(x) = -12x^{-3} + 12x^{-4} = -\\frac{12}{x^{3}} + \\frac{12}{x^{4}}",
  },
  { id: 'pr-ex3-remember', kind: 'remember', md: 'Negative exponents are a full answer. Writing it back with fractions is optional.' },
  {
    id: 'pr-ex3-check',
    kind: 'check',
    prompt: 'Rewrite $\\frac{5}{x^{4}}$ as a number times a power of $x$.',
    choices: [
      { id: 'right', label: '$5x^{-4}$', correct: true, why: 'Right: the $x^{4}$ moves up with a negative power, and the 5 stays on top.' },
      { id: 'coef', label: '$\\frac{1}{5}x^{-4}$', correct: false, why: 'Not quite. Only the $x$ part moves. The 5 is already on top and stays there.' },
      { id: 'positive', label: '$5x^{4}$', correct: false, why: 'Not quite. Moving the power from the bottom to the top makes it negative: $x^{-4}$.' },
    ],
  },

  // ---- chapter 4: Example 4 (6:06)
  { id: 'pr-ex4', kind: 'section', title: 'Example 4: g(x) = 3√x + 2/√x', chapter: 4 },
  {
    id: 'pr-ex4-text',
    kind: 'text',
    md: 'Again, put the $x$\'s in a form that matches $x^{n}$ before using the power rule. Taking something to the $\\frac{1}{2}$ power is the same as taking its square root, and from the last example, a power on the bottom becomes a negative power on top.',
  },
  { id: 'pr-ex4-rule', kind: 'rule', title: 'Square roots as powers', md: '$$\\sqrt{x} = x^{\\frac{1}{2}} \\qquad \\frac{1}{\\sqrt{x}} = x^{-\\frac{1}{2}}$$' },
  {
    id: 'pr-ex4-example',
    kind: 'example',
    title: 'Example 4: g(x) = 3√x + 2/√x',
    prompt: "Find $g'(x)$ for $g(x) = 3\\sqrt{x} + \\frac{2}{\\sqrt{x}}$.",
    t: 366.9,
    steps: [
      { math: 'g(x) = 3x^{\\frac{1}{2}} + \\frac{2}{x^{\\frac{1}{2}}}', why: 'A square root is a power of $\\frac{1}{2}$.' },
      { math: '= 3x^{\\frac{1}{2}} + 2x^{-\\frac{1}{2}}', why: 'A power on the bottom becomes negative and goes to the top.' },
      {
        math: "g'(x) = 3\\left(\\frac{1}{2}x^{\\frac{1}{2}-1}\\right) + 2\\left(-\\frac{1}{2}x^{-\\frac{1}{2}-1}\\right)",
        why: 'Take each factor out, bring the power down and subtract 1 from it.',
      },
      { math: '= \\frac{3}{2}x^{-\\frac{1}{2}} - x^{-\\frac{3}{2}}', why: 'Expand the 3 and the 2 into their brackets: $\\frac{1}{2} - 1 = -\\frac{1}{2}$ and $-\\frac{1}{2} - 1 = -\\frac{3}{2}$.' },
      {
        math: "\\therefore g'(x) = \\frac{3}{2\\sqrt{x}} - \\frac{1}{\\sqrt{x^{3}}}",
        why: 'If you want, put it back into roots and fractions: the negative puts it in the denominator, the 2 under the power is a square root, and the 3 on top is the power inside.',
      },
    ],
    answer: "g'(x) = \\frac{3}{2\\sqrt{x}} - \\frac{1}{\\sqrt{x^{3}}}",
  },
  { id: 'pr-ex4-remember', kind: 'remember', md: 'Read $\\frac{3}{2\\sqrt{x}}$ as 3 over $2\\sqrt{x}$: all of $2\\sqrt{x}$ is in the denominator.' },
  {
    id: 'pr-ex4-check',
    kind: 'check',
    prompt: 'Rewrite $\\frac{4}{\\sqrt{x}}$ as a number times a power of $x$.',
    choices: [
      { id: 'right', label: '$4x^{-\\frac{1}{2}}$', correct: true, why: 'Right: $\\sqrt{x} = x^{\\frac{1}{2}}$, and on the bottom the power becomes negative.' },
      { id: 'positive', label: '$4x^{\\frac{1}{2}}$', correct: false, why: 'Not quite. The root is on the bottom, so the power is negative when it moves up.' },
      { id: 'two', label: '$4x^{-2}$', correct: false, why: 'Not quite. A square root is a power of $\\frac{1}{2}$, not 2.' },
    ],
  },

  // ---- chapter 5: Example 5 (8:46)
  { id: 'pr-ex5', kind: 'section', title: 'Example 5: f(x) = 9(x⁴)³ + 9/∛(x²) + 13', chapter: 5 },
  { id: 'pr-ex5-text', kind: 'text', md: 'Same idea: get every term into the form $x^{n}$ before applying the power rule.' },
  {
    id: 'pr-ex5-rule',
    kind: 'rule',
    title: 'A power of a power, and other roots',
    md: '$$\\left(x^{a}\\right)^{b} = x^{a \\cdot b}$$ For a root on the bottom, the power is negative, the power inside is its numerator and the root is its denominator: $\\frac{9}{\\sqrt[3]{x^{2}}} = 9x^{-\\frac{2}{3}}$.',
  },
  {
    id: 'pr-ex5-example',
    kind: 'example',
    title: 'Example 5: f(x) = 9(x⁴)³ + 9/∛(x²) + 13',
    prompt: "Find $f'(x)$ for $f(x) = 9\\left(x^{4}\\right)^{3} + \\frac{9}{\\sqrt[3]{x^{2}}} + 13$.",
    t: 526.9,
    steps: [
      { math: 'f(x) = 9x^{12} + 9x^{-\\frac{2}{3}} + 13', why: 'Multiply the powers $4 \\times 3 = 12$. Take the 9 out of the second term and write the cube root as $x^{-\\frac{2}{3}}$. Keep the 13.' },
      {
        math: "f'(x) = 9\\left(12x^{11}\\right) + 9\\left(-\\frac{2}{3}x^{-\\frac{5}{3}}\\right) + 0",
        why: 'Power rule on the first two terms ($12 - 1 = 11$ and $-\\frac{2}{3} - 1 = -\\frac{5}{3}$). The constant 13 goes to $0$.',
      },
      { math: '= 108x^{11} + \\left(-6x^{-\\frac{5}{3}}\\right)', why: '$9 \\times 12 = 108$ and $9 \\times \\left(-\\frac{2}{3}\\right) = -6$.' },
      {
        math: "\\therefore f'(x) = 108x^{11} - \\frac{6}{\\sqrt[3]{x^{5}}}",
        why: 'A plus and a minus become a minus. If you want, revert to a root: negative means denominator, the 3 is a cube root and the 5 is the power inside.',
      },
    ],
    answer: "f'(x) = 108x^{11} - \\frac{6}{\\sqrt[3]{x^{5}}}",
  },
  { id: 'pr-ex5-remember', kind: 'remember', md: 'Keep the negative: $-\\frac{2}{3} - 1 = -\\frac{5}{3}$.' },
  {
    id: 'pr-ex5-check',
    kind: 'check',
    prompt: 'Write $\\left(x^{2}\\right)^{5}$ as one power of $x$.',
    choices: [
      { id: 'right', label: '$x^{10}$', correct: true, why: 'Right: a power of a power multiplies, $2 \\times 5 = 10$.' },
      { id: 'added', label: '$x^{7}$', correct: false, why: 'Not quite. A power of a power multiplies the powers; it doesn\'t add them.' },
      { id: 'power', label: '$x^{32}$', correct: false, why: 'Not quite. Multiply the two powers: $2 \\times 5 = 10$.' },
    ],
  },
]

export const powerRule: Lesson = {
  id: 'mcv4u.u2.power-rule',
  slug: 'power-rule',
  title: "The Power Rule",
  summary: "Differentiate powers of x, including negative and fractional exponents, constants and sums.",
  status: 'ready',
  video: {
    src: '/media/videos/power-rule.mp4',
    srcSd: '/media/videos/power-rule-720p.mp4',
    poster: '/media/posters/power-rule.jpg',
    captions: '/media/captions/power-rule.vtt',
    durationSec: 692,
    chapters: [
      { t: 0, title: "Intro: the power rule" },
      { t: 8.3, title: "Example 1: f(x) = x³ − x² + x" },
      { t: 146.2, title: "Example 2: y = 3x² + 5x + 12" },
      { t: 226.9, title: "Example 3: h(x) = 6/x² − 4/x³" },
      { t: 366.9, title: "Example 4: g(x) = 3√x + 2/√x" },
      { t: 526.9, title: "Example 5: f(x) = 9(x⁴)³ + 9/∛(x²) + 13" },
    ],
    callouts: [
      // Example 1 — he says "an arbitrary power of 1" (means implied / invisible)
      { t: 72.8, until: 79.5, kind: 'correction', text: 'He means an **invisible** power of 1: $x = x^{1}$. It is always there, it is not arbitrary.' },
      { t: 101.3, until: 108.5, kind: 'key-step', text: "$f'(x) = 3x^{3-1} - 2x^{2-1} + 1x^{1-1}$\n\n$= 3x^{2} - 2x^{1} + 1x^{0}$" },
      // his second "arbitrary" (≈117.7 s): the power of 1 doesn't need to be written
      { t: 117, until: 123.5, kind: 'correction', text: 'Again he means the **invisible** power of 1: we don’t need to write it, so $2x^{1}$ is just $2x$.' },
      // "any number to the power of 0 equals 1" leaves out "nonzero"
      { t: 123.9, until: 131, kind: 'correction', text: 'Any **nonzero** number to the power of 0 is 1 ($0^{0}$ is undefined). So $x^{0} = 1$.' },
      // Example 2 — names for the two rules he uses (Ontario terms)
      { t: 153.9, until: 160.5, kind: 'key-step', text: 'Constant multiple: take the factor out. $3x^{2} \\to 3\\left(2x^{1}\\right) = 6x$' },
      { t: 182.1, until: 189, kind: 'key-step', text: 'Constant rule: a constant has no variable attached, so it goes straight to 0: $12 \\to 0$' },
      // Example 3 — the identity is on the board ~6 s, then wiped by hand
      { t: 258, until: 268, kind: 'key-step', text: '$\\frac{1}{x^{n}} = x^{-n}$, so $\\frac{6}{x^{2}} = 6x^{-2}$ (the 6 stays on top)' },
      { t: 330.4, until: 338, kind: 'key-step', text: "$h'(x) = 6\\left(-2x^{-2-1}\\right) - 4\\left(-3x^{-3-1}\\right)$\n\n$= -12x^{-3} + 12x^{-4}$" },
      // says "the derivative of h to the x"
      { t: 344, until: 349.5, kind: 'correction', text: "He means the derivative of $h(x)$, that is $h'(x)$." },
      { t: 359.3, until: 366.5, kind: 'key-step', text: 'The same identity in reverse: $x^{-n} = \\frac{1}{x^{n}}$' },
      // Example 4
      { t: 461.6, until: 468.5, kind: 'key-step', text: "$g'(x) = 3\\left(\\frac{1}{2}x^{\\frac{1}{2}-1}\\right) + 2\\left(-\\frac{1}{2}x^{-\\frac{1}{2}-1}\\right)$\n\n$= \\frac{3}{2}x^{-\\frac{1}{2}} - x^{-\\frac{3}{2}}$" },
      // reads 3/(2√x) aloud as "3 over 2 square root of x", which sounds like (3/2)√x
      { t: 499, until: 505, kind: 'correction', text: 'Read this as $\\frac{3}{2\\sqrt{x}}$: all of $2\\sqrt{x}$ is in the denominator (it is not $\\frac{3}{2}\\sqrt{x}$).' },
      { t: 518.2, until: 525.5, kind: 'key-step', text: "$g'(x) = \\frac{3}{2\\sqrt{x}} - \\frac{1}{\\sqrt{x^{3}}}$" },
      // Example 5 — the power-of-a-power identity is erased at the cut (9:18)
      { t: 553.5, until: 561.5, kind: 'key-step', text: 'Power of a power: $(x^{a})^{b} = x^{ab}$, so $9\\left(x^{4}\\right)^{3} = 9x^{12}$' },
      // the rewritten line is cramped on the board ("f(x)" looks like "H(x)")
      { t: 588, until: 595, kind: 'key-step', text: '$f(x) = 9x^{12} + 9x^{-\\frac{2}{3}} + 13$' },
      // board shows x^(5/3) without the minus until he fixes it at 10:49
      { t: 623, until: 649.5, kind: 'correction', text: 'The power should be $-\\frac{5}{3}$: $-\\frac{2}{3} - 1 = -\\frac{5}{3}$. He adds the missing minus at 10:49.' },
      { t: 683, until: 689.6, kind: 'key-step', text: "$f'(x) = 108x^{11} - \\frac{6}{\\sqrt[3]{x^{5}}}$" },
    ],
  },
  notes: [
    "**The power rule:** if $f(x) = x^{n}$, then $f'(x) = nx^{n-1}$. Bring the $n$ in front of the $x$ and subtract 1 from the power.",
    "The derivative keeps the function's name and gets a prime: $f(x) \\to f'(x)$, $h(x) \\to h'(x)$, $y \\to y'$. Write the function on one line and its derivative on the next.",
    'Use it once for **each term**, and keep the $+$ and $-$ signs between the terms. Write the power as $n - 1$ first ($3x^{3-1}$), then simplify.',
    '$x$ has an invisible power of 1, so $x = x^{1} \\to 1x^{0} = 1$. Any nonzero number to the power of 0 is 1.',
    'A number in front? **Take the factor out** and do the power rule in brackets: $3x^{2} \\to 3\\left(2x^{1}\\right) = 6x$.',
    'A constant has no variable attached, so it goes **straight to 0**: $12 \\to 0$.',
    '**Rewrite first** so every term is a number times $x^{n}$: $\\frac{1}{x^{n}} = x^{-n}$ (the number stays on top: $\\frac{6}{x^{2}} = 6x^{-2}$), $\\sqrt{x} = x^{\\frac{1}{2}}$ and $\\frac{1}{\\sqrt{x}} = x^{-\\frac{1}{2}}$.',
    'For a cube root, the power inside is the numerator and the 3 is the denominator: $\\frac{9}{\\sqrt[3]{x^{2}}} = 9x^{-\\frac{2}{3}}$. A power of a power multiplies: $(x^{a})^{b} = x^{ab}$, so $(x^{4})^{3} = x^{12}$.',
    'Watch the powers: $-2 - 1 = -3$, $\\frac{1}{2} - 1 = -\\frac{1}{2}$, $-\\frac{2}{3} - 1 = -\\frac{5}{3}$. Keep the negative!',
    'Negative exponents are a full answer. If you want (or the test asks), rewrite back: $-12x^{-3} = -\\frac{12}{x^{3}}$ and $\\frac{3}{2}x^{-\\frac{1}{2}} = \\frac{3}{2\\sqrt{x}}$.',
  ].join('\n\n'),
  // S.derivativeAtPoint is held back: evaluating f'(a) isn't done in this video (the class
  // teaches it in "Equations of Tangents", not recorded yet). Re-add it here and below then.
  skills: [S.basicPolynomial, S.negativeExponents, S.roots, S.mixed, S.errorAnalysis, S.notation],
  heldBackSkills: [S.derivativeAtPoint],
  // ≈ 20 min for an average student, easy → hard (scripts/measure-assessments.ts). The four
  // main skills ask three functions each, like the class's Day 3 handout (#5 and #6) and unit
  // test Q5: "Differentiate. Write final answers with positive exponents."
  practice: {
    targetMinutes: 20,
    items: [
      // shapes like Day 3 #5 (a constant, a power, a polynomial), then the homework's (2x − x²)
      { skillId: S.basicPolynomial, count: 1, difficulty: 1 },
      { skillId: S.basicPolynomial, count: 1, difficulty: 2 },
      // shapes like Day 3 #6 (Examples 3 and 4): 1/x, 4/x³, 2x⁻³ + 8x − 7, 8∜x, √(x³), 7x² − 4√x, −4/√x
      { skillId: S.negativeExponents, count: 1, difficulty: 1 },
      { skillId: S.negativeExponents, count: 1, difficulty: 2 },
      { skillId: S.roots, count: 1, difficulty: 1 },
      { skillId: S.roots, count: 1, difficulty: 2 },
      // difficulty 2, so it comes after the first rewriting items (its part (b) rewrites powers back)
      { skillId: S.notation, count: 1, difficulty: 2 },
      // shapes like unit test Q5 (Example 5): 16x^(−5/4), −4√19, ∛(x⁸) − 5/x⁴, and a power of a power
      { skillId: S.mixed, count: 1, difficulty: 1 },
      { skillId: S.mixed, count: 1, difficulty: 2 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: S.mixed, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can apply the power rule to each term, including terms with a number in front and constants.',
    'I can rewrite fractions and roots as powers of x (negative and fractional exponents) before differentiating.',
    'I can write a derivative back with positive exponents, as fractions and roots.',
  ],
  notesDoc,
}
