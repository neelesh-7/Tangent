import type { Lesson, NotesBlock } from '../../types'

/**
 * The Derivative from First Principles — video (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/first-principles.json). Practice skills live in
 * ../skills/first-principles.ts and follow the method used in the video.
 * There is no lesson quiz (owner decision): practice, then the unit test and the course exam.
 *
 * Callout times are FINAL-video seconds (source time mapped through
 * media/edl/first-principles.render.json) and were checked against frame grabs.
 *
 * notesDoc follows the video chapter by chapter (one 'section' per chapter) and paraphrases
 * him (captions: media/captions/first-principles.vtt; board: media/analysis/IMG_7673_*.json).
 * Text fields (md, prompt, why, label, reveal) are markdown with $latex$; an example's
 * steps[].math and answer are plain LaTeX (display maths, no $). [[word]] is a blank on the
 * printable blank notes. Example t = final-video second where the example starts.
 */
const SKILL = {
  fxh: 'mcv4u.first-principles.fxh',
  poly: 'mcv4u.first-principles.poly-derivative',
  root: 'mcv4u.first-principles.root-derivative',
  // Held back: evaluating f'(a) isn't done in this video (the class teaches it in
  // "Equations of Tangents", not recorded yet). Re-add it to `skills`/`practice` then.
  slope: 'mcv4u.first-principles.slope-at-point',
  error: 'mcv4u.first-principles.error-analysis',
  notation: 'mcv4u.first-principles.notation',
} as const

const LIM = '\\lim_{h \\to 0}'
/** the conjugate line's pieces for Example 2 */
const A2 = '\\sqrt{2x + 2h - 1}'
const B2 = '\\sqrt{2x - 1}'

const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'fp-intro', kind: 'section', title: 'Intro', chapter: 0 },
  {
    id: 'fp-intro-text',
    kind: 'text',
    md: 'Today we take derivatives using our first principles formula. There are two examples: a polynomial, $f(x) = 3x^{2} - 5x$, and a square root, $f(x) = \\sqrt{2x - 1}$.',
  },
  {
    id: 'fp-intro-check',
    kind: 'check',
    prompt: 'In the first principles formula, which letter goes to $0$?',
    choices: [
      { id: 'h', label: '$h$', correct: true, why: 'Right: the limit is as $h \\to 0$. The $x$ stays as it is, because we want $f\'(x)$ for every $x$.' },
      { id: 'x', label: '$x$', correct: false, why: 'Not quite. The $x$ stays as it is; it is $h$ that goes to $0$.' },
      { id: 'f', label: '$f(x)$', correct: false, why: 'Not quite. $f(x)$ is the function we start with. The limit sends $h$ to $0$.' },
    ],
  },

  // ---- chapter 1: The first principles formula (0:08)
  { id: 'fp-formula', kind: 'section', title: 'The first principles formula', chapter: 1 },
  { id: 'fp-formula-rule', kind: 'rule', title: 'The first principles formula', md: `$$f'(x) = ${LIM} \\frac{f(x+h) - f(x)}{h}$$` },
  {
    id: 'fp-formula-goal',
    kind: 'text',
    md: 'Two things to highlight before the examples. First, the goal: plug in $h = 0$, but in a way that leaves no denominator equal to $0$. A $0$ in the denominator means dividing by $0$, which is [[undefined]], and that is game over. So we use [[algebraic manipulation]] first.',
  },
  {
    id: 'fp-formula-fxh',
    kind: 'text',
    md: 'Second, the $f(x+h)$ term. It is the part students find most confusing, so Example 1 shows an easy way to untangle it.',
  },
  {
    id: 'fp-formula-ponder',
    kind: 'ponder',
    prompt: 'The teacher asks: what is our goal when we use this formula? Is it just to plug in $h = 0$?',
    reveal: 'Plugging in $h = 0$ is the goal, but only once no denominator would become $0$. Until then we rearrange the algebra.',
  },
  { id: 'fp-formula-remember', kind: 'remember', md: 'Dividing by $0$ is undefined. Never plug in $h = 0$ while it would make a denominator $0$.' },
  {
    id: 'fp-formula-check',
    kind: 'check',
    prompt: 'Why can\'t we plug $h = 0$ straight into $\\frac{f(x+h) - f(x)}{h}$?',
    choices: [
      { id: 'den', label: 'The denominator would be $0$, and dividing by $0$ is undefined.', correct: true, why: 'Right. That is why we do the algebra first and plug in $h = 0$ at the end.' },
      { id: 'top', label: 'The top would be $0$, and a derivative can\'t be $0$.', correct: false, why: 'Not quite. The problem is the bottom: $h = 0$ makes the denominator $0$.' },
      { id: 'never', label: '$h$ is never allowed to equal $0$.', correct: false, why: 'Not quite. We do send $h$ to $0$ in the end, once no denominator would become $0$.' },
    ],
  },

  // ---- chapter 2: Example 1 (1:06)
  { id: 'fp-ex1', kind: 'section', title: 'Example 1: f(x) = 3x² − 5x', chapter: 2 },
  {
    id: 'fp-ex1-first',
    kind: 'text',
    md: 'Before going straight to the formula, find $f(x+h)$ on its own first. Then we can plug both $f(x+h)$ and $f(x)$ into the formula, divide by $h$, and be one or two steps from the answer.',
  },
  {
    id: 'fp-ex1-rule',
    kind: 'rule',
    title: 'Finding f(x + h)',
    md: 'Every time there is an $x$, take it out and put in $(x+h)$. Anything applied to the $x$ (a factor, a square, a negative) is now applied to the whole $x+h$: $3x^{2} - 5x \\to 3(x+h)^{2} - 5(x+h)$.',
  },
  {
    id: 'fp-ex1-brackets',
    kind: 'text',
    md: 'A good way to see it: write $f(x)$ again, erase the $x$\'s, and put $(x+h)$ in [[brackets]] in each spot. The brackets make the factor or the power apply to both terms. Without them it would only apply to one.',
  },
  {
    id: 'fp-ex1-remember',
    kind: 'remember',
    md: 'Negative $f(x)$ means the negative goes on every term: $-(3x^{2} - 5x) = -3x^{2} + 5x$ (two negatives make a positive).',
  },
  {
    id: 'fp-ex1-example',
    kind: 'example',
    title: 'Example 1: f(x) = 3x² − 5x',
    prompt: 'Use first principles to find $f\'(x)$ for $f(x) = 3x^{2} - 5x$.',
    t: 66.8,
    steps: [
      { math: `f'(x) = ${LIM} \\frac{f(x+h) - f(x)}{h}`, why: 'Our first principles formula. Before plugging in, find $f(x+h)$ on its own.' },
      { math: 'f(x+h) = 3(x+h)^{2} - 5(x+h)', why: 'Write $f(x)$ again, erase the $x$\'s and put $(x+h)$ in brackets in both spots.' },
      { math: '= 3(x^{2} + 2xh + h^{2}) - 5x - 5h', why: 'Expand: $(x+h)^{2} = x^{2} + 2xh + h^{2}$, and the $-5$ goes into its bracket.' },
      { math: '= 3x^{2} + 6xh + 3h^{2} - 5x - 5h', why: 'Expand the 3 into its bracket. No like terms are left: every term is a different combination of variables.' },
      {
        math: `f'(x) = ${LIM} \\frac{3x^{2} + 6xh + 3h^{2} - 5x - 5h - 3x^{2} + 5x}{h}`,
        why: 'Plug $f(x+h)$ and $f(x)$ into the formula. Negative $f(x)$ puts a negative on both terms: $-3x^{2}$ and $+5x$.',
      },
      { math: `= ${LIM} \\frac{6xh + 3h^{2} - 5h}{h}`, why: 'Cancel the like terms: $3x^{2}$ with $-3x^{2}$, and $-5x$ with $5x$.' },
      {
        math: `= ${LIM} \\left(6x + 3h - 5\\right)`,
        why: 'We still can\'t plug in $h = 0$. But every term has an $h$, so divide one $h$ out of each term ($h^{2}$ becomes $h$). Three terms are left, so they go in brackets after the limit.',
      },
      { math: "\\therefore f'(x) = 6x - 5", why: 'No $h$ is left in the denominator, so send $h$ to $0$: $3h$ becomes $0$.' },
    ],
    answer: "f'(x) = 6x - 5",
  },
  {
    id: 'fp-ex1-ponder',
    kind: 'ponder',
    prompt: 'The teacher asks why there are brackets after the limit in $\\lim_{h \\to 0}(6x + 3h - 5)$, when the line before had none. What do you think?',
    reveal: 'One fraction counts as one term, so the limit clearly applies to all of it. With three terms and no brackets, it would look like the limit only applies to the first one, the same way $-5x + h$ looks like the $-5$ only multiplies the $x$.',
  },
  {
    id: 'fp-ex1-check-fxh',
    kind: 'check',
    prompt: 'Let $f(x) = 4x^{2} + x$. Which is $f(x+h)$?',
    choices: [
      { id: 'right', label: '$4(x+h)^{2} + (x+h)$', correct: true, why: 'Right: every $x$ is replaced by $(x+h)$, in brackets.' },
      { id: 'no-brackets', label: '$4x + h^{2} + x + h$', correct: false, why: 'Not quite. Without brackets the 4 and the square only reach part of it. It should be $4(x+h)^{2}$.' },
      { id: 'plus-h', label: '$4x^{2} + x + h$', correct: false, why: 'Not quite. That adds $h$ to the whole function. Replace every $x$ with $(x+h)$ instead.' },
    ],
  },
  {
    id: 'fp-ex1-check-divide',
    kind: 'check',
    prompt: `After cancelling, a student has $${LIM} \\frac{8xh + 4h^{2} + h}{h}$. What comes next?`,
    choices: [
      { id: 'divide', label: `Divide one $h$ out of every term: $${LIM}\\left(8x + 4h + 1\\right)$.`, correct: true, why: 'Right: every term has an $h$, so one $h$ divides out of each term.' },
      { id: 'plug', label: 'Plug in $h = 0$ now.', correct: false, why: 'Not quite. There is still an $h$ in the denominator, so that would give $\\frac{0}{0}$. Divide it out first.' },
      { id: 'all', label: `Cancel every $h$: $${LIM}\\left(8x + 4 + 1\\right)$.`, correct: false, why: 'Not quite. Divide out only one $h$ per term: $\\frac{4h^{2}}{h} = 4h$.' },
    ],
  },

  // ---- chapter 3: Example 2 (6:03)
  { id: 'fp-ex2', kind: 'section', title: 'Example 2: f(x) = √(2x − 1)', chapter: 3 },
  {
    id: 'fp-ex2-start',
    kind: 'text',
    md: 'Start the same way: find $f(x+h)$, then plug both into the formula. The next logical step would be to collect like terms, but they are under square roots, and a square root doesn\'t split up.',
  },
  { id: 'fp-ex2-nosplit', kind: 'remember', md: '$\\sqrt{2x + 2h - 1} \\neq \\sqrt{2x} + \\sqrt{2h} - \\sqrt{1}$' },
  {
    id: 'fp-ex2-conjugate',
    kind: 'text',
    md: 'So we pull a tool from our math toolbox: multiply by the [[conjugate]]. It is a fraction with the same top and bottom, so it equals $1$, just like $\\frac{4}{4} = 1$. To build it, keep the same two terms but change the sign in the middle.',
  },
  {
    id: 'fp-ex2-rule',
    kind: 'rule',
    title: 'Multiplying by the conjugate',
    md: 'The top always becomes the first term squared minus the second term squared. The middle terms cancel, because one is negative and one is positive:\n\n$$\\left(\\sqrt{A} - \\sqrt{B}\\right)\\left(\\sqrt{A} + \\sqrt{B}\\right) = \\left(\\sqrt{A}\\right)^{2} - \\left(\\sqrt{B}\\right)^{2}$$',
  },
  { id: 'fp-ex2-remember', kind: 'remember', md: 'Squaring a square root removes the root: $\\left(\\sqrt{a}\\right)^{2} = a$. On the bottom, keep $h$ times the conjugate; the $h$ cancels later.' },
  {
    id: 'fp-ex2-example',
    kind: 'example',
    title: 'Example 2: f(x) = √(2x − 1)',
    prompt: 'Use first principles to find $f\'(x)$ for $f(x) = \\sqrt{2x - 1}$.',
    t: 363.1,
    steps: [
      { math: `f'(x) = ${LIM} \\frac{f(x+h) - f(x)}{h}`, why: 'The same formula. Find $f(x+h)$ first.' },
      { math: `f(x+h) = \\sqrt{2(x+h) - 1} = ${A2}`, why: 'Remove the $x$, put in $(x+h)$, and expand once inside the root.' },
      { math: `f'(x) = ${LIM} \\frac{${A2} - ${B2}}{h}`, why: 'Plug both into the formula. We can\'t collect like terms, because the roots don\'t split.' },
      {
        math: `= ${LIM} \\frac{${A2} - ${B2}}{h} \\times \\frac{${A2} + ${B2}}{${A2} + ${B2}}`,
        why: 'Multiply by the conjugate: the same two terms with a plus instead of the minus, the same on top and bottom.',
      },
      {
        math: `= ${LIM} \\frac{\\left(${A2}\\right)^{2} - \\left(${B2}\\right)^{2}}{h\\left(${A2} + ${B2}\\right)}`,
        why: 'The top becomes the first term squared minus the second term squared. The bottom is $h$ times the conjugate.',
      },
      { math: `= ${LIM} \\frac{2x + 2h - 1 - (2x - 1)}{h\\left(${A2} + ${B2}\\right)}`, why: 'Squaring a square root removes the root.' },
      { math: `= ${LIM} \\frac{2h}{h\\left(${A2} + ${B2}\\right)}`, why: 'Apply the negative: $2x$ and $-2x$ cancel, and $-1$ and $+1$ cancel (negative times negative is positive).' },
      { math: `= ${LIM} \\frac{2}{${A2} + ${B2}}`, why: 'There is an $h$ in the numerator and one in the denominator, so divide them out.' },
      {
        math: `= \\frac{2}{\\sqrt{2x + 2(0) - 1} + ${B2}}`,
        why: 'Now we can apply the limit: the $h$ left is inside a root that is being added, so the denominator won\'t go to $0$.',
      },
      { math: `= \\frac{2}{2${B2}}`, why: 'Two of the same thing: $\\sqrt{2x - 1} + \\sqrt{2x - 1} = 2\\sqrt{2x - 1}$.' },
      { math: `\\therefore f'(x) = \\frac{1}{${B2}}`, why: 'The two 2s reduce.' },
    ],
    answer: `f'(x) = \\frac{1}{${B2}}`,
  },
  {
    id: 'fp-ex2-check-conjugate',
    kind: 'check',
    prompt: 'What do we multiply $\\frac{\\sqrt{3x + 3h + 4} - \\sqrt{3x + 4}}{h}$ by?',
    choices: [
      {
        id: 'right',
        label: '$\\frac{\\sqrt{3x + 3h + 4} + \\sqrt{3x + 4}}{\\sqrt{3x + 3h + 4} + \\sqrt{3x + 4}}$',
        correct: true,
        why: 'Right: the same two terms, the sign in the middle changed, and the same on top and bottom.',
      },
      {
        id: 'same-sign',
        label: '$\\frac{\\sqrt{3x + 3h + 4} - \\sqrt{3x + 4}}{\\sqrt{3x + 3h + 4} - \\sqrt{3x + 4}}$',
        correct: false,
        why: 'Not quite. The sign in the middle has to change, or the roots won\'t go away.',
      },
      { id: 'top-only', label: '$\\sqrt{3x + 3h + 4} + \\sqrt{3x + 4}$', correct: false, why: 'Not quite. Whatever goes on top must go on the bottom too, so we are multiplying by $1$.' },
    ],
  },
  {
    id: 'fp-ex2-check-why',
    kind: 'check',
    prompt: `Why can we plug in $h = 0$ in $${LIM} \\frac{2}{${A2} + ${B2}}$, but not one line earlier?`,
    choices: [
      {
        id: 'right',
        label: 'Earlier, $h$ multiplied the whole bottom, so the bottom would become $0$. Now $h$ is only inside a root being added.',
        correct: true,
        why: 'Right: the bottom now goes to $2\\sqrt{2x - 1}$, not $0$.',
      },
      { id: 'roots', label: 'The square roots are gone now.', correct: false, why: 'Not quite. The roots are still on the bottom. What matters is that the bottom no longer goes to $0$.' },
      { id: 'top', label: 'The top has no $h$ in it any more.', correct: false, why: 'Not quite. The top was never the problem; a $0$ in the denominator is.' },
    ],
  },

  // ---- chapter 4: Recap (13:01)
  { id: 'fp-recap', kind: 'section', title: 'Recap', chapter: 4 },
  {
    id: 'fp-recap-text',
    kind: 'text',
    md: 'Example 2 had a lot of steps. We found $f(x+h)$ and plugged it and $f(x)$ into the formula. We couldn\'t simplify, so we multiplied by the conjugate. That squared the first and second terms on top and left $h$ times the conjugate on the bottom. Subtracting the like terms left $\\frac{2h}{h(\\ldots)}$, so the $h$ cancelled. Then we applied $h = 0$, added the two roots and reduced.',
  },
  {
    id: 'fp-recap-remember',
    kind: 'remember',
    md: 'If an extra $h$ had been left in the denominator, plugging in $h = 0$ would make it $0$ (undefined), and we couldn\'t find the derivative. Cancel the $h$ first.',
  },
  {
    id: 'fp-recap-check',
    kind: 'check',
    prompt: 'For $f(x) = \\sqrt{3x + 4}$, a student reaches $\\lim_{h \\to 0} \\frac{3h}{h\\left(\\sqrt{3x + 3h + 4} + \\sqrt{3x + 4}\\right)}$. What is $f\'(x)$?',
    choices: [
      { id: 'right', label: '$\\frac{3}{2\\sqrt{3x + 4}}$', correct: true, why: 'Right: cancel the $h$, plug in $h = 0$, and $\\sqrt{3x + 4} + \\sqrt{3x + 4} = 2\\sqrt{3x + 4}$.' },
      { id: 'lost-two', label: '$\\frac{3}{\\sqrt{3x + 4}}$', correct: false, why: 'Not quite. Two of the same root make $2\\sqrt{3x + 4}$, and that 2 stays on the bottom.' },
      { id: 'undefined', label: 'It is undefined, because $h = 0$ makes the bottom $0$.', correct: false, why: 'Not quite. Cancel the $h$ on top with the $h$ on the bottom first; then the bottom isn\'t $0$.' },
    ],
  },
]

export const firstPrinciples: Lesson = {
  id: 'mcv4u.u1.first-principles',
  slug: 'derivative-from-first-principles',
  title: "The Derivative from First Principles",
  summary: "Use the limit definition to find f′(x) for polynomials and square roots (with the conjugate).",
  status: 'ready',
  video: {
    src: '/media/videos/first-principles.mp4',
    srcSd: '/media/videos/first-principles-720p.mp4',
    poster: '/media/posters/first-principles.jpg',
    captions: '/media/captions/first-principles.vtt',
    durationSec: 863.5,
    chapters: [
      { t: 0, title: "Intro" },
      { t: 8.6, title: "The first principles formula" },
      { t: 66.8, title: "Example 1: f(x) = 3x² − 5x" },
      { t: 363.1, title: "Example 2: f(x) = √(2x − 1)" },
      { t: 781, title: "Recap" },
    ],
    callouts: [
      // The board title is misspelled "First Principals" (on screen until the cut at 0:08.6).
      { t: 0, until: 8.6, kind: 'title', text: 'Derivatives Using First Principles' },
      // The pre-written minus sign sits against the exponent and reads like "=".
      { t: 67.5, until: 74, kind: 'key-step', text: 'Example 1: $f(x) = 3x^{2} - 5x$' },
      {
        t: 173,
        until: 180.5,
        kind: 'key-step',
        text: '$f(x+h) = 3(x + h)^{2} - 5(x + h)$\n$= 3x^{2} + 6xh + 3h^{2} - 5x - 5h$',
      },
      {
        t: 236.5,
        until: 243,
        kind: 'key-step',
        text: "$f'(x) = \\lim_{h \\to 0} \\frac{3x^{2} + 6xh + 3h^{2} - 5x - 5h - 3x^{2} + 5x}{h}$",
      },
      // He says "becomes from h squared to just one".
      { t: 284, until: 290, kind: 'correction', text: 'Dividing one $h$ out of $3h^{2}$ leaves $3h$: $\\frac{h^{2}}{h} = h$.' },
      { t: 390.5, until: 397, kind: 'key-step', text: '$f(x+h) = \\sqrt{2(x + h) - 1} = \\sqrt{2x + 2h - 1}$' },
      { t: 421, until: 428, kind: 'key-step', text: "$f'(x) = \\lim_{h \\to 0} \\frac{\\sqrt{2x + 2h - 1} - \\sqrt{2x - 1}}{h}$" },
      {
        t: 543.5,
        until: 550,
        kind: 'key-step',
        text: 'Multiply by $\\frac{\\sqrt{2x + 2h - 1} + \\sqrt{2x - 1}}{\\sqrt{2x + 2h - 1} + \\sqrt{2x - 1}}$ (the same on top and bottom, so it equals 1).',
      },
      // The difference-of-squares step is barely justified once the conjugate-video plug is cut.
      {
        t: 591,
        until: 599,
        kind: 'key-step',
        text: 'Why the middle terms vanish:\n$(\\sqrt{A} - \\sqrt{B})(\\sqrt{A} + \\sqrt{B}) = A - \\sqrt{AB} + \\sqrt{AB} - B = A - B$',
      },
      // "if we have a square root, that square is the same as just that square root and that 2 will cancel out"
      { t: 604, until: 612, kind: 'correction', text: 'Squaring a square root removes the root: $\\left(\\sqrt{a}\\right)^{2} = a$.' },
      // Audio sounds like "2h all over 2 of h"; the board shows 2h over h(...).
      { t: 652.5, until: 659, kind: 'key-step', text: '$= \\lim_{h \\to 0} \\frac{2h}{h\\left(\\sqrt{2x + 2h - 1} + \\sqrt{2x - 1}\\right)}$' },
      // He says "2 times 2x minus 1".
      { t: 760.5, until: 771, kind: 'correction', text: 'He means $2\\sqrt{2x - 1}$: $\\sqrt{2x - 1} + \\sqrt{2x - 1} = 2\\sqrt{2x - 1}$.' },
      // Recap drops "square root of" and says "numerator" twice.
      {
        t: 845.5,
        until: 860.5,
        kind: 'correction',
        text: 'Recap: $\\frac{2}{\\sqrt{2x - 1} + \\sqrt{2x - 1}} = \\frac{2}{2\\sqrt{2x - 1}}$, and the 2 on top cancels the 2 in the **denominator**.',
      },
    ],
  },
  notes: [
    '**The formula**',
    "$$f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$",
    'The goal is to plug in $h = 0$, but only once no denominator equals $0$. Dividing by $0$ is undefined: game over.',
    '',
    '**The steps**',
    '1. Find $f(x+h)$ first, on its own. Rewrite $f(x)$, erase every $x$ and put $(x+h)$ in brackets in each spot: $3(x+h)^{2}$, not $3x + h^{2}$.',
    '2. Expand, $(x+h)^{2} = x^{2} + 2xh + h^{2}$, and check for like terms.',
    '3. Plug $f(x+h)$ and $f(x)$ into the formula, keeping $\\lim_{h \\to 0}$ on every line.',
    '4. Negative $f(x)$ means the negative goes on every term: $-(3x^{2} - 5x) = -3x^{2} + 5x$. Cancel like terms.',
    "5. You still can't plug in $h = 0$. There's an $h$ in every term, so divide one $h$ out of each term and put the terms in brackets after the limit: $\\lim_{h \\to 0}(6x + 3h - 5)$.",
    '6. Now send $h$ to $0$.',
    '',
    '**Square roots**',
    "A root doesn't split: $\\sqrt{2x + 2h - 1} \\neq \\sqrt{2x} + \\sqrt{2h} - \\sqrt{1}$. Multiply by the conjugate: keep the same two terms, change the sign in the middle, and put the same thing on top and bottom. The top becomes first squared minus second squared; keep the bottom as $h(\\ldots)$, cancel the $h$, then plug in $h = 0$. Two of the same root: $\\sqrt{2x - 1} + \\sqrt{2x - 1} = 2\\sqrt{2x - 1}$.",
  ].join('\n'),
  skills: [SKILL.fxh, SKILL.poly, SKILL.root, SKILL.error, SKILL.notation],
  heldBackSkills: [SKILL.slope],
  practice: {
    targetMinutes: 20,
    // ≈ 20 min for an average student (seconds): two f(x+h) warm-ups 60 + 60, then the
    // full polynomial method 180, notation 60, error analysis ≈ 175 (130–270: it depends
    // on how much of the work has to be redone from the wrong line), a first conjugate
    // question, the polynomial method once more on a three-term f (210), and a harder
    // conjugate question last — the video's two examples, twice each. The two f(x+h) items
    // are listed separately so they come first, back to back.
    items: [
      { skillId: SKILL.fxh, count: 1, difficulty: 1 },
      { skillId: SKILL.fxh, count: 1, difficulty: 1 },
      { skillId: SKILL.poly, count: 1, difficulty: 1 },
      { skillId: SKILL.notation, count: 1, difficulty: 1 },
      { skillId: SKILL.error, count: 1, difficulty: 1 },
      { skillId: SKILL.root, count: 1, difficulty: 1 },
      { skillId: SKILL.poly, count: 1, difficulty: 2 },
      { skillId: SKILL.root, count: 1, difficulty: 2 },
    ],
  },
  goals: [
    'I can find f(x + h) by replacing every x with (x + h), in brackets, and expanding.',
    'I can find the derivative of a polynomial from first principles, dividing one h out of every term before letting h go to 0.',
    'I can find the derivative of a square root from first principles by multiplying by the conjugate.',
  ],
  notesDoc,
}
