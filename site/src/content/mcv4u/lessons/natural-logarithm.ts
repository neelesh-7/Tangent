import type { Lesson, NotesBlock } from '../../types'
import { LN_SKILL_IDS as S } from '../skills/natural-logarithm'

/**
 * The Natural Logarithm — video (recorded 2026-11-05), edited from the raw clips IMG_7725_14MB
 * (greeting), IMG_7725_221MB (the rule, Examples 1-2) and IMG_7725_443MB (Examples 3-4, recap); see
 * media/edl/natural-logarithm.json. Practice skills live in ../skills/natural-logarithm.ts and follow the
 * method used in the video. There is no lesson quiz (owner decision): practice, then the unit test and the
 * course exam.
 *
 * What the video teaches: (ln x)′ = 1/x, STATED, not proved (his plug for an "explanation video" is cut), then
 * ln in a chain-rule format: Leibniz notation for ln 8x, the one-line 1/(inside) · (inside′) for
 * ln(polynomial), the quotient rule with ln on top (f′ by the chain rule first), and ln of a product (the
 * product rule inside). He never defines ln as the inverse of eˣ and never uses log laws, so neither the
 * notes nor the practice do. It builds on The Number e (Example 4 uses (e^(2x))′ = e^(2x) · 2), which comes
 * right before this lesson.
 *
 * Callout times are FINAL-video seconds (source times mapped through
 * media/edl/natural-logarithm.render.json) and were checked against frame grabs of the render.
 *
 * notesDoc follows the video chapter by chapter, one example block per board example. Text fields are
 * markdown with $latex$; an example's steps[].math and answer are plain LaTeX (no $). [[word]] is a blank
 * on the printable blank notes. Example t = final-video second where it starts.
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'ln-intro', kind: 'section', title: 'Intro', chapter: 0 },
  {
    id: 'ln-intro-text',
    kind: 'text',
    md: 'Today we take derivatives using the $\\ln$ function, the natural logarithm. What $\\ln$ is taken of is called the inside: in $\\ln 8x$ the inside is $8x$.',
  },
  {
    id: 'ln-intro-check',
    kind: 'check',
    prompt: 'In $y = \\ln\\left(x^{2} + 9\\right)$, what is the inside?',
    choices: [
      { id: 'right', label: '$x^{2} + 9$', correct: true, why: 'Right: everything the $\\ln$ is taken of is the inside.' },
      { id: 'x', label: '$x$', correct: false, why: 'Not quite. The inside is the whole bracket, $x^{2} + 9$, not just $x$.' },
      { id: 'ln', label: '$\\ln$', correct: false, why: 'Not quite. $\\ln$ is the outside function; the inside is what it is taken of.' },
    ],
  },

  // ---- chapter 1: The rule (0:08)
  { id: 'ln-rule', kind: 'section', title: 'The rule: y = ln x → y′ = 1/x', chapter: 1 },
  {
    id: 'ln-rule-box',
    kind: 'rule',
    title: 'The derivative of ln x',
    md: "$$y = \\ln x \\quad\\Rightarrow\\quad y' = \\frac{1}{x}$$ The teacher states it before the examples: \"the derivative when y equals ln of x is 1 over x\".",
  },
  {
    id: 'ln-rule-text',
    kind: 'text',
    md: 'Just like our $e^{x}$ case, when we use $\\ln$ it is almost always in a [[chain rule]] format, because the $\\ln$ itself is already a function and anything can go inside it.',
  },
  {
    id: 'ln-rule-remember',
    kind: 'remember',
    md: 'We use the chain rule just as in The Number e: the derivative of the outside multiplied by the derivative of what\'s on the inside. For $\\ln$, the outside gives one over the inside.',
  },
  {
    id: 'ln-rule-check',
    kind: 'check',
    prompt: "Which is $y'$ for $y = \\ln x$?",
    choices: [
      { id: 'right', label: '$\\frac{1}{x}$', correct: true, why: 'Right: the derivative of $\\ln x$ is $1$ over $x$.' },
      { id: 'self', label: '$\\ln x$', correct: false, why: 'Not quite. That is how $e^{x}$ behaves. The derivative of $\\ln x$ is $\\frac{1}{x}$.' },
      { id: 'over-ln', label: '$\\frac{1}{\\ln x}$', correct: false, why: 'Not quite. It is one over $x$, not one over $\\ln x$.' },
    ],
  },

  // ---- chapter 2: Example 1 (0:32)
  { id: 'ln-ex1', kind: 'section', title: 'Example 1: y = ln 8x', chapter: 2 },
  {
    id: 'ln-ex1-example',
    kind: 'example',
    title: 'Example 1: y = ln 8x',
    prompt: 'Find $\\frac{dy}{dx}$ for $y = \\ln 8x$ using Leibniz notation.',
    t: 32.5,
    steps: [
      {
        math: '\\frac{dy}{dx} = \\frac{d(\\ln 8x)}{d(8x)}\\cdot\\frac{d(8x)}{dx}',
        why: 'Leibniz notation: $d$ of $\\ln 8x$ over $d$ of the inside, $8x$, multiplied by $d$ of $8x$ over $dx$.',
      },
      {
        math: '= \\frac{1}{8x}\\cdot 8',
        why: 'First fraction: the derivative of $\\ln x$ is $\\frac{1}{x}$, so $\\frac{d(\\ln 8x)}{d(8x)} = \\frac{1}{8x}$. Second: the derivative of $8x$, which is just $8$.',
      },
      { math: '\\therefore \\frac{dy}{dx} = \\frac{1}{x}', why: 'These 8s cancel out, so we still get $1$ over $x$.' },
    ],
    answer: '\\frac{dy}{dx} = \\frac{1}{x}',
  },
  {
    id: 'ln-ex1-text',
    kind: 'text',
    md: 'The $8$ on the bottom and the $8$ from the derivative of $8x$ [[cancel]] out, so $\\ln 8x$ has the same derivative as $\\ln x$.',
  },
  {
    id: 'ln-ex1-remember',
    kind: 'remember',
    md: 'A Leibniz line starts with $\\frac{dy}{dx} =$. The board has $y =$ there by mistake.',
  },
  {
    id: 'ln-ex1-check',
    kind: 'check',
    prompt: 'Which is $\\frac{dy}{dx}$ for $y = \\ln 6x$?',
    choices: [
      { id: 'right', label: '$\\frac{1}{x}$', correct: true, why: 'Right: $\\frac{1}{6x}\\cdot 6$, and the 6s cancel.' },
      { id: 'inner', label: '$\\frac{1}{6x}$', correct: false, why: 'Not quite. Multiply by the derivative of $6x$, which is $6$; then the 6s cancel.' },
      { id: 'six', label: '$\\frac{6}{x}$', correct: false, why: 'Not quite. The $6$ on top cancels with the $6$ on the bottom.' },
    ],
  },

  // ---- chapter 3: Example 2 (1:12)
  { id: 'ln-ex2', kind: 'section', title: 'Example 2: f(x) = ln(5x³ + 3x + 1)', chapter: 3 },
  {
    id: 'ln-ex2-text',
    kind: 'text',
    md: "Again we take the chain rule: the derivative of the outside multiplied by the derivative of what's on the inside. Here the teacher writes it on one line, without Leibniz notation.",
  },
  {
    id: 'ln-ex2-example',
    kind: 'example',
    title: 'Example 2: f(x) = ln(5x³ + 3x + 1)',
    prompt: "Find $f'(x)$ for $f(x) = \\ln\\left(5x^{3} + 3x + 1\\right)$.",
    t: 72.2,
    steps: [
      {
        math: "f'(x) = \\frac{1}{5x^{3} + 3x + 1}\\cdot\\left(15x^{2} + 3\\right)",
        why: 'The derivative of the outside is one over the inside. Multiply it by the derivative of the inside: the power rule gives $15x^{2} + 3$, and that $1$ goes to $0$.',
      },
      {
        math: "\\therefore f'(x) = \\frac{15x^{2} + 3}{5x^{3} + 3x + 1}",
        why: "The inside's derivative goes on top, over the inside. That is our final answer.",
      },
    ],
    answer: "f'(x) = \\frac{15x^{2} + 3}{5x^{3} + 3x + 1}",
  },
  { id: 'ln-ex2-remember', kind: 'remember', md: 'A constant in the inside goes to $0$ in its derivative, so it never reaches the top.' },
  {
    id: 'ln-ex2-check',
    kind: 'check',
    prompt: "For $f(x) = \\ln\\left(2x^{3} - x + 4\\right)$, which is $f'(x)$?",
    choices: [
      { id: 'right', label: '$\\frac{6x^{2} - 1}{2x^{3} - x + 4}$', correct: true, why: "Right: the inside's derivative over the inside." },
      { id: 'inner', label: '$\\frac{1}{2x^{3} - x + 4}$', correct: false, why: "Not quite. Multiply by the inside's derivative, $6x^{2} - 1$." },
      { id: 'flip', label: '$\\frac{2x^{3} - x + 4}{6x^{2} - 1}$', correct: false, why: "Not quite. That is upside down: the inside stays on the bottom." },
      { id: 'const', label: '$\\frac{6x^{2} - 1 + 4}{2x^{3} - x + 4}$', correct: false, why: 'Not quite. The $4$ is a constant, so it goes to $0$.' },
    ],
  },

  // ---- chapter 4: Example 3 (1:58)
  { id: 'ln-ex3', kind: 'section', title: 'Example 3: h(x) = ln(2x³)/x²', chapter: 4 },
  {
    id: 'ln-ex3-text',
    kind: 'text',
    md: "A fraction, so we use our [[quotient rule]]. Label the top $f$ and the bottom $g$, get $f'$ and $g'$, and then plug them in.",
  },
  {
    id: 'ln-ex3-example',
    kind: 'example',
    title: 'Example 3: h(x) = ln(2x³)/x²',
    prompt: "Find $h'(x)$ for $h(x) = \\frac{\\ln\\left(2x^{3}\\right)}{x^{2}}$.",
    t: 117.7,
    steps: [
      { math: 'f = \\ln\\left(2x^{3}\\right),\\quad g = x^{2}', why: 'The top is $f$ and the bottom is $g$.' },
      { math: "\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^{2}}", why: "Write the quotient rule out. Then get $f'$ and $g'$ first, and plug them in." },
      {
        math: "f'(x) = \\frac{1}{2x^{3}}\\cdot 6x^{2} = \\frac{3}{x}",
        why: 'For $f$ we have to use the chain rule: one over $2x^{3}$, times the inside derivative, $6x^{2}$. Simplify: $x^{2}$ cancels into $x^{3}$, leaving $x$, and $6$ over $2$ is $3$.',
      },
      { math: "g'(x) = 2x", why: 'The derivative of $x^{2}$ is $2x$.' },
      {
        math: "h'(x) = \\frac{\\frac{3}{x}\\cdot x^{2} - \\ln\\left(2x^{3}\\right)\\cdot 2x}{x^{4}}",
        why: "Plug them in: $f'g$ minus $fg'$, all over $g$ squared. $g$ is $x^{2}$, so $g^{2}$ is $x^{4}$.",
      },
      {
        math: '= \\frac{3x - 2x\\ln\\left(2x^{3}\\right)}{x^{4}}',
        why: '$\\frac{3}{x}$ times $x^{2}$ gives $3x$. Then subtract $2x\\ln\\left(2x^{3}\\right)$.',
      },
      {
        math: "\\therefore h'(x) = \\frac{3 - 2\\ln\\left(2x^{3}\\right)}{x^{3}}",
        why: 'Each term on top and the $x^{4}$ have an $x$ that can factor out.',
      },
    ],
    answer: "h'(x) = \\frac{3 - 2\\ln\\left(2x^{3}\\right)}{x^{3}}",
  },
  {
    id: 'ln-ex3-remember',
    kind: 'remember',
    md: "Write $h'(x) =$ on the left of the plugged-in line; the board leaves it out. The board's last line also needs the bracket closed after $2x^{3}$.",
  },
  {
    id: 'ln-ex3-check',
    kind: 'check',
    prompt: "For $h(x) = \\frac{\\ln\\left(3x^{2}\\right)}{x^{3}}$, which is $f'(x)$, the derivative of the top?",
    choices: [
      { id: 'right', label: '$\\frac{2}{x}$', correct: true, why: 'Right: $\\frac{1}{3x^{2}}\\cdot 6x$, and that simplifies to $\\frac{2}{x}$.' },
      { id: 'inner', label: '$\\frac{1}{3x^{2}}$', correct: false, why: 'Not quite. The chain rule multiplies by the inside derivative, $6x$.' },
      { id: 'one', label: '$\\frac{1}{x}$', correct: false, why: 'Not quite. $\\frac{6x}{3x^{2}} = \\frac{2}{x}$: $6$ over $3$ leaves $2$ on top.' },
    ],
  },

  // ---- chapter 5: Example 4 (3:56)
  { id: 'ln-ex4', kind: 'section', title: 'Example 4: y = ln(xe^(2x))', chapter: 5 },
  {
    id: 'ln-ex4-text',
    kind: 'text',
    md: 'We have a $\\ln$ on the outside, so that is going to be a chain rule. Inside, two functions are multiplied together, so the derivative of the inside needs a [[product rule]].',
  },
  { id: 'ln-ex4-rule', kind: 'rule', title: 'The product rule', md: "$$(f\\cdot g)' = f'g + fg'$$" },
  {
    id: 'ln-ex4-example',
    kind: 'example',
    title: 'Example 4: y = ln(xe^(2x))',
    prompt: "Find $y'$ for $y = \\ln\\left(xe^{2x}\\right)$.",
    t: 236.1,
    steps: [
      {
        math: "y' = \\frac{1}{xe^{2x}}\\cdot\\left(1\\cdot e^{2x} + xe^{2x}\\cdot 2\\right)",
        why: "The derivative of the $\\ln$: one over $xe^{2x}$. Multiply by the inside with a product rule: $x$'s derivative is $1$, times $e^{2x}$, plus $x$ times the derivative of $e^{2x}$, which is $e^{2x}\\cdot 2$.",
      },
      { math: '= \\frac{e^{2x} + 2xe^{2x}}{xe^{2x}}', why: 'Simplify into one fraction.' },
      { math: "\\therefore y' = \\frac{1 + 2x}{x}", why: 'Divide out $e^{2x}$ in each of these terms.' },
    ],
    answer: "y' = \\frac{1 + 2x}{x}",
  },
  {
    id: 'ln-ex4-remember',
    kind: 'remember',
    md: "The derivative of $e^{2x}$ is $e^{2x}\\cdot 2$, from The Number e. On the board the first line also needs $y' =$ on the left.",
  },
  {
    id: 'ln-ex4-check',
    kind: 'check',
    prompt: 'For $y = \\ln\\left(xe^{3x}\\right)$, which is the derivative of the inside, $xe^{3x}$?',
    choices: [
      { id: 'right', label: '$1\\cdot e^{3x} + xe^{3x}\\cdot 3$', correct: true, why: "Right: first' times second, plus first times second'." },
      { id: 'times', label: '$\\left(1\\cdot e^{3x}\\right)\\left(xe^{3x}\\cdot 3\\right)$', correct: false, why: 'Not quite. The product rule adds the two products; it does not multiply them.' },
      { id: 'no-k', label: '$1\\cdot e^{3x} + xe^{3x}$', correct: false, why: 'Not quite. The derivative of $e^{3x}$ is $e^{3x}\\cdot 3$.' },
    ],
  },

  // ---- chapter 6: Recap (5:00)
  { id: 'ln-recap', kind: 'section', title: 'Recap', chapter: 6 },
  {
    id: 'ln-recap-text',
    kind: 'text',
    md: "The only thing really new here is that the derivative of $\\ln x$ is $\\frac{1}{x}$. When $\\ln$ is in a question, it becomes part of our chain rule. So always [[assess]] what's on the outside and what's on the inside, and go from there.",
  },
  {
    id: 'ln-recap-ponder',
    kind: 'ponder',
    prompt: 'In which example was the chain rule only an intermediate step?',
    reveal: "Example 3. The chain rule found $f'(x)$ for the top, and the quotient rule did the rest: \"we still did have that chain rule, but it was an intermediate step\".",
  },
  {
    id: 'ln-recap-check',
    kind: 'check',
    prompt: 'What is the one new fact in this lesson?',
    choices: [
      { id: 'right', label: "$(\\ln x)' = \\frac{1}{x}$", correct: true, why: 'Right: everything else is the chain, quotient and product rules we already had.' },
      { id: 'chain', label: 'The chain rule', correct: false, why: 'Not quite. The chain rule is from before; here it carries the new fact, $(\\ln x)\' = \\frac{1}{x}$.' },
      { id: 'quotient', label: 'The quotient rule', correct: false, why: 'Not quite. We already had it. Example 3 just combines it with the chain rule.' },
    ],
  },
]

export const naturalLogarithm: Lesson = {
  id: 'mcv4u.u3.natural-logarithm',
  slug: 'natural-logarithm',
  title: 'The Natural Logarithm',
  summary: 'The derivative of ln x is 1/x. Use it with the chain rule (one over the inside, times the inside’s derivative), in Leibniz notation, in the quotient rule and with a product inside the ln.',
  status: 'ready',
  extension: true,
  video: {
    src: '/media/videos/natural-logarithm.mp4',
    srcSd: '/media/videos/natural-logarithm-720p.mp4',
    poster: '/media/posters/natural-logarithm.jpg',
    captions: '/media/captions/natural-logarithm.vtt',
    durationSec: 341.4,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 8.1, title: 'The rule: y = ln x → y′ = 1/x' },
      { t: 32.5, title: 'Example 1: y = ln 8x' },
      { t: 72.2, title: 'Example 2: f(x) = ln(5x³ + 3x + 1)' },
      { t: 117.7, title: 'Example 3: h(x) = ln(2x³)/x²' },
      { t: 236.1, title: 'Example 4: y = ln(xe^(2x))' },
      { t: 300.7, title: 'Recap' },
    ],
    callouts: [
      // the pre-written rule sits at the board's left edge, and its prime looks like "!"
      { t: 13.5, until: 20, kind: 'key-step', text: "$y = \\ln x \\;\\Rightarrow\\; y' = \\dfrac{1}{x}$" },
      // board slip: the Leibniz line starts "y =" (written from about 36 s), and he reads it "y equals"
      { t: 36, until: 49.7, kind: 'correction', text: 'The left side should be $\\dfrac{dy}{dx}$, not $y$:\n$\\dfrac{dy}{dx} = \\dfrac{d(\\ln 8x)}{d(8x)}\\cdot\\dfrac{d(8x)}{dx}$' },
      // "Taking the ln of 8x will give us 1 over 8x, just like how taking the ln of x will give us 1 over x"
      { t: 49.9, until: 56.7, kind: 'correction', text: "He means the derivative: $\\dfrac{d(\\ln 8x)}{d(8x)} = \\dfrac{1}{8x}$, just as $(\\ln x)' = \\dfrac{1}{x}$." },
      // his head and hand block "= 1/x" while he writes it
      { t: 64, until: 71.7, kind: 'key-step', text: '$\\dfrac{dy}{dx} = \\dfrac{1}{8x}\\cdot 8 = \\dfrac{1}{x}$ (the 8s cancel)' },
      // his body covers Example 2's last line until about 1:57
      { t: 107.7, until: 116.8, kind: 'key-step', text: "$f'(x) = \\dfrac{15x^{2} + 3}{5x^{3} + 3x + 1}$" },
      // the formula is written small at the top right
      { t: 131.2, until: 138.2, kind: 'key-step', text: "$\\left(\\dfrac{f}{g}\\right)' = \\dfrac{f'g - fg'}{g^{2}}$ with $f = \\ln(2x^{3})$ and $g = x^{2}$" },
      // "There are 3x cubed here": he means the x³ of 2x³
      { t: 159.8, until: 166.8, kind: 'correction', text: "He means the $x^{3}$ in $2x^{3}$:\n$f'(x) = \\dfrac{1}{2x^{3}}\\cdot 6x^{2} = \\dfrac{3}{x}$" },
      // "For our g prime of x, that's just going to be x squared, and x squared is 2x"; the board shows g'(x) = 2x
      { t: 171.1, until: 176.3, kind: 'correction', text: "He means $g = x^{2}$, so $g'(x) = 2x$." },
      // board slip: the substitution line starts "=" under h(x)
      { t: 198, until: 205, kind: 'correction', text: "The board line is missing $h'(x)$ on the left:\n$h'(x) = \\dfrac{\\frac{3}{x}\\cdot x^{2} - \\ln(2x^{3})\\cdot 2x}{x^{4}}$" },
      // board slip: "3 − 2 ln(2x³" has no closing bracket
      { t: 225.5, until: 232.5, kind: 'correction', text: "The bracket closes after $2x^{3}$:\n$h'(x) = \\dfrac{3 - 2\\ln(2x^{3})}{x^{3}}$" },
      // "the first prime multiplied by the second function times the first function multiplied by the second prime"
      { t: 260.9, until: 267.5, kind: 'correction', text: "He means **plus**: the product rule is $(fg)' = f'g + fg'$." },
      // board slip: the derivative line starts "=" under y = ln(xe^(2x)); the 2x exponents are messy
      { t: 278, until: 284.5, kind: 'correction', text: "The board line is missing $y'$ on the left:\n$y' = \\dfrac{1}{xe^{2x}}\\cdot\\left(1\\cdot e^{2x} + xe^{2x}\\cdot 2\\right)$" },
      // the exponents on the board read like "e^21"
      { t: 291.5, until: 299, kind: 'key-step', text: "$y' = \\dfrac{e^{2x} + 2xe^{2x}}{xe^{2x}} = \\dfrac{1 + 2x}{x}$ (divide out $e^{2x}$)" },
      // "the ln x equals 1 over x"
      { t: 318.5, until: 325, kind: 'correction', text: "He means its derivative: $(\\ln x)' = \\dfrac{1}{x}$." },
    ],
  },
  notes: [
    "**The rule:** $y = \\ln x$ gives $y' = \\frac{1}{x}$. It is the only new fact in this lesson; the teacher states it without a proof.",
    "**Chain rule format:** just like $e^{x}$, $\\ln$ almost always has something inside it. Take the derivative of the outside, one over the inside, multiplied by the derivative of what's on the inside: $f'(x) = \\frac{1}{5x^{3} + 3x + 1}\\cdot(15x^{2} + 3)$. Then put the inside's derivative on top: $\\frac{15x^{2} + 3}{5x^{3} + 3x + 1}$.",
    '**Leibniz notation:** $\\frac{dy}{dx} = \\frac{d(\\ln 8x)}{d(8x)}\\cdot\\frac{d(8x)}{dx} = \\frac{1}{8x}\\cdot 8 = \\frac{1}{x}$. A number times $x$ inside cancels out.',
    "**$\\ln$ on top of a fraction:** the quotient rule. Get $f'$ (by the chain rule, simplified first: $\\frac{1}{2x^{3}}\\cdot 6x^{2} = \\frac{3}{x}$) and $g'$, plug them into $\\frac{f'g - fg'}{g^{2}}$, multiply out and cancel. The teacher keeps $\\ln(2x^{3})$ whole.",
    "**$\\ln$ of a product:** one over the inside, times the product rule on the inside, $f'g + fg'$. Write one fraction, then divide out what every term shares: $\\frac{e^{2x} + 2xe^{2x}}{xe^{2x}} = \\frac{1 + 2x}{x}$.",
    "**Always:** assess what's on the outside and what's on the inside, and go from there.",
    '*From us (not in the video):* tests often want a final answer factored, like $\\frac{3(5x^{2} + 1)}{5x^{3} + 3x + 1}$. Any equivalent answer is marked correct here.',
  ].join('\n\n'),
  skills: [S.leibniz, S.chain, S.quotient, S.productInside, S.errorAnalysis],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts).
  // Shapes like the class's Day 2 handout and Unit 3 tests: ln(kxⁿ) one-liners in Leibniz layout,
  // ln(polynomial) as stuff′/stuff, ln(stuff) over a power of x by the quotient rule, and his ln(x·e^(kx)).
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: S.leibniz, count: 1, difficulty: 1 },
      { skillId: S.leibniz, count: 1, difficulty: 2 },
      { skillId: S.chain, count: 1, difficulty: 2 },
      { skillId: S.chain, count: 1, difficulty: 3 },
      { skillId: S.quotient, count: 1, difficulty: 1 },
      { skillId: S.quotient, count: 1, difficulty: 2 },
      { skillId: S.productInside, count: 1, difficulty: 1 },
      { skillId: S.productInside, count: 1, difficulty: 2 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 2 },
    ],
  },
  goals: [
    'I can differentiate ln of a function of x: one over the inside, times the derivative of the inside.',
    'I can set up the chain rule for ln in Leibniz notation and cancel to a simple answer.',
    'I can use the quotient rule when ln is on top, finding f′ with the chain rule first.',
    'I can differentiate ln of a product with the product rule inside, then divide out the common factor.',
  ],
  notesDoc,
}
