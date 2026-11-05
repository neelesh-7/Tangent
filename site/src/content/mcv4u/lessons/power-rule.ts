import type { Lesson } from '../../types'
import { POWER_RULE_SKILL_IDS as S } from '../skills/power-rule'

/**
 * The Power Rule — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/power-rule.json). Practice/quiz skills live in
 * ../skills/power-rule.ts and follow the method used in the video.
 *
 * Callout times are FINAL-video seconds (media/edl/power-rule.render.json), each
 * checked against a frame grab of media/videos/power-rule.mp4.
 */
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
    // used by the tangent-slope practice and quiz items; the video itself only finds derivatives
    "**Not in the video (from Unit 1):** the slope of the tangent at $x = a$ is $f'(a)$, and the tangent line $y = mx + b$ goes through $(a, f(a))$. For $f(x) = x^{2}$ at $x = 3$: $m = f'(3) = 2(3) = 6$ and $f(3) = 9$, so $9 = 6(3) + b$, $b = -9$ and $y = 6x - 9$.",
  ].join('\n\n'),
  skills: [S.basicPolynomial, S.negativeExponents, S.roots, S.mixed, S.tangentSlope, S.errorAnalysis, S.notation],
  // ≈ 19.25 min for an average student (sum of estSeconds = 1155 s), easy → hard
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: S.basicPolynomial, count: 1, difficulty: 1 },
      { skillId: S.basicPolynomial, count: 1, difficulty: 2 },
      { skillId: S.negativeExponents, count: 1, difficulty: 1 },
      // difficulty 2, so it comes after the first rewriting items (its part (b) rewrites powers back)
      { skillId: S.notation, count: 1, difficulty: 2 },
      { skillId: S.negativeExponents, count: 1, difficulty: 2 },
      { skillId: S.roots, count: 1, difficulty: 1 },
      { skillId: S.roots, count: 1, difficulty: 2 },
      { skillId: S.tangentSlope, count: 1, difficulty: 1 },
      { skillId: S.mixed, count: 1, difficulty: 2 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: S.tangentSlope, count: 1, difficulty: 2 },
    ],
  },
  // 20 marks ≈ K/U 7 (35 %) · APP 5 (25 %) · TH 4 (20 %) · COM 4 (20 %); 1020 s = 17 min of work.
  // The two error-analysis items (d1: power-rule slips, d3: rewriting slips) and the two notation
  // items (d2: y′ and square roots, d3: f′(x) and cube roots) use different difficulties so the
  // pair never repeats the same question type.
  quiz: {
    timeLimitMinutes: 20,
    items: [
      { skillId: S.negativeExponents, count: 1, difficulty: 2 },
      { skillId: S.roots, count: 1, difficulty: 2 },
      { skillId: S.mixed, count: 1, difficulty: 2 },
      { skillId: S.tangentSlope, count: 1, difficulty: 1 },
      { skillId: S.tangentSlope, count: 1, difficulty: 2 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 1 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 3 },
      { skillId: S.notation, count: 1, difficulty: 2 },
      { skillId: S.notation, count: 1, difficulty: 3 },
    ],
  },
}
