import type { Lesson } from '../../types'
import { QUOTIENT_RULE_SKILL_IDS as SKILL } from '../skills/quotient-rule'

/**
 * The Quotient Rule — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/quotient-rule.json). Practice/quiz skills live in
 * ../skills/quotient-rule.ts and follow the method used in the video.
 *
 * Callout times are FINAL-video seconds (source times mapped through
 * media/edl/quotient-rule.render.json) and were checked against frame grabs.
 */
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
      // He refers back to the product rule, which has no lesson on the site yet.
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
  skills: [SKILL.linearOverQuadratic, SKILL.differentiate, SKILL.tangentSlope, SKILL.errorAnalysis, SKILL.simplify, SKILL.notation],
  // ≈ 20.2 min: 170 + 70 + 180 + 110 + 200 + 240 + 220 s (easy → hard; the session builder orders by difficulty).
  // One problem per slot, so a set mixes linear and quadratic tops and bottoms and ends on a
  // difficulty-3 quotient (quadratic or cubic over quadratic).
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.linearOverQuadratic, count: 1, difficulty: 1 },
      { skillId: SKILL.notation, count: 1, difficulty: 1 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 2 },
      { skillId: SKILL.simplify, count: 1, difficulty: 2 },
      { skillId: SKILL.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: SKILL.tangentSlope, count: 1, difficulty: 2 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 3 },
    ],
  },
  // 20 marks — K/U 7 (4 + 3), Application 5, Thinking 4, Communication 4 (simplify 2 + notation 2);
  // expected work ≈ 170 + 180 + 240 + 200 + 110 + 80 = 980 s ≈ 16.3 min.
  quiz: {
    timeLimitMinutes: 20,
    items: [
      { skillId: SKILL.linearOverQuadratic, count: 1, difficulty: 1 },
      { skillId: SKILL.differentiate, count: 1, difficulty: 2 },
      { skillId: SKILL.tangentSlope, count: 1, difficulty: 2 },
      { skillId: SKILL.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: SKILL.simplify, count: 1, difficulty: 2 },
      { skillId: SKILL.notation, count: 1, difficulty: 2 },
    ],
  },
}
