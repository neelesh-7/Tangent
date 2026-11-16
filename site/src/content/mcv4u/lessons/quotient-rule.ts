import type { Lesson, NotesBlock } from '../../types'
import { QUOTIENT_RULE_SKILL_IDS as SKILL } from '../skills/quotient-rule'

/**
 * The Quotient Rule — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/quotient-rule.json). Practice skills live in
 * ../skills/quotient-rule.ts and follow the method used in the video.
 * There is no lesson quiz (owner decision): practice, then the unit test and the course exam.
 * Tangent lines are their own class lesson ("Equations of Tangents"), so nothing here asks for one.
 *
 * Callout times are FINAL-video seconds (source times mapped through
 * media/edl/quotient-rule.render.json) and were checked against frame grabs.
 *
 * notesDoc follows the video chapter by chapter. The video has one board example, worked
 * across chapters 1–6: the full example block sits in its own chapter ("Example"), and each
 * later section explains one of his steps. Text fields are markdown with $latex$; an example's
 * steps[].math and answer are plain LaTeX (no $). [[word]] is a blank on the printable blank
 * notes. Example t = final-video second where it starts.
 */
const H_TOP = '2(x^{2} - 3) - (2x + 1)(2x)'
const BOTTOM = '(x^{2} - 3)^{2}'

const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'qr-intro', kind: 'section', title: 'Intro', chapter: 0 },
  { id: 'qr-intro-text', kind: 'text', md: 'Today we take derivatives using the [[quotient rule]], for a function that is one function divided by another.' },
  { id: 'qr-intro-rule', kind: 'rule', title: 'The quotient rule', md: "$$\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^{2}}$$" },
  {
    id: 'qr-intro-check',
    kind: 'check',
    prompt: 'In the quotient rule, what goes on the bottom?',
    choices: [
      { id: 'right', label: '$g^{2}$, the bottom function squared', correct: true, why: 'Right: everything is divided by $g$ squared.' },
      { id: 'gprime', label: "$(g')^{2}$, the derivative of the bottom squared", correct: false, why: "Not quite. It is $g$ squared, not $g'$ squared." },
      { id: 'g', label: '$g$, the bottom function', correct: false, why: 'Not quite. The bottom function is squared: $g^{2}$.' },
    ],
  },

  // ---- chapter 1: Example (0:07)
  { id: 'qr-ex', kind: 'section', title: 'Example: h(x) = (2x + 1)/(x² − 3)', chapter: 1 },
  {
    id: 'qr-ex-text',
    kind: 'text',
    md: "The quotient rule still has the two pieces from the product rule, $f'g$ and $fg'$. This time there is a [[minus]] between them instead of the plus, and it is all divided by $g$ squared.",
  },
  {
    id: 'qr-ex-example',
    kind: 'example',
    title: 'Example: h(x) = (2x + 1)/(x² − 3)',
    prompt: "Find $h'(x)$ for $h(x) = \\frac{2x + 1}{x^{2} - 3}$.",
    t: 7.8,
    steps: [
      { math: 'f(x) = 2x + 1 \\qquad g(x) = x^{2} - 3', why: 'Identify $f$ and $g$: $f(x)$ is the top and $g(x)$ is the bottom.' },
      {
        math: "f'(x) = 2 \\qquad g'(x) = 2x",
        why: 'Take the two primes first, with the power rule. $2x$ goes to $2$ and $x^{2}$ goes to $2x$; the constants $1$ and $-3$ go to $0$.',
      },
      { math: `h'(x) = \\frac{${H_TOP}}{${BOTTOM}}`, why: "Plug in: $f'(x)$ times $g(x)$, minus $f(x)$ times $g'(x)$, all divided by $g(x)$ squared, not $g'(x)$." },
      { math: `= \\frac{2x^{2} - 6 - (4x^{2} + 2x)}{${BOTTOM}}`, why: 'Expand the top a little bit, keeping the product we subtract in brackets.' },
      { math: `= \\frac{2x^{2} - 6 - 4x^{2} - 2x}{${BOTTOM}}`, why: 'Apply the negative in, to every term in the bracket.' },
      { math: `= \\frac{-2x^{2} - 2x - 6}{${BOTTOM}}`, why: 'Collect like terms: $2x^{2}$ and $-4x^{2}$ give $-2x^{2}$.' },
      { math: `\\therefore h'(x) = \\frac{-2(x^{2} + x + 3)}{${BOTTOM}}`, why: 'If you want, factor out $-2$. It is not required.' },
    ],
    answer: `h'(x) = \\frac{-2x^{2} - 2x - 6}{${BOTTOM}} = \\frac{-2(x^{2} + x + 3)}{${BOTTOM}}`,
  },
  {
    id: 'qr-ex-check',
    kind: 'check',
    prompt: 'How is the quotient rule different from the product rule?',
    choices: [
      { id: 'right', label: 'There is a minus instead of the plus on top, and it is all divided by $g$ squared.', correct: true, why: "Right: the same two pieces, $f'g$ and $fg'$, with a minus, over $g^{2}$." },
      { id: 'divide', label: "It is just $\\frac{f'}{g'}$.", correct: false, why: 'Not quite. We plug $f$, $f\'$, $g$ and $g\'$ into the rule; we can\'t just divide the two primes.' },
      { id: 'pieces', label: "The two pieces are $f'g'$ and $fg$.", correct: false, why: "Not quite. The pieces are the same as in the product rule: $f'g$ and $fg'$." },
    ],
  },

  // ---- chapter 2: Identify f and g (0:30)
  { id: 'qr-identify', kind: 'section', title: 'Identify f and g', chapter: 2 },
  {
    id: 'qr-identify-text',
    kind: 'text',
    md: 'Start by identifying $f$ and $g$. For the quotient rule this is usually easy: $f(x)$ is the [[top]] and $g(x)$ is the [[bottom]].',
  },
  {
    id: 'qr-identify-check',
    kind: 'check',
    prompt: 'For $h(x) = \\frac{5x - 2}{x^{2} + 4}$, which is $g(x)$?',
    choices: [
      { id: 'right', label: '$x^{2} + 4$', correct: true, why: 'Right: $g(x)$ is the bottom.' },
      { id: 'top', label: '$5x - 2$', correct: false, why: 'Not quite. That is the top, $f(x)$.' },
      { id: 'prime', label: '$2x$', correct: false, why: "Not quite. That is $g'(x)$. $g(x)$ is the bottom itself, $x^{2} + 4$." },
    ],
  },

  // ---- chapter 3: Take the two primes first (0:47)
  { id: 'qr-primes', kind: 'section', title: 'Take the two primes first: f′(x) and g′(x)', chapter: 3 },
  {
    id: 'qr-primes-text',
    kind: 'text',
    md: "Before plugging into the quotient formula, take the two primes, $f'(x)$ and $g'(x)$, with the power rule. For $2x + 1$: $x$ goes to $1$, so $2x$ goes to $2$. For $x^{2} - 3$: $x^{2}$ goes to $2x$.",
  },
  { id: 'qr-primes-remember', kind: 'remember', md: 'All constants always go to $0$: the $1$ in $2x + 1$ and the $-3$ in $x^{2} - 3$.' },
  {
    id: 'qr-primes-check',
    kind: 'check',
    prompt: 'For $f(x) = 5x - 2$ and $g(x) = x^{2} + 4$, which pair is right?',
    choices: [
      { id: 'right', label: "$f'(x) = 5$ and $g'(x) = 2x$", correct: true, why: 'Right: the power rule on each, and the constants go to $0$.' },
      { id: 'constants', label: "$f'(x) = 3$ and $g'(x) = 2x + 4$", correct: false, why: 'Not quite. Constants go to $0$: the $-2$ and the $4$ both disappear.' },
      { id: 'kept', label: "$f'(x) = 5x$ and $g'(x) = 2x^{2}$", correct: false, why: 'Not quite. Subtract 1 from each power too: $5x \\to 5$ and $x^{2} \\to 2x$.' },
    ],
  },

  // ---- chapter 4: Plug into the quotient rule (1:21)
  { id: 'qr-plug', kind: 'section', title: 'Plug into the quotient rule', chapter: 4 },
  {
    id: 'qr-plug-text',
    kind: 'text',
    md: "$h'(x)$ equals $f'(x)$ times $g(x)$, minus $f(x)$ times $g'(x)$, all divided by $g(x)$ squared. Keep each product in brackets: $2(x^{2} - 3) - (2x + 1)(2x)$.",
  },
  { id: 'qr-plug-remember', kind: 'remember', md: "Divide by $g(x)$ squared, not $g'(x)$: here the bottom is $(x^{2} - 3)^{2}$." },
  {
    id: 'qr-plug-ponder',
    kind: 'ponder',
    prompt: "He stresses that the bottom is $g(x)$ squared, \"not $g'(x)$\". For $h(x) = \\frac{x + 4}{3x - 1}$, what is the bottom of $h'(x)$?",
    reveal: "$(3x - 1)^{2}$, the original bottom squared. $g'(x) = 3$ only shows up on top, in $f(x)g'(x)$.",
  },
  {
    id: 'qr-plug-check',
    kind: 'check',
    prompt: 'For $h(x) = \\frac{5x - 2}{x^{2} + 4}$, which line plugs in correctly?',
    choices: [
      { id: 'right', label: "$h'(x) = \\frac{5(x^{2} + 4) - (5x - 2)(2x)}{(x^{2} + 4)^{2}}$", correct: true, why: "Right: $f'g$ first, minus $fg'$, all over $g$ squared." },
      { id: 'order', label: "$h'(x) = \\frac{(5x - 2)(2x) - 5(x^{2} + 4)}{(x^{2} + 4)^{2}}$", correct: false, why: "Not quite. Order matters on top: $f'(x)g(x)$ comes first." },
      { id: 'gprime', label: "$h'(x) = \\frac{5(x^{2} + 4) - (5x - 2)(2x)}{(2x)^{2}}$", correct: false, why: "Not quite. Divide by $g(x)$ squared, not $g'(x)$ squared." },
    ],
  },

  // ---- chapter 5: Expand, apply the negative, collect like terms (1:59)
  { id: 'qr-simplify', kind: 'section', title: 'Expand, apply the negative, collect like terms', chapter: 5 },
  {
    id: 'qr-simplify-text',
    kind: 'text',
    md: 'Expand the top a little bit, keeping the product we subtract in brackets: $2x^{2} - 6 - (4x^{2} + 2x)$. Then apply the [[negative]] in, to every term in that bracket, and collect like terms. The bottom stays as $(x^{2} - 3)^{2}$.',
  },
  { id: 'qr-simplify-remember', kind: 'remember', md: 'The negative goes to every term in the bracket: $-(4x^{2} + 2x) = -4x^{2} - 2x$.' },
  {
    id: 'qr-simplify-check',
    kind: 'check',
    prompt: 'Simplify the top: $5x^{2} + 20 - (10x^{2} - 4x)$.',
    choices: [
      { id: 'right', label: '$-5x^{2} + 4x + 20$', correct: true, why: 'Right: the negative changes both signs, then $5x^{2} - 10x^{2} = -5x^{2}$.' },
      { id: 'negative', label: '$-5x^{2} - 4x + 20$', correct: false, why: 'Not quite. The negative goes to every term: $-(-4x) = +4x$.' },
      { id: 'like', label: '$15x^{2} - 4x + 20$', correct: false, why: 'Not quite. Apply the negative first: $5x^{2} - 10x^{2} = -5x^{2}$.' },
    ],
  },

  // ---- chapter 6: Optional: factor out −2 (2:48)
  { id: 'qr-factor', kind: 'section', title: 'Optional: factor out −2', chapter: 6 },
  {
    id: 'qr-factor-text',
    kind: 'text',
    md: 'If you want, factor a common factor out of the top, here $-2$. It is not required. The $-2$ stays in front: $\\frac{-2(x^{2} + x + 3)}{(x^{2} - 3)^{2}}$.',
  },
  {
    id: 'qr-factor-check',
    kind: 'check',
    prompt: 'Factor $-2$ out of $-2x^{2} - 2x - 6$.',
    choices: [
      { id: 'right', label: '$-2(x^{2} + x + 3)$', correct: true, why: 'Right: dividing each term by $-2$ gives $x^{2} + x + 3$, and the $-2$ stays in front.' },
      { id: 'dropped', label: '$x^{2} + x + 3$', correct: false, why: 'Not quite. Factoring keeps the $-2$ in front of the bracket.' },
      { id: 'signs', label: '$-2(x^{2} - x - 3)$', correct: false, why: 'Not quite. $\\frac{-2x}{-2} = x$ and $\\frac{-6}{-2} = 3$, so the signs inside are plus.' },
    ],
  },
]

export const quotientRule: Lesson = {
  id: 'mcv4u.u2.quotient-rule',
  slug: 'quotient-rule',
  title: "The Quotient Rule",
  summary: "Differentiate a quotient: find f′ and g′ first, then use (f′g − fg′)/g².",
  status: 'ready',
  video: {
    src: '/media/videos/quotient-rule.mp4',
    srcSd: '/media/videos/quotient-rule-720p.mp4',
    poster: '/media/posters/quotient-rule.jpg',
    captions: '/media/captions/quotient-rule.vtt',
    durationSec: 188.9,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: "Intro" },
      { t: 7.8, title: "Example: h(x) = (2x + 1)/(x² − 3)" },
      { t: 30.9, title: "Identify f and g" },
      { t: 47.3, title: "Take the two primes first: f′(x) and g′(x)" },
      { t: 81.5, title: "Plug into the quotient rule" },
      { t: 119.2, title: "Expand, apply the negative, collect like terms" },
      { t: 168.4, title: "Optional: factor out −2" },
    ],
    callouts: [
      // Board title still reads "Derivatives Using Product & Quotient Rule"; this video is the quotient rule only.
      { t: 0.3, until: 7.7, kind: 'title', text: 'Derivatives Using the Quotient Rule' },
      // He says "f prime of g" (0:18–0:23) for f′ times g.
      { t: 18.2, until: 23.3, kind: 'correction', text: "“f prime of g” means $f'g$: $f'(x)$ times $g(x)$." },
      // He refers back to the product rule (its own lesson, 1.3), so this recaps both rules side by side.
      {
        t: 23.4,
        until: 30.6,
        kind: 'key-step',
        text: "Product rule: $(f\\cdot g)' = f'g + fg'$\nQuotient rule: $\\left(\\dfrac{f}{g}\\right)' = \\dfrac{f'g - fg'}{g^{2}}$",
      },
      // "So this is our f of x prime" (1:06.8–1:10.7)
      { t: 66.8, until: 72.5, kind: 'correction', text: "“f of x prime” means $f'(x)$, the derivative of the top." },
      // f′ and g′ are both on the board by 1:19.
      { t: 79.5, until: 86.5, kind: 'key-step', text: "$f'(x) = 2 \\qquad g'(x) = 2x$" },
      // the plugged-in line is complete (with its denominator) by 1:58.5
      {
        t: 118.5,
        until: 125.5,
        kind: 'key-step',
        text: "$h'(x) = \\dfrac{2(x^{2} - 3) - (2x + 1)(2x)}{(x^{2} - 3)^{2}}$",
      },
      // expanded line; the "(2" → "(4" overwrite was cut, so the board jumps here
      { t: 133, until: 139.8, kind: 'key-step', text: '$= \\dfrac{2x^{2} - 6 - (4x^{2} + 2x)}{(x^{2} - 3)^{2}}$' },
      // He says "2x minus 6 minus 4x squared minus 2" and the board shows "2x" without its square until ~2:32.
      {
        t: 140,
        until: 152.5,
        kind: 'correction',
        text: 'Applying the negative gives $2x^{2} - 6 - 4x^{2} - 2x$\n(the first term is $2x^{2}$, and the last is $-2x$)',
      },
      // He hides the board while writing the collected line.
      { t: 162.5, until: 171, kind: 'key-step', text: '$= \\dfrac{-2x^{2} - 2x - 6}{(x^{2} - 3)^{2}}$' },
      // He says "it will be x squared plus x plus 3" without the −2 out front (the board has it).
      {
        t: 172.8,
        until: 181.5,
        kind: 'correction',
        text: 'Factoring out $-2$ keeps it in front:\n$= \\dfrac{-2(x^{2} + x + 3)}{(x^{2} - 3)^{2}}$',
      },
    ],
  },
  notes: [
    "**The quotient rule:** $\\left(\\dfrac{f}{g}\\right)' = \\dfrac{f'g - fg'}{g^{2}}$. It has the same two pieces as the product rule, $f'g$ and $fg'$, but with a **minus** instead of the plus, and it's all divided by $g$ squared.",
    [
      '**1. Identify $f$ and $g$:** $f(x)$ is the top, $g(x)$ is the bottom.',
      "**2. Take the two primes first:** find $f'(x)$ and $g'(x)$ with the power rule. All constants always go to $0$.",
      "**3. Plug into the formula:** $f'(x)$ times $g(x)$, **minus** $f(x)$ times $g'(x)$, all divided by $g(x)$ squared, *not* $g'(x)$. Keep each product in brackets.",
      '**4. Expand the top**, keeping the product you subtract in brackets: $2x^{2} - 6 - (4x^{2} + 2x)$.',
      '**5. Apply the negative in** to every term in that bracket: $2x^{2} - 6 - 4x^{2} - 2x$.',
      '**6. Collect like terms.** The bottom stays as $(g(x))^{2}$.',
      '**7. If you want, factor out** a common factor such as $-2$. It is not required.',
    ].join('\n'),
    "**Example:** $h(x) = \\dfrac{2x + 1}{x^{2} - 3}$ gives $h'(x) = \\dfrac{-2x^{2} - 2x - 6}{(x^{2} - 3)^{2}} = \\dfrac{-2(x^{2} + x + 3)}{(x^{2} - 3)^{2}}$.",
    "*Tips from us (not from the video):* order matters on top. $f'g$ comes first; writing $fg' - f'g$ flips the sign of your answer. And $\\left(\\dfrac{f}{g}\\right)'$ is **not** $\\dfrac{f'}{g'}$. You don't need to expand the bottom. Any equivalent answer is marked correct, factored or not.",
  ].join('\n\n'),
  // SKILL.derivativeAtPoint is held back: evaluating h'(a) isn't done in this video (the class
  // teaches it in "Equations of Tangents", not recorded yet). Re-add it here and below then.
  skills: [SKILL.linearOverQuadratic, SKILL.differentiate, SKILL.errorAnalysis, SKILL.simplify, SKILL.notation],
  heldBackSkills: [SKILL.derivativeAtPoint],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts).
  // One problem per slot, so a set mixes linear and quadratic tops and bottoms and ends on a
  // difficulty-3 quotient (quadratic or cubic over quadratic).
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.linearOverQuadratic, count: 1, difficulty: 1 },
      // the video's one example is linear over quadratic: a second one, step by step, opens the harder questions
      { skillId: SKILL.linearOverQuadratic, count: 1, difficulty: 2 },
      { skillId: SKILL.notation, count: 1, difficulty: 1 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 2 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 2 },
      { skillId: SKILL.simplify, count: 1, difficulty: 2 },
      { skillId: SKILL.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can identify f(x), the top, and g(x), the bottom, and take the two primes f′(x) and g′(x) first.',
    'I can plug into the quotient rule, (f′g − fg′)/g², keeping each product in brackets.',
    'I can simplify the top: expand, apply the negative to every term and collect like terms, leaving the bottom as g(x) squared.',
  ],
  notesDoc,
}
