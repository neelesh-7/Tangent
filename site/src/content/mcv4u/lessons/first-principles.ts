import type { Lesson } from '../../types'

/**
 * The Derivative from First Principles — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/first-principles.json). Practice/quiz skills live in
 * ../skills/first-principles.ts and follow the method used in the video.
 *
 * Callout times are FINAL-video seconds (source time mapped through
 * media/edl/first-principles.render.json) and were checked against frame grabs.
 */
const SKILL = {
  fxh: 'mcv4u.first-principles.fxh',
  poly: 'mcv4u.first-principles.poly-derivative',
  root: 'mcv4u.first-principles.root-derivative',
  slope: 'mcv4u.first-principles.slope-at-point',
  error: 'mcv4u.first-principles.error-analysis',
  notation: 'mcv4u.first-principles.notation',
} as const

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
  skills: [SKILL.fxh, SKILL.poly, SKILL.root, SKILL.slope, SKILL.error, SKILL.notation],
  practice: {
    targetMinutes: 20,
    // ≈ 20 min for an average student (seconds): two f(x+h) warm-ups 90 + 90, then the
    // full polynomial method 210, notation 60, error analysis ≈ 205 (150–300: it depends
    // on how much of the work has to be redone from the wrong line), slope 230 (the full
    // method again, then f'(a)), and the conjugate question last, 270. The two f(x+h)
    // items are listed separately so they come first, back to back, instead of one
    // dropping in after the slope question.
    items: [
      { skillId: SKILL.fxh, count: 1, difficulty: 1 },
      { skillId: SKILL.fxh, count: 1, difficulty: 1 },
      { skillId: SKILL.poly, count: 1, difficulty: 1 },
      { skillId: SKILL.notation, count: 1, difficulty: 1 },
      { skillId: SKILL.error, count: 1, difficulty: 1 },
      { skillId: SKILL.slope, count: 1, difficulty: 1 },
      { skillId: SKILL.root, count: 1, difficulty: 2 },
    ],
  },
  quiz: {
    timeLimitMinutes: 20,
    // 20 marks, ≈ 18 min of work: K/U 7 = 35 % (poly [4] + root [3]), Application 5 = 25 %
    // (slope [5]: f'(x), then f'(a)), Thinking 4 = 20 % (error analysis [4]), Communication
    // 4 = 20 % (notation [2] × 2: the polynomial lines, then the conjugate line and why
    // h = 0 can be plugged in at the end).
    items: [
      { skillId: SKILL.poly, count: 1, difficulty: 2 },
      { skillId: SKILL.root, count: 1, difficulty: 1 },
      { skillId: SKILL.slope, count: 1, difficulty: 2 },
      { skillId: SKILL.error, count: 1, difficulty: 1 },
      { skillId: SKILL.notation, count: 1, difficulty: 1 },
      { skillId: SKILL.notation, count: 1, difficulty: 3 },
    ],
  },
}
