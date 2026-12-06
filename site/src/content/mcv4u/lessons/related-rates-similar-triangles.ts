import type { Lesson, NotesBlock } from '../../types'
import { RELATED_RATES_CONES_SKILL_IDS as SKILL } from '../skills/related-rates-similar-triangles'

/**
 * Related rates, part 3: filling a conical tank. Video (recorded 2026-11-05), edited from
 * the five IMG_7721 clips in content order 826MB → 107MB → 8MB (pickup) → 234MB → 153MB (all five
 * share one creation time; see media/edl/related-rates-cones.json and
 * media/analysis/IMG_7721_826MB.json). He solves it two ways: the product rule with
 * dr/dt = (1/3) dh/dt, and substituting r = h/3 first.
 *
 * He says (and the board says) "4 meters squared per minute": every time, a correction callout
 * gives m³/min. Callout and chapter times are FINAL-video seconds (source times mapped through
 * media/edl/related-rates-cones.render.json) and were checked against frame grabs of the render.
 * notesDoc is built only from the video; tips that are not in it are marked "From us".
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Example (0:00)
  { id: 'rrk-ex', kind: 'section', title: 'Example: water filling a conical tank', chapter: 0 },
  {
    id: 'rrk-ex-text',
    kind: 'text',
    md: 'A conical tank, point down, is $9$ m deep with a radius of $3$ m at the top. Water enters at $4$ m³/min (the board says m²; a volume per minute is in cubic metres). How fast is the depth changing when the water is $6$ m deep?',
  },
  {
    id: 'rrk-ex-example',
    kind: 'example',
    title: 'Example: the conical tank, way 1',
    prompt: 'A conical tank is $9$ m deep with a radius of $3$ m at the top. Water enters at $4$ m³/min. Find $\\frac{dh}{dt}$ when the water is $6$ m deep.',
    t: 0,
    // one result per display line, as in practice: the givens in the words, "Find" on its own short
    // line (Given and Find on one line ran off a 320 px phone), then r and dr/dt as two steps, like
    // the video's two chapters
    steps: [
      { math: '\\text{Find: } \\frac{dh}{dt}', why: 'Underline the givens and the unknown. We are given that it is a cone, $\\frac{dV}{dt} = 4$ m³/min and $h = 6$ m. The $6$ m is when we want the rate; $9$ m is the full tank.' },
      { math: 'V = \\frac{1}{3}\\pi r^{2}h \\quad (1)', why: 'It is a cone and we are dealing with its volume.' },
      { math: '\\frac{dV}{dt} = \\frac{1}{3}\\pi\\left(2rh\\frac{dr}{dt} + r^{2}\\frac{dh}{dt}\\right) \\quad (2)', why: 'Differentiate with respect to time. $r$ and $h$ both change, so use the product rule; $\\frac{1}{3}\\pi$ stays in front.' },
      { math: 'r = \\frac{1}{3}h', why: 'Draw it: the radius is $3$ when the depth is $9$, and the cone is straight, so this holds at every depth.' },
      { math: '\\frac{dr}{dt} = \\frac{1}{3}\\frac{dh}{dt}', why: 'The rates keep the same ratio too.' },
      { math: '\\frac{dV}{dt} = \\frac{1}{3}\\pi\\left(2\\left(\\frac{h}{3}\\right)h\\cdot\\frac{1}{3}\\frac{dh}{dt} + \\left(\\frac{h}{3}\\right)^{2}\\frac{dh}{dt}\\right) = \\frac{1}{9}\\pi h^{2}\\frac{dh}{dt}', why: 'Substitute both into equation (2) and collect: $\\frac{2h^{2}}{9} + \\frac{h^{2}}{9} = \\frac{h^{2}}{3}$.' },
      { math: '4 = \\frac{1}{9}\\pi(6)^{2}\\frac{dh}{dt} = 4\\pi\\frac{dh}{dt}', why: 'Plug in $\\frac{dV}{dt} = 4$ and $h = 6$, not $9$.' },
      { math: '\\therefore \\frac{dh}{dt} = \\frac{1}{\\pi} \\approx 0.32\\text{ m/min}', why: 'Divide by $4\\pi$.' },
    ],
    answer: '\\frac{dh}{dt} = \\frac{1}{\\pi}\\text{ m/min}',
  },
  {
    id: 'rrk-ex-check',
    kind: 'check',
    prompt: 'Water enters a tank at $4$ "per minute". What are the right units?',
    choices: [
      { id: 'right', label: 'm³/min', correct: true, why: 'Right: it is a volume per minute.' },
      { id: 'm2', label: 'm²/min', correct: false, why: 'Not quite. m² is an area; water volume is in cubic metres.' },
      { id: 'mmin', label: 'm/min', correct: false, why: 'Not quite. That is how fast a length changes, like $\\frac{dh}{dt}$.' },
    ],
  },

  // ---- chapter 1: Underline the givens and the unknown (0:20)
  { id: 'rrk-givens', kind: 'section', title: 'Underline the givens and the unknown', chapter: 1 },
  {
    id: 'rrk-givens-text',
    kind: 'text',
    md: 'Givens: it is a conical tank (the shape), $9$ m deep (the height), a radius of $3$ m at the top, and water enters at $4$ m³/min (the rate of the volume). The unknown is the whole question: how fast the depth changes [[when]] the water is $6$ m deep. That $6$ is a given too: it is the depth we substitute.',
  },
  {
    id: 'rrk-givens-check',
    kind: 'check',
    prompt: 'Which depth do we put into the rate equation?',
    choices: [
      { id: 'right', label: '$6$ m', correct: true, why: 'Right: we want the rate when the water is $6$ m deep.' },
      { id: 'nine', label: '$9$ m', correct: false, why: 'Not quite. $9$ m is the full tank; we care about the water at $6$ m.' },
      { id: 'three', label: '$3$ m', correct: false, why: 'Not quite. $3$ m is the radius at the top of the tank.' },
    ],
  },

  // ---- chapter 2: The relationship (1:19)
  { id: 'rrk-relation', kind: 'section', title: 'The relationship: V = ⅓πr²h', chapter: 2 },
  {
    id: 'rrk-relation-text',
    kind: 'text',
    md: 'We are dealing with the volume of a cone, with two variables, $r$ and $h$. There are two ways to solve it. The teacher shows the regular way first (differentiate, as in the last two questions), then the way many classes and textbooks teach (substitute first).',
  },
  { id: 'rrk-relation-rule', kind: 'rule', title: 'The cone’s volume', md: '$$V = \\frac{1}{3}\\pi r^{2}h \\quad (1)$$' },
  {
    id: 'rrk-relation-check',
    kind: 'check',
    prompt: 'How many changing variables are in $V = \\frac{1}{3}\\pi r^{2}h$ as the tank fills?',
    choices: [
      { id: 'right', label: 'Three: $V$, $r$ and $h$', correct: true, why: 'Right: the volume, the water’s radius and its depth all change.' },
      { id: 'two', label: 'Two: $V$ and $h$', correct: false, why: 'Not quite. The water’s radius grows as it rises too.' },
      { id: 'one', label: 'One: $V$', correct: false, why: 'Not quite. $r$ and $h$ change as the water rises.' },
    ],
  },

  // ---- chapter 3: Way 1 (2:20)
  { id: 'rrk-way1', kind: 'section', title: 'Way 1: differentiate first (product rule)', chapter: 3 },
  {
    id: 'rrk-way1-text',
    kind: 'text',
    md: 'Take the derivative with respect to time. Both $r$ and $h$ change, so this time we use the [[product rule]] on $r^{2}h$; $\\frac{1}{3}\\pi$ is a constant factor, like the $4\\pi$ in the balloon.',
  },
  { id: 'rrk-way1-rule', kind: 'rule', title: 'Equation (2)', md: '$$\\frac{dV}{dt} = \\frac{1}{3}\\pi\\left(\\frac{d(r^{2})}{dt}\\cdot h + r^{2}\\frac{dh}{dt}\\right) = \\frac{1}{3}\\pi\\left(2rh\\frac{dr}{dt} + r^{2}\\frac{dh}{dt}\\right) \\quad (2)$$' },
  {
    id: 'rrk-way1-check',
    kind: 'check',
    prompt: 'Why does way 1 use the product rule?',
    choices: [
      { id: 'right', label: 'Both $r$ and $h$ change with time', correct: true, why: 'Right: $r^{2}h$ is a product of two changing variables.' },
      { id: 'const', label: 'Because $\\frac{1}{3}\\pi$ is a constant', correct: false, why: 'Not quite. The constant just stays in front; the product rule is for $r^{2}h$.' },
      { id: 'chain', label: 'It doesn’t; it only needs the power rule', correct: false, why: 'Not quite. $r$ and $h$ both depend on $t$, so we need the product rule.' },
    ],
  },

  // ---- chapter 4: What we have and what we need (3:26)
  { id: 'rrk-have', kind: 'section', title: 'What we have and what we need', chapter: 4 },
  {
    id: 'rrk-have-text',
    kind: 'text',
    md: 'In equation (2) we know $\\frac{dV}{dt} = 4$ and $h = 6$. We don’t know $r$ at that depth (the $3$ m is the full tank’s radius) or $\\frac{dr}{dt}$. So we must find $r$ and $\\frac{dr}{dt}$ first, then solve for $\\frac{dh}{dt}$.',
  },
  {
    id: 'rrk-have-check',
    kind: 'check',
    prompt: 'Why can’t we use $r = 3$ in equation (2)?',
    choices: [
      { id: 'right', label: '$3$ m is the radius of the full tank, not of the water at $6$ m', correct: true, why: 'Right: the water’s radius depends on its depth.' },
      { id: 'units', label: 'The units are wrong', correct: false, why: 'Not quite. $3$ m is a length, but it is the radius at the top.' },
      { id: 'never', label: 'We never need $r$', correct: false, why: 'Not quite. Equation (2) has $r$ in it, so we need it at $6$ m.' },
    ],
  },

  // ---- chapter 5: Draw it: r = h/3 (4:53)
  { id: 'rrk-draw', kind: 'section', title: 'Draw it: r = h/3', chapter: 5 },
  {
    id: 'rrk-draw-text',
    kind: 'text',
    md: 'When you are stuck, draw it. The full cone is $9$ m deep with a $3$ m radius, so the radius is one third of the height: $r = \\frac{1}{3}h$. The cone is straight, not jagged, so that relationship holds all the way down; at $6$ m deep, $r = 2$ m. Substitute $r = \\frac{h}{3}$ into equation (2).',
  },
  { id: 'rrk-draw-remember', kind: 'remember', md: 'The ratio comes from the full tank, $\\frac{r}{h} = \\frac{3}{9}$: radius on top, height underneath.' },
  {
    id: 'rrk-draw-check',
    kind: 'check',
    prompt: 'A cone is $12$ m deep with a radius of $4$ m at the top. What is $r$ in terms of $h$?',
    choices: [
      { id: 'right', label: '$r = \\frac{1}{3}h$', correct: true, why: 'Right: $\\frac{4}{12} = \\frac{1}{3}$.' },
      { id: 'flip', label: '$r = 3h$', correct: false, why: 'Not quite. That flips the ratio; the radius is the smaller one.' },
      { id: 'four', label: '$r = 4$', correct: false, why: 'Not quite. $4$ m is the radius at the top only; $r$ changes with $h$.' },
    ],
  },

  // ---- chapter 6: dr/dt = (1/3) dh/dt (6:37)
  { id: 'rrk-rates', kind: 'section', title: 'dr/dt = (1/3) dh/dt', chapter: 6 },
  {
    id: 'rrk-rates-text',
    kind: 'text',
    md: 'Because the cone is straight (linear), the rates are related the same way as $r$ and $h$: if $r = \\frac{1}{3}h$, then $\\frac{dr}{dt} = \\frac{1}{3}\\frac{dh}{dt}$.',
  },
  {
    id: 'rrk-rates-check',
    kind: 'check',
    prompt: 'If $r = \\frac{1}{2}h$ in a cone, what is $\\frac{dr}{dt}$?',
    choices: [
      { id: 'right', label: '$\\frac{1}{2}\\frac{dh}{dt}$', correct: true, why: 'Right: the rates keep the same ratio.' },
      { id: 'two', label: '$2\\frac{dh}{dt}$', correct: false, why: 'Not quite. The ratio stays $\\frac{1}{2}$, not flipped.' },
      { id: 'zero', label: '$0$', correct: false, why: 'Not quite. The radius grows as the water rises.' },
    ],
  },

  // ---- chapter 7: Solve (7:11)
  { id: 'rrk-solve', kind: 'section', title: 'Substitute and solve: dh/dt = 1/π', chapter: 7 },
  {
    id: 'rrk-solve-text',
    kind: 'text',
    md: 'Put $r = \\frac{h}{3}$ and $\\frac{dr}{dt} = \\frac{1}{3}\\frac{dh}{dt}$ into equation (2). The first term is $2\\cdot\\frac{h^{2}}{3}\\cdot\\frac{1}{3}\\frac{dh}{dt} = \\frac{2h^{2}}{9}\\frac{dh}{dt}$ and the second is $\\frac{h^{2}}{9}\\frac{dh}{dt}$, so $\\frac{dV}{dt} = \\frac{1}{9}\\pi h^{2}\\frac{dh}{dt}$. With $\\frac{dV}{dt} = 4$ and $h = 6$: $4 = 4\\pi\\frac{dh}{dt}$, so $\\frac{dh}{dt} = \\frac{1}{\\pi}$ m/min.',
  },
  {
    id: 'rrk-solve-check',
    kind: 'check',
    prompt: 'What is $\\frac{1}{3}\\pi\\left(\\frac{2h^{2}}{9} + \\frac{h^{2}}{9}\\right)$?',
    choices: [
      { id: 'right', label: '$\\frac{1}{9}\\pi h^{2}$', correct: true, why: 'Right: $\\frac{3h^{2}}{9} = \\frac{h^{2}}{3}$, times $\\frac{1}{3}\\pi$.' },
      { id: 'third', label: '$\\frac{1}{3}\\pi h^{2}$', correct: false, why: 'Not quite. The bracket is $\\frac{h^{2}}{3}$, and we still multiply by $\\frac{1}{3}\\pi$.' },
      { id: 'twentyseven', label: '$\\frac{1}{27}\\pi h^{2}$', correct: false, why: 'Not quite. Add the two terms first: $\\frac{2h^{2}}{9} + \\frac{h^{2}}{9} = \\frac{h^{2}}{3}$.' },
    ],
  },

  // ---- chapter 8: Way 2 (8:10)
  { id: 'rrk-way2', kind: 'section', title: 'Way 2: substitute r = h/3 first', chapter: 8 },
  {
    id: 'rrk-way2-text',
    kind: 'text',
    md: 'The only difference: put the relationship $r = \\frac{h}{3}$ into equation (1) before taking the derivative. That leaves one variable, $h$, so no product rule is needed. What goes in first is the ratio, which holds at every depth; the depth $6$ still goes in only after differentiating.',
  },
  {
    id: 'rrk-way2-example',
    kind: 'example',
    title: 'Example: the conical tank, way 2',
    prompt: 'The same tank: find $\\frac{dh}{dt}$ when $h = 6$ m by substituting $r = \\frac{h}{3}$ first.',
    t: 490.4,
    steps: [
      { math: 'V = \\frac{1}{3}\\pi\\left(\\frac{h}{3}\\right)^{2}h = \\frac{1}{27}\\pi h^{3}', why: 'Substitute $r = \\frac{h}{3}$: the $3$ is squared and multiplied by another $3$, so $27$.' },
      { math: '\\frac{dV}{dt} = \\frac{1}{27}\\pi\\left(3h^{2}\\right)\\frac{dh}{dt} = \\frac{1}{9}\\pi h^{2}\\frac{dh}{dt}', why: 'Differentiate with respect to time: the $3$ reduces with the $27$ to give $9$.' },
      { math: '4 = \\frac{6^{2}\\pi}{9}\\frac{dh}{dt} = 4\\pi\\frac{dh}{dt}', why: 'Plug in $\\frac{dV}{dt} = 4$ and $h = 6$.' },
      { math: '\\therefore \\frac{dh}{dt} = \\frac{1}{\\pi}\\text{ m/min}', why: 'The same answer as way 1.' },
    ],
    answer: '\\frac{dh}{dt} = \\frac{1}{\\pi}\\text{ m/min}',
  },
  {
    id: 'rrk-way2-check',
    kind: 'check',
    prompt: 'What is $\\frac{1}{3}\\pi\\left(\\frac{h}{3}\\right)^{2}h$?',
    choices: [
      { id: 'right', label: '$\\frac{1}{27}\\pi h^{3}$', correct: true, why: 'Right: $\\frac{1}{3}\\cdot\\frac{1}{9} = \\frac{1}{27}$.' },
      { id: 'nine', label: '$\\frac{1}{9}\\pi h^{3}$', correct: false, why: 'Not quite. Square the whole $\\frac{h}{3}$: $\\frac{h^{2}}{9}$, then times $\\frac{1}{3}$.' },
      { id: 'sq', label: '$\\frac{1}{27}\\pi h^{2}$', correct: false, why: 'Not quite. $h^{2}$ times $h$ is $h^{3}$.' },
    ],
  },

  // ---- chapter 9: Why both ways work (10:07)
  { id: 'rrk-why', kind: 'section', title: 'Why both ways work: a straight cone', chapter: 9 },
  {
    id: 'rrk-why-text',
    kind: 'text',
    md: 'Way 1 shows the systematic process from the last two examples; once you know how it works, way 2 is the shortcut. Both rely on the cone being straight. A funnel, narrow and then flaring out, isn’t a cone: at $6$ m you would get $r = 2$ m from the $1$ to $3$ ratio, but higher up the radius is much further out, so the ratio changes.',
  },
  {
    id: 'rrk-why-check',
    kind: 'check',
    prompt: 'Why does $r = \\frac{1}{3}h$ hold at every depth of this tank?',
    choices: [
      { id: 'right', label: 'The cone’s sides are straight lines', correct: true, why: 'Right: a straight (linear) side keeps $r$ the same fraction of $h$.' },
      { id: 'full', label: 'The tank is full', correct: false, why: 'Not quite. The ratio comes from the full tank, but it holds because the sides are straight.' },
      { id: 'rate', label: 'The water enters at a constant rate', correct: false, why: 'Not quite. The shape, not the rate, fixes the ratio.' },
    ],
  },
  {
    id: 'rrk-why-ponder',
    kind: 'ponder',
    prompt: 'At the same moment ($h = 6$ m), how fast is the radius of the water’s surface growing?',
    reveal: '$\\frac{dr}{dt} = \\frac{1}{3}\\frac{dh}{dt} = \\frac{1}{3\\pi} \\approx 0.11$ m/min.',
  },
]

export const relatedRatesCones: Lesson = {
  id: 'mcv4u.u2.related-rates-similar-triangles',
  slug: 'related-rates-similar-triangles',
  title: 'Related Rates: Filling a Conical Tank',
  summary: 'Water fills a cone 9 m deep: write r in terms of h from the cone’s shape, then differentiate V = ⅓πr²h two ways to find dh/dt.',
  status: 'ready',
  extension: true,
  video: {
    src: '/media/videos/related-rates-cones.mp4',
    srcSd: '/media/videos/related-rates-cones-720p.mp4',
    poster: '/media/posters/related-rates-cones.jpg',
    captions: '/media/captions/related-rates-cones.vtt',
    durationSec: 687.1,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Example: water filling a conical tank' },
      { t: 20.2, title: 'Underline the givens and the unknown' },
      { t: 79.0, title: 'The relationship: V = ⅓πr²h' },
      { t: 140.5, title: 'Way 1: differentiate first (product rule)' },
      { t: 205.8, title: 'What we have and what we need' },
      { t: 293.5, title: 'Draw it: r = h/3' },
      { t: 396.7, title: 'dr/dt = (1/3) dh/dt' },
      { t: 431.5, title: 'Substitute and solve: dh/dt = 1/π' },
      { t: 490.4, title: 'Way 2: substitute r = h/3 first' },
      { t: 606.8, title: 'Why both ways work: a straight cone' },
    ],
    callouts: [
      // he reads (and the board says) "4 meters squared per minute", and "how fast is the depth"
      { t: 1, until: 14, kind: 'correction', text: 'Water enters at $4$ m³/min: a volume per minute (the board says m²)\nFind $\\dfrac{dh}{dt}$: how fast the depth is changing when it is $6$ m' },
      { t: 44.9, until: 52, kind: 'correction', text: '$4$ m³/min, not m²: the volume changes in cubic metres per minute' },
      { t: 192, until: 205, kind: 'key-step', text: '$\\dfrac{dV}{dt} = \\dfrac{1}{3}\\pi\\left(2rh\\dfrac{dr}{dt} + r^{2}\\dfrac{dh}{dt}\\right)$ (2)' },
      { t: 221.4, until: 228, kind: 'correction', text: '$4$ m³/min, not m²' },
      // "...what we've been given in the question, which is three meters deep"
      { t: 254.7, until: 262, kind: 'correction', text: '$3$ m is the radius at the top (when the tank is full, $9$ m deep)' },
      { t: 335, until: 347, kind: 'key-step', text: '$\\dfrac{r}{h} = \\dfrac{3}{9}$, so $r = \\dfrac{1}{3}h$ at every depth' },
      { t: 370, until: 383, kind: 'key-step', text: '$\\dfrac{dV}{dt} = \\dfrac{1}{3}\\pi\\left(2\\left(\\dfrac{h}{3}\\right)h\\dfrac{dr}{dt} + \\left(\\dfrac{h}{3}\\right)^{2}\\dfrac{dh}{dt}\\right)$' },
      // "So now we have changed dr to h"
      { t: 385.5, until: 395, kind: 'correction', text: 'He means $r$ became $\\dfrac{h}{3}$; $\\dfrac{dr}{dt}$ is still to find' },
      // he says "2 times h over 3 squared times 1 over 3"; the board has 2(h²/3)(1/3 dh/dt)
      { t: 440.8, until: 452, kind: 'correction', text: 'The board is right: $2\\left(\\dfrac{h^{2}}{3}\\right)\\left(\\dfrac{1}{3}\\dfrac{dh}{dt}\\right) = \\dfrac{2h^{2}}{9}\\dfrac{dh}{dt}$' },
      // he leaves the algebra to us
      { t: 475.5, until: 489.5, kind: 'key-step', text: '$\\dfrac{1}{3}\\pi\\left(\\dfrac{2h^{2}}{9} + \\dfrac{h^{2}}{9}\\right)\\dfrac{dh}{dt} = \\dfrac{1}{9}\\pi h^{2}\\dfrac{dh}{dt}$\nAt $h = 6$: $4 = 4\\pi\\dfrac{dh}{dt}$, so $\\dfrac{dh}{dt} = \\dfrac{1}{\\pi}$ m/min' },
      // "instead of taking the V equals 1 over 2 pi r squared h's derivative"
      { t: 502.8, until: 512, kind: 'correction', text: '$V = \\dfrac{1}{3}\\pi r^{2}h$: one third, not one half' },
      { t: 581.2, until: 590, kind: 'correction', text: '$\\dfrac{dV}{dt} = 4$ m³/min (the board says m²)' },
      { t: 593, until: 606, kind: 'key-step', text: '$4 = \\dfrac{36\\pi}{9}\\dfrac{dh}{dt} = 4\\pi\\dfrac{dh}{dt}$, so $\\dfrac{dh}{dt} = \\dfrac{4}{4\\pi} = \\dfrac{1}{\\pi}$ m/min' },
    ],
  },
  notes: [
    '**The same systematic process, with two changing variables:**',
    [
      '**1. Underline the givens and the unknown.** $6$ m is when; $9$ m is the full tank.',
      '**2. The cone’s volume:** $V = \\frac{1}{3}\\pi r^{2}h$ (1).',
      '**3. Draw it to relate $r$ and $h$:** $\\frac{r}{h} = \\frac{3}{9}$, so $r = \\frac{1}{3}h$; the cone is straight, so this holds at every depth, and $\\frac{dr}{dt} = \\frac{1}{3}\\frac{dh}{dt}$.',
      '**4. Differentiate with respect to time, either way:** the product rule on $r^{2}h$ (way 1), or substitute $r = \\frac{h}{3}$ first so $V = \\frac{1}{27}\\pi h^{3}$ (way 2). Both give $\\frac{dV}{dt} = \\frac{1}{9}\\pi h^{2}\\frac{dh}{dt}$.',
      '**5. Plug in and solve:** $4 = 4\\pi\\frac{dh}{dt}$, so $\\frac{dh}{dt} = \\frac{1}{\\pi}$ m/min.',
    ].join('\n'),
    '*From us (not in the video):* the class proves the ratio with similar triangles ($\\triangle$ of the full cone and of the water). What goes in before differentiating is only the constant ratio, never the depth.',
  ].join('\n\n'),
  skills: [SKILL.conicalTank, SKILL.mistake],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty: scripts/measure-assessments.ts)
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.conicalTank, count: 1, difficulty: 1 },
      { skillId: SKILL.conicalTank, count: 1, difficulty: 1 },
      { skillId: SKILL.mistake, count: 1, difficulty: 1 },
      // his example's shape: a tank given by depth and top radius
      { skillId: SKILL.conicalTank, count: 1, difficulty: 2 },
      { skillId: SKILL.mistake, count: 1, difficulty: 2 },
      { skillId: SKILL.conicalTank, count: 1, difficulty: 2 },
      { skillId: SKILL.conicalTank, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can write r in terms of h from a cone’s depth and top radius (r = h/3), because a straight cone keeps the ratio.',
    'I can differentiate V = ⅓πr²h two ways: the product rule with dr/dt = (1/3) dh/dt, or substituting r = h/3 first.',
    'I can find dh/dt at a given depth (and dr/dt), with units.',
  ],
  notesDoc,
}
