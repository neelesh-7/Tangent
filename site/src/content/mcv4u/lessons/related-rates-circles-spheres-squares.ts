import type { Lesson, NotesBlock } from '../../types'
import { RELATED_RATES_SPHERES_SKILL_IDS as SKILL } from '../skills/related-rates-circles-spheres-squares'

/**
 * Related rates, part 1: the growing balloon. Video by the teacher (recorded 2026-11-04), edited from
 * the raw clips IMG_7710 (intro) and IMG_7713 (see media/edl/related-rates-spheres.json and
 * media/analysis/IMG_7713_1159MB.json). He recorded related rates as one long lesson; this is its
 * first example. Practice skills live in ../skills/related-rates-circles-spheres-squares.ts and
 * follow his steps.
 *
 * Callout and chapter times are FINAL-video seconds (source times mapped through
 * media/edl/related-rates-spheres.render.json) and were checked against frame grabs of the render.
 * notesDoc follows the video chapter by chapter and is built only from it; tips that are not in
 * the video are marked "From us". [[word]] is a blank on the printable blank notes.
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'rrs-intro', kind: 'section', title: 'Intro', chapter: 0 },
  {
    id: 'rrs-intro-text',
    kind: 'text',
    md: 'Today we solve related-rates problems with calculus: we know how fast one quantity changes, and we find how fast a quantity linked to it changes, by taking derivatives with respect to [[time]].',
  },
  {
    id: 'rrs-intro-check',
    kind: 'check',
    prompt: 'In a related-rates problem, what do we differentiate with respect to?',
    choices: [
      { id: 'right', label: 'Time, $t$', correct: true, why: 'Right: a rate of change over time is a derivative with respect to $t$.' },
      { id: 'r', label: 'The radius, $r$', correct: false, why: 'Not quite. We differentiate with respect to time; $\\frac{d(r^{2})}{dr}$ only shows up inside the chain rule.' },
      { id: 'x', label: '$x$', correct: false, why: 'Not quite. Every rate here is a change over time, so we differentiate with respect to $t$.' },
    ],
  },

  // ---- chapter 1: Example (0:09)
  { id: 'rrs-ex', kind: 'section', title: 'Example: a balloon’s surface area', chapter: 1 },
  {
    id: 'rrs-ex-text',
    kind: 'text',
    md: 'A spherical balloon’s radius grows at $0.5$ cm/s. Find the rate of change of the surface area when the surface area is $100\\pi$ cm². Word problems can look scary, but once you see what is happening there are fewer steps than in most calculation questions. The one big step is working out what to use.',
  },
  {
    id: 'rrs-ex-example',
    kind: 'example',
    title: 'Example: a balloon’s surface area',
    prompt: 'A spherical balloon’s radius grows at $0.5$ cm/s. Find the rate of change of the surface area when $SA = 100\\pi$ cm².',
    t: 9.0,
    steps: [
      { math: '\\text{Given: spherical},\\ \\frac{dr}{dt} = 0.5\\text{ cm/s},\\ SA = 100\\pi\\text{ cm}^{2} \\qquad \\text{Find: } \\frac{d(SA)}{dt}', why: 'Underline the givens (black) and the unknown (blue): the rate of change of the surface area.' },
      { math: 'SA = 4\\pi r^{2} \\quad (1)', why: 'It is a sphere and we need its surface area, so we bring out the sphere’s surface-area equation.' },
      { math: '\\frac{d(SA)}{dt} = 4\\pi\\frac{d(r^{2})}{dt}', why: 'Take the derivative with respect to time. $4\\pi$ is a constant, so it stays in front.' },
      { math: '\\frac{d(SA)}{dt} = 4\\pi\\frac{d(r^{2})}{dr}\\cdot\\frac{dr}{dt} = 4\\pi(2r)\\frac{dr}{dt} = 8\\pi r\\frac{dr}{dt} \\quad (2)', why: 'Chain rule in Leibniz notation, then the power rule.' },
      { math: '100\\pi = 4\\pi r^{2} \\;\\Rightarrow\\; r^{2} = \\frac{100\\pi}{4\\pi} = 25 \\;\\Rightarrow\\; r = \\sqrt{25} = 5\\text{ cm}', why: 'The only variable left in both equations is $r$, so solve for $r$ in equation (1) first.' },
      { math: '\\frac{d(SA)}{dt} = 8\\pi(\\sqrt{25})(0.5) = 20\\pi', why: 'Plug $r$ and $\\frac{dr}{dt}$ into equation (2).' },
      { math: '\\therefore \\frac{d(SA)}{dt} = 20\\pi \\approx 62.83\\text{ cm}^{2}/\\text{s}', why: 'It is a rate, so it needs units: cm × cm/s = cm²/s.' },
    ],
    answer: '\\frac{d(SA)}{dt} = 20\\pi \\approx 62.83\\text{ cm}^{2}/\\text{s}',
  },
  {
    id: 'rrs-ex-check',
    kind: 'check',
    prompt: 'What is the one big step in a related-rates question?',
    choices: [
      { id: 'right', label: 'Working out what you need to use: the givens, the unknown and the equation', correct: true, why: 'Right: once you know what you have and what you need, the rest is a derivative and some plugging in.' },
      { id: 'calc', label: 'A long calculation', correct: false, why: 'Not quite. These usually have fewer calculation steps than other questions.' },
      { id: 'graph', label: 'Drawing a graph of the function', correct: false, why: 'Not quite. We need the givens, the unknown and an equation that relates them.' },
    ],
  },

  // ---- chapter 2: Identify the givens and the unknown (0:56)
  { id: 'rrs-givens', kind: 'section', title: 'Identify the givens and the unknown', chapter: 2 },
  {
    id: 'rrs-givens-text',
    kind: 'text',
    md: 'Go through the question sentence by sentence and underline what you have (the [[givens]], in black) and what you need to find out (the [[unknown]], in blue). "Spherical" is a given too: it tells us which shape’s equations we need. For the unknown, underline the whole thing: the rate of change of what? Of the surface area.',
  },
  { id: 'rrs-givens-remember', kind: 'remember', md: '$SA = 100\\pi$ cm² is a given, but it is the surface area itself, not its rate. The rate we are given is $\\frac{dr}{dt} = 0.5$ cm/s.' },
  {
    id: 'rrs-givens-check',
    kind: 'check',
    prompt: 'In the balloon question, which is the unknown?',
    choices: [
      { id: 'right', label: 'The rate of change of the surface area, $\\frac{d(SA)}{dt}$', correct: true, why: 'Right: "find the rate of change of the surface area".' },
      { id: 'sa', label: 'The surface area, $SA$', correct: false, why: 'Not quite. $SA = 100\\pi$ is given; we need how fast it changes.' },
      { id: 'drdt', label: 'The radius’s rate, $\\frac{dr}{dt}$', correct: false, why: 'Not quite. $\\frac{dr}{dt} = 0.5$ cm/s is given.' },
    ],
  },

  // ---- chapter 3: The relationship (2:27)
  { id: 'rrs-relation', kind: 'section', title: 'The relationship: SA = 4πr²', chapter: 3 },
  {
    id: 'rrs-relation-text',
    kind: 'text',
    md: 'Related-rates questions use 3D shapes, and each shape has its own surface-area and volume equations; you need to memorize them for the test. The units can help you check one: the surface area is in cm² and $r$ is in cm, so $r$ is probably squared.',
  },
  { id: 'rrs-relation-rule', kind: 'rule', title: 'The sphere’s surface area', md: '$$SA = 4\\pi r^{2} \\quad (1)$$' },
  {
    id: 'rrs-relation-remember',
    kind: 'remember',
    md: 'From us (not in the video): the practice also uses a circle’s area $A = \\pi r^{2}$, a sphere’s volume $V = \\frac{4}{3}\\pi r^{3}$, a square’s area $A = s^{2}$ and a cube’s volume $V = s^{3}$. The steps are the same.',
  },
  {
    id: 'rrs-relation-check',
    kind: 'check',
    prompt: 'A volume is in cm³. What does that suggest about $r$ in its equation?',
    choices: [
      { id: 'right', label: '$r$ is cubed', correct: true, why: 'Right: cm × cm × cm = cm³, as in $V = \\frac{4}{3}\\pi r^{3}$.' },
      { id: 'sq', label: '$r$ is squared', correct: false, why: 'Not quite. Squared gives cm², an area.' },
      { id: 'none', label: 'Nothing', correct: false, why: 'Not quite. The units hint at the power: cm³ means $r^{3}$.' },
    ],
  },

  // ---- chapter 4: Differentiate with respect to time (3:19)
  { id: 'rrs-diff', kind: 'section', title: 'Differentiate with respect to time', chapter: 4 },
  {
    id: 'rrs-diff-text',
    kind: 'text',
    md: 'We also need a rate-of-change equation: take the derivative of the surface area with respect to time. $4\\pi$ is a constant, so it stays in front as a factor. Then the [[chain rule]] in Leibniz notation turns $\\frac{d(r^{2})}{dt}$ into $\\frac{d(r^{2})}{dr}\\cdot\\frac{dr}{dt}$: if you cancelled the two $dr$’s you would be back where you started. The power rule gives $\\frac{d(r^{2})}{dr} = 2r$.',
  },
  { id: 'rrs-diff-rule', kind: 'rule', title: 'Equation (2): the rates', md: '$$\\frac{d(SA)}{dt} = 4\\pi\\frac{d(r^{2})}{dr}\\cdot\\frac{dr}{dt} = 8\\pi r\\frac{dr}{dt} \\quad (2)$$' },
  {
    id: 'rrs-diff-check',
    kind: 'check',
    prompt: 'Which line is the derivative of $SA = 4\\pi r^{2}$ with respect to time?',
    choices: [
      { id: 'right', label: '$\\frac{d(SA)}{dt} = 8\\pi r\\frac{dr}{dt}$', correct: true, why: 'Right: $4\\pi$ stays in front, the power rule gives $2r$, and the chain rule adds $\\frac{dr}{dt}$.' },
      { id: 'nochain', label: '$\\frac{d(SA)}{dt} = 8\\pi r$', correct: false, why: 'Not quite. The chain rule keeps $\\frac{dr}{dt}$: we differentiate with respect to $t$, not $r$.' },
      { id: 'const', label: '$\\frac{d(SA)}{dt} = 2r\\frac{dr}{dt}$', correct: false, why: 'Not quite. $4\\pi$ is a constant factor, so it stays in front.' },
    ],
  },

  // ---- chapter 5: What we have and what we need (5:34)
  { id: 'rrs-have', kind: 'section', title: 'What we have and what we need', chapter: 5 },
  {
    id: 'rrs-have-text',
    kind: 'text',
    md: 'Circle what you know in the two equations: $SA$ in equation (1) and $\\frac{dr}{dt}$ in equation (2); we need $\\frac{d(SA)}{dt}$. The only variable left over is $r$, and it is the same number in both equations at that instant. So solve for $r$ in equation (1), then use it in equation (2).',
  },
  {
    id: 'rrs-have-check',
    kind: 'check',
    prompt: 'After differentiating, what does he find next?',
    choices: [
      { id: 'right', label: '$r$, from equation (1)', correct: true, why: 'Right: $r$ is the only variable left, and equation (1) has the given $SA$.' },
      { id: 'rate', label: '$\\frac{d(SA)}{dt}$, straight away', correct: false, why: 'Not quite. Equation (2) still has $r$ in it, so we need $r$ first.' },
      { id: 'drdt', label: '$\\frac{dr}{dt}$', correct: false, why: 'Not quite. $\\frac{dr}{dt} = 0.5$ cm/s is given.' },
    ],
  },

  // ---- chapter 6: Solve for r in equation 1 (6:58)
  { id: 'rrs-solve', kind: 'section', title: 'Solve for r in equation 1', chapter: 6 },
  {
    id: 'rrs-solve-text',
    kind: 'text',
    md: 'Put $SA = 100\\pi$ into equation (1) and rearrange: $r^{2} = \\frac{100\\pi}{4\\pi} = 25$, so $r = \\sqrt{25}$. The $\\pi$’s cancel. The radius is a length, so it is $5$ cm.',
  },
  {
    id: 'rrs-solve-check',
    kind: 'check',
    prompt: 'A sphere’s surface area is $64\\pi$ cm². What is $r$?',
    choices: [
      { id: 'right', label: '$4$ cm', correct: true, why: 'Right: $64\\pi = 4\\pi r^{2}$ gives $r^{2} = 16$, so $r = 4$.' },
      { id: 'noroot', label: '$16$ cm', correct: false, why: 'Not quite. $16$ is $r^{2}$; take the square root.' },
      { id: 'no4', label: '$8$ cm', correct: false, why: 'Not quite. Divide by $4\\pi$, not just $\\pi$: $r^{2} = 16$.' },
    ],
  },

  // ---- chapter 7: Plug into equation 2 (7:40)
  { id: 'rrs-plug', kind: 'section', title: 'Plug into equation 2', chapter: 7 },
  {
    id: 'rrs-plug-text',
    kind: 'text',
    md: 'Now put $r = \\sqrt{25}$ and $\\frac{dr}{dt} = 0.5$ into equation (2): $\\frac{d(SA)}{dt} = 8\\pi(\\sqrt{25})(0.5) = 20\\pi$, about $62.83$. It is a rate, so it needs [[units]]: $r$ is in cm and $\\frac{dr}{dt}$ in cm/s, and cm × cm/s = cm²/s.',
  },
  { id: 'rrs-plug-remember', kind: 'remember', md: 'Values go in only after differentiating: equation (2) is the derivative, and $r$ and $\\frac{dr}{dt}$ are plugged into it.' },
  {
    id: 'rrs-plug-check',
    kind: 'check',
    prompt: 'What are the units of $\\frac{d(SA)}{dt}$?',
    choices: [
      { id: 'right', label: 'cm²/s', correct: true, why: 'Right: a surface area (cm²) changing per second.' },
      { id: 'cms', label: 'cm/s', correct: false, why: 'Not quite. That is the radius’s rate; cm × cm/s = cm²/s.' },
      { id: 'cm2', label: 'cm²', correct: false, why: 'Not quite. That is an area, not a rate: it needs "per second".' },
    ],
  },
  {
    id: 'rrs-plug-ponder',
    kind: 'ponder',
    prompt: 'At the same instant ($SA = 100\\pi$ cm²), suppose the radius grew at $1$ cm/s instead of $0.5$. What would $\\frac{d(SA)}{dt}$ be?',
    reveal: '$8\\pi(5)(1) = 40\\pi$ cm²/s: twice as fast, because equation (2) is $8\\pi r$ times $\\frac{dr}{dt}$.',
  },
]

export const relatedRatesSpheres: Lesson = {
  id: 'mcv4u.u2.related-rates-circles-spheres-squares',
  slug: 'related-rates-circles-spheres-squares',
  title: 'Related Rates: A Growing Balloon',
  summary: 'From the rate of the radius to the rate of the surface area: underline the givens, write SA = 4πr², differentiate with respect to time, solve for r, then plug in.',
  status: 'ready',
  extension: true,
  video: {
    src: '/media/videos/related-rates-spheres.mp4',
    srcSd: '/media/videos/related-rates-spheres-720p.mp4',
    poster: '/media/posters/related-rates-spheres.jpg',
    captions: '/media/captions/related-rates-spheres.vtt',
    durationSec: 597.4,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 9.0, title: 'Example: a balloon’s surface area' },
      { t: 56.0, title: 'Identify the givens and the unknown' },
      { t: 147.4, title: 'The relationship: SA = 4πr²' },
      { t: 198.8, title: 'Differentiate with respect to time' },
      { t: 334.3, title: 'What we have and what we need' },
      { t: 417.6, title: 'Solve for r in equation 1' },
      { t: 460.3, title: 'Plug into equation 2' },
    ],
    callouts: [
      // the board writing is small: typeset each key line once it is written
      { t: 160, until: 172, kind: 'key-step', text: 'The sphere’s surface area: $SA = 4\\pi r^{2}$ (1)' },
      { t: 239, until: 251, kind: 'key-step', text: '$\\dfrac{d(SA)}{dt} = 4\\pi\\dfrac{d(r^{2})}{dt}$ ($4\\pi$ is a constant factor)' },
      { t: 276, until: 289, kind: 'key-step', text: 'Chain rule (Leibniz): $\\dfrac{d(SA)}{dt} = 4\\pi\\dfrac{d(r^{2})}{dr}\\cdot\\dfrac{dr}{dt}$' },
      { t: 318, until: 331, kind: 'key-step', text: '$\\dfrac{d(SA)}{dt} = 4\\pi(2r)\\dfrac{dr}{dt} = 8\\pi r\\dfrac{dr}{dt}$ (2)' },
      { t: 458, until: 470, kind: 'key-step', text: '$100\\pi = 4\\pi r^{2} \\Rightarrow r^{2} = 25 \\Rightarrow r = \\sqrt{25} = 5$ cm' },
      { t: 527, until: 540, kind: 'key-step', text: '$\\dfrac{d(SA)}{dt} = 8\\pi(\\sqrt{25})(0.5) = 20\\pi$' },
      // 20π = 62.8318…; the board's 62.831 drops the last digit instead of rounding it
      { t: 552, until: 564, kind: 'correction', text: '$20\\pi \\approx 62.83$ cm²/s\n(to three decimals it is 62.832; 62.831 cuts it off)' },
    ],
  },
  notes: [
    '**The steps** (the same for every related-rates question):',
    [
      '**1. Underline the givens and the unknown.** The shape is a given too: it tells you which equations to use.',
      '**2. Write the equation that relates them**, here the sphere’s surface area $SA = 4\\pi r^{2}$ (1). Units help: cm² means $r$ is squared.',
      '**3. Differentiate with respect to time.** Constants stay in front; the chain rule in Leibniz notation gives $\\frac{d(r^{2})}{dr}\\cdot\\frac{dr}{dt}$: $\\frac{d(SA)}{dt} = 8\\pi r\\frac{dr}{dt}$ (2).',
      '**4. Find what is missing, then plug in.** $r$ is the only variable left, so solve for it in (1), then plug $r$ and $\\frac{dr}{dt}$ into (2). Give units: cm × cm/s = cm²/s.',
    ].join('\n'),
    '**Example:** $\\frac{dr}{dt} = 0.5$ cm/s and $SA = 100\\pi$ cm² give $r = 5$ cm and $\\frac{d(SA)}{dt} = 20\\pi \\approx 62.83$ cm²/s.',
    '*From us (not in the video):* tests are written without a calculator, so leave answers exact ($20\\pi$); practice accepts the exact value or two decimals. The practice also uses circles ($A = \\pi r^{2}$), spheres’ volume ($V = \\frac{4}{3}\\pi r^{3}$), squares ($A = s^{2}$) and cubes ($V = s^{3}$).',
  ].join('\n\n'),
  skills: [SKILL.sphereSurfaceArea, SKILL.circleSquareArea, SKILL.sphereCubeVolume, SKILL.mistake],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts)
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.sphereSurfaceArea, count: 1, difficulty: 1 },
      { skillId: SKILL.circleSquareArea, count: 1, difficulty: 1 },
      // his example's shape: the surface area is given, so r comes first
      { skillId: SKILL.sphereSurfaceArea, count: 1, difficulty: 2 },
      { skillId: SKILL.sphereCubeVolume, count: 1, difficulty: 1 },
      { skillId: SKILL.circleSquareArea, count: 1, difficulty: 2 },
      { skillId: SKILL.mistake, count: 1, difficulty: 2 },
      { skillId: SKILL.sphereCubeVolume, count: 1, difficulty: 2 },
      { skillId: SKILL.sphereSurfaceArea, count: 1, difficulty: 3 },
      { skillId: SKILL.sphereCubeVolume, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can underline the givens and the unknown, and choose the shape’s equation (SA = 4πr² for a sphere’s surface area).',
    'I can differentiate an area or volume equation with respect to time, using the chain rule in Leibniz notation.',
    'I can solve for the radius first when the area is given, then plug in and give the rate with units.',
  ],
  notesDoc,
}
