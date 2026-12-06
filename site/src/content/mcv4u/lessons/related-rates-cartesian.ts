import type { Lesson, NotesBlock } from '../../types'
import { RELATED_RATES_CARTESIAN_SKILL_IDS as SKILL } from '../skills/related-rates-cartesian'

/**
 * Related rates, part 2: two cars leaving an intersection. Video (recorded 2026-11-04),
 * edited from IMG_7716 (see media/edl/related-rates-cartesian.json and
 * media/analysis/IMG_7716_1431MB.json): the second example of his related-rates lesson, trimmed
 * so it stands alone (no "on to our next / third and final question"). He says it is "the same
 * systematic process" as the balloon, so the notes restate that method.
 *
 * Callout and chapter times are FINAL-video seconds (source times mapped through
 * media/edl/related-rates-cartesian.render.json) and were checked against frame grabs of the render.
 * notesDoc is built only from the video; tips that are not in it are marked "From us".
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Example (0:00)
  { id: 'rrc-ex', kind: 'section', title: 'Example: two cars leave an intersection', chapter: 0 },
  {
    id: 'rrc-ex-text',
    kind: 'text',
    md: 'Car A leaves an intersection heading south at $20$ km/h. One hour later, car B leaves the same intersection heading east at $30$ km/h. How fast is the distance between them changing $2$ hours after car A leaves?',
  },
  {
    id: 'rrc-ex-example',
    kind: 'example',
    title: 'Example: two cars',
    prompt: 'Car A heads south at $20$ km/h; car B leaves the same intersection one hour later, heading east at $30$ km/h. How fast is the distance between them changing $2$ h after A leaves?',
    t: 0,
    // one result per display line, as in practice: the givens in the words, "Find" on its own short
    // line, a and b on lines of their own (side by side they ran off a 320 px phone)
    steps: [
      { math: '\\text{Find: } \\frac{dc}{dt} \\text{ at } t = 2\\text{ h}', why: 'Underline the givens and the unknown. We are given $\\frac{da}{dt} = 20$ km/h and $\\frac{db}{dt} = 30$ km/h. "One hour later" is a given too: it relates A and B.' },
      { math: 'a = 20\\text{ km/h} \\times 2\\text{ h} = 40\\text{ km}', why: 'Draw it. B left an hour later, so compare distances: rate × time for each car. A has driven for $2$ h.' },
      { math: 'b = 30\\text{ km/h} \\times 1\\text{ h} = 30\\text{ km}', why: 'B has only driven for $1$ h.' },
      { math: 'a^{2} + b^{2} = c^{2} \\quad (1)', why: 'The two distances meet at a right angle: the Pythagorean theorem relates them.' },
      { math: '\\frac{d(a^{2})}{dt} + \\frac{d(b^{2})}{dt} = \\frac{d(c^{2})}{dt} \\;\\Rightarrow\\; 2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt} \\quad (2)', why: 'Differentiate every term with respect to time (chain rule in Leibniz notation), just like $SA = 4\\pi r^{2}$.' },
      { math: 'c = \\sqrt{40^{2} + 30^{2}} = \\sqrt{2500} = 50\\text{ km}', why: 'We know $a$, $b$ and both rates; only $c$ and $\\frac{dc}{dt}$ are missing, so find $c$ from equation (1).' },
      { math: '2(40)(20) + 2(30)(30) = 2(50)\\frac{dc}{dt}', why: 'Plug everything into equation (2).' },
      { math: '\\therefore \\frac{dc}{dt} = \\frac{1600 + 1800}{100} = 34\\text{ km/h}', why: 'km × km/h = km²/h on top, divided by km: km/h.' },
    ],
    answer: '\\frac{dc}{dt} = 34\\text{ km/h}',
  },
  {
    id: 'rrc-ex-check',
    kind: 'check',
    prompt: 'What is the unknown in this question?',
    choices: [
      { id: 'right', label: 'How fast the distance between the cars changes, $2$ h after A leaves', correct: true, why: 'Right: the rate $\\frac{dc}{dt}$, at that instant.' },
      { id: 'dist', label: 'The distance between the cars', correct: false, why: 'Not quite. We need how fast the distance changes; the distance itself is a step on the way.' },
      { id: 'speed', label: 'Car B’s speed', correct: false, why: 'Not quite. $30$ km/h is given.' },
    ],
  },

  // ---- chapter 1: The same systematic process (0:18)
  { id: 'rrc-process', kind: 'section', title: 'The same systematic process', chapter: 1 },
  {
    id: 'rrc-process-text',
    kind: 'text',
    md: 'This question is longer than the balloon, but the process is the [[same]]: find the knowns and unknowns; find an equation that models the relationship between them; then plug the knowns into that equation and its derivative.',
  },
  {
    id: 'rrc-process-rule',
    kind: 'rule',
    title: 'The related-rates process',
    md: '1. Underline the givens and the unknown.\n\n2. Write an equation that relates them (draw it if you can’t see one).\n\n3. Differentiate it with respect to time.\n\n4. Plug in and solve, with units.',
  },
  {
    id: 'rrc-process-check',
    kind: 'check',
    prompt: 'Which step comes straight after finding the knowns and unknowns?',
    choices: [
      { id: 'right', label: 'Find an equation that models their relationship', correct: true, why: 'Right: then differentiate it and plug in.' },
      { id: 'plug', label: 'Plug the numbers in', correct: false, why: 'Not quite. We need the equation and its derivative before plugging in.' },
      { id: 'answer', label: 'Write the answer with units', correct: false, why: 'Not quite. Units come at the end, after plugging in.' },
    ],
  },

  // ---- chapter 2: Underline the givens and the unknown (0:44)
  { id: 'rrc-givens', kind: 'section', title: 'Underline the givens and the unknown', chapter: 2 },
  {
    id: 'rrc-givens-text',
    kind: 'text',
    md: 'Car A’s direction and speed are givens, and so are car B’s. "One hour later" doesn’t describe A or B on its own, but it describes how they are related, so it is a given too. The unknown is the whole question, including the condition "$2$ hours after car A leaves".',
  },
  {
    id: 'rrc-givens-check',
    kind: 'check',
    prompt: 'Why does the teacher underline "one hour later"?',
    choices: [
      { id: 'right', label: 'It relates the two cars: B starts an hour after A', correct: true, why: 'Right: any number that links the objects matters.' },
      { id: 'speed', label: 'It is car B’s speed', correct: false, why: 'Not quite. Car B’s speed is $30$ km/h.' },
      { id: 'none', label: 'It doesn’t matter', correct: false, why: 'Not quite. It changes how far B has gone: one hour, not two.' },
    ],
  },

  // ---- chapter 3: Draw it (2:46)
  { id: 'rrc-draw', kind: 'section', title: 'Find the relationship: draw it', chapter: 3 },
  {
    id: 'rrc-draw-text',
    kind: 'text',
    md: 'With areas and volumes the equation is easy to pull up. Here it is hidden, so draw the components: an arrow for A going south at $20$ km/h and one for B going east at $30$ km/h, from the same point. If they had left at the same time, joining the arrows would give $c$ right away. But B leaves an hour later, so that picture is not accurate.',
  },
  {
    id: 'rrc-draw-check',
    kind: 'check',
    prompt: 'Why can’t we just join the two speed arrows?',
    choices: [
      { id: 'right', label: 'The cars didn’t leave at the same time', correct: true, why: 'Right: B started an hour later, so we compare distances instead.' },
      { id: 'angle', label: 'The roads aren’t at a right angle', correct: false, why: 'Not quite. South and east are at a right angle.' },
      { id: 'same', label: 'Both cars have the same speed', correct: false, why: 'Not quite. Their speeds are $20$ and $30$ km/h.' },
    ],
  },

  // ---- chapter 4: Distances: rate × time (4:43)
  { id: 'rrc-dist', kind: 'section', title: 'Distances: rate × time', chapter: 4 },
  {
    id: 'rrc-dist-text',
    kind: 'text',
    md: 'Multiply each speed by how long that car has been going. We want the moment $2$ hours after A leaves: A has driven for $2$ h, but B only for $1$ h. The hours cancel, leaving [[kilometres]].',
  },
  // one display with a line each: as two $$ paragraphs each kept its own display margins, with a wide gap between
  { id: 'rrc-dist-rule', kind: 'rule', title: 'Distance = rate × time', md: '$$\\begin{gathered} a = 20\\text{ km/h} \\times 2\\text{ h} = 40\\text{ km} \\\\ b = 30\\text{ km/h} \\times 1\\text{ h} = 30\\text{ km} \\end{gathered}$$' },
  {
    id: 'rrc-dist-check',
    kind: 'check',
    prompt: 'How far has car B gone $2$ hours after car A left?',
    choices: [
      { id: 'right', label: '$30$ km', correct: true, why: 'Right: B has only driven for $1$ h at $30$ km/h.' },
      { id: 'sixty', label: '$60$ km', correct: false, why: 'Not quite. B left an hour later, so it has driven for $1$ h, not $2$.' },
      { id: 'speed', label: '$30$ km/h', correct: false, why: 'Not quite. That is its speed; the hours cancel to give a distance in km.' },
    ],
  },

  // ---- chapter 5: Pythagoras, then differentiate (6:11)
  { id: 'rrc-pyth', kind: 'section', title: 'Pythagoras, then differentiate', chapter: 5 },
  {
    id: 'rrc-pyth-text',
    kind: 'text',
    md: 'The distances make a right triangle, so $a^{2} + b^{2} = c^{2}$ models the distance between the cars. Its derivative with respect to time relates the rates: differentiate every term with the chain rule in Leibniz notation, as we did for $SA = 4\\pi r^{2}$.',
  },
  { id: 'rrc-pyth-rule', kind: 'rule', title: 'Equations (1) and (2)', md: '$$\\begin{gathered} a^{2} + b^{2} = c^{2} \\quad (1) \\\\ 2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt} \\quad (2) \\end{gathered}$$' },
  {
    id: 'rrc-pyth-check',
    kind: 'check',
    prompt: 'What is $\\frac{d(a^{2})}{dt}$?',
    choices: [
      { id: 'right', label: '$2a\\frac{da}{dt}$', correct: true, why: 'Right: the chain rule gives $\\frac{d(a^{2})}{da}\\cdot\\frac{da}{dt}$.' },
      { id: 'nochain', label: '$2a$', correct: false, why: 'Not quite. We differentiate with respect to $t$, so the chain rule adds $\\frac{da}{dt}$.' },
      { id: 'rate', label: '$\\frac{da}{dt}$', correct: false, why: 'Not quite. The power rule gives $2a$ first, then times $\\frac{da}{dt}$.' },
    ],
  },

  // ---- chapter 6: Find c first (7:45)
  { id: 'rrc-c', kind: 'section', title: 'Find c first', chapter: 6 },
  {
    id: 'rrc-c-text',
    kind: 'text',
    md: 'Now we know $a = 40$, $b = 30$ and both rates. The only things missing are $c$ and $\\frac{dc}{dt}$, and equation (1) gives $c$: $c = \\sqrt{40^{2} + 30^{2}} = \\sqrt{1600 + 900} = \\sqrt{2500} = 50$ km.',
  },
  {
    id: 'rrc-c-check',
    kind: 'check',
    prompt: 'Two distances are $a = 9$ km and $b = 12$ km. What is $c$?',
    choices: [
      { id: 'right', label: '$15$ km', correct: true, why: 'Right: $\\sqrt{81 + 144} = \\sqrt{225} = 15$.' },
      { id: 'sum', label: '$21$ km', correct: false, why: 'Not quite. That adds the sides; use $c = \\sqrt{a^{2} + b^{2}}$.' },
      { id: 'sq', label: '$225$ km', correct: false, why: 'Not quite. That is $c^{2}$; take the square root.' },
    ],
  },

  // ---- chapter 7: Plug in and solve (8:49)
  { id: 'rrc-plug', kind: 'section', title: 'Plug in and solve for dc/dt', chapter: 7 },
  {
    id: 'rrc-plug-text',
    kind: 'text',
    md: 'Put everything into equation (2): $2(40)(20) + 2(30)(30) = 2(50)\\frac{dc}{dt}$, so $\\frac{dc}{dt} = \\frac{1600 + 1800}{100} = 34$. On top, km × km/h is km²/h; dividing by km leaves km/h.',
  },
  { id: 'rrc-plug-remember', kind: 'remember', md: 'Plug in after differentiating. If you put $a = 40$ and $b = 30$ into equation (1) first, every term is a constant and its derivative is $0$.' },
  {
    id: 'rrc-plug-check',
    kind: 'check',
    prompt: 'What are the units of $\\frac{dc}{dt}$?',
    choices: [
      { id: 'right', label: 'km/h', correct: true, why: 'Right: km²/h divided by km.' },
      { id: 'km2', label: 'km²/h', correct: false, why: 'Not quite. We still divide by $2c$, which is in km.' },
      { id: 'km', label: 'km', correct: false, why: 'Not quite. It is a rate: a distance per hour.' },
    ],
  },

  // ---- chapter 8: Recap (10:57)
  { id: 'rrc-recap', kind: 'section', title: 'Recap', chapter: 8 },
  {
    id: 'rrc-recap-text',
    kind: 'text',
    md: 'We pulled the knowns and unknowns out of a long question; turned each speed into a distance (rate × time); related the distances with $a^{2} + b^{2} = c^{2}$; differentiated to relate the speeds; found $c$; and plugged in. In the teacher\'s experience, these questions always end up as a triangle and the Pythagorean theorem.',
  },
  {
    id: 'rrc-recap-check',
    kind: 'check',
    prompt: 'In which order did the teacher work?',
    choices: [
      { id: 'right', label: 'Distances, Pythagoras, differentiate, find $c$, plug in', correct: true, why: 'Right: the same systematic process as the balloon.' },
      { id: 'plug', label: 'Plug in, Pythagoras, differentiate', correct: false, why: 'Not quite. Plugging in comes last, after differentiating.' },
      { id: 'c', label: 'Differentiate, then draw it', correct: false, why: 'Not quite. We drew it first to find the equation to differentiate.' },
    ],
  },
  {
    id: 'rrc-recap-ponder',
    kind: 'ponder',
    prompt: 'Suppose both cars had left at the same time. How far apart would they be after $2$ h, and how fast would the distance be changing?',
    reveal: '$a = 40$, $b = 60$, $c = \\sqrt{5200} \\approx 72.1$ km, and $\\frac{dc}{dt} = \\frac{40(20) + 60(30)}{\\sqrt{5200}} \\approx 36.1$ km/h: the same as $\\sqrt{20^{2} + 30^{2}}$, which is why the teacher says joining the arrows works only when they leave together.',
  },
]

export const relatedRatesCartesian: Lesson = {
  id: 'mcv4u.u2.related-rates-cartesian',
  slug: 'related-rates-cartesian',
  title: 'Related Rates: Two Cars Moving Apart',
  summary: 'Two cars leave an intersection an hour apart: turn each rate into a distance, use a² + b² = c², differentiate, find c, then dc/dt.',
  status: 'ready',
  extension: true,
  video: {
    src: '/media/videos/related-rates-cartesian.mp4',
    srcSd: '/media/videos/related-rates-cartesian-720p.mp4',
    poster: '/media/posters/related-rates-cartesian.jpg',
    captions: '/media/captions/related-rates-cartesian.vtt',
    durationSec: 739.9,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Example: two cars leave an intersection' },
      { t: 17.7, title: 'The same systematic process' },
      { t: 44.5, title: 'Underline the givens and the unknown' },
      { t: 165.8, title: 'Find the relationship: draw it' },
      { t: 283.4, title: 'Distances: rate × time' },
      { t: 370.9, title: 'Pythagoras, then differentiate' },
      { t: 465.2, title: 'Find c first' },
      { t: 529.1, title: 'Plug in and solve for dc/dt' },
      { t: 657.3, title: 'Recap' },
    ],
    callouts: [
      { t: 352, until: 364, kind: 'key-step', text: '$a = 20\\text{ km/h} \\times 2\\text{ h} = 40$ km\n$b = 30\\text{ km/h} \\times 1\\text{ h} = 30$ km' },
      // "we know that the derivative of the distance is time"
      { t: 407.5, until: 418, kind: 'correction', text: 'He means: the derivative of a distance with respect to time is how fast it changes (in km/h).' },
      { t: 450, until: 463, kind: 'key-step', text: '$2a\\dfrac{da}{dt} + 2b\\dfrac{db}{dt} = 2c\\dfrac{dc}{dt}$ (2)' },
      // the narration here is garbled ("that'll be 15, which would be 50")
      { t: 520.4, until: 529, kind: 'key-step', text: '$c = \\sqrt{40^{2} + 30^{2}} = \\sqrt{1600 + 900} = \\sqrt{2500} = 50$ km' },
      { t: 556, until: 569, kind: 'key-step', text: '$2(40)(20) + 2(30)(30) = 2(50)\\dfrac{dc}{dt}$' },
      // he says "kilometers per hour squared"
      { t: 596, until: 606, kind: 'correction', text: 'km × km/h = km²/h: "kilometres squared per hour", not km/h²' },
      { t: 626, until: 639, kind: 'key-step', text: '$\\dfrac{dc}{dt} = \\dfrac{1600 + 1800}{100} = 34$ km/h' },
    ],
  },
  notes: [
    '**The same systematic process as the balloon:**',
    [
      '**1. Underline the givens and the unknown.** "One hour later" is a given: it relates the two cars.',
      '**2. Find the relationship. If it is hidden, draw it.** Turn each speed into a distance with rate × time ($a = 40$ km, $b = 30$ km), then $a^{2} + b^{2} = c^{2}$ (1).',
      '**3. Differentiate with respect to time:** $2a\\frac{da}{dt} + 2b\\frac{db}{dt} = 2c\\frac{dc}{dt}$ (2).',
      '**4. Find $c$ from (1), then plug everything into (2):** $\\frac{dc}{dt} = 34$ km/h (km²/h divided by km).',
    ].join('\n'),
    '*From us (not in the video):* tests ask for a labelled diagram and "let" statements on these questions.',
  ].join('\n\n'),
  skills: [SKILL.twoCars, SKILL.mistake],
  // Owner rule: practice only covers what the video teaches. The sliding ladder (a constant
  // length, a negative rate) is not in this video, so it is held back until a video teaches it.
  heldBackSkills: [SKILL.ladder],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty: scripts/measure-assessments.ts)
  practice: {
    targetMinutes: 20,
    items: [
      // both leave together: the case he mentions before his example
      { skillId: SKILL.twoCars, count: 1, difficulty: 1 },
      { skillId: SKILL.mistake, count: 1, difficulty: 1 },
      // his example's shape: the second one leaves later (whole hours)
      { skillId: SKILL.twoCars, count: 1, difficulty: 2 },
      { skillId: SKILL.mistake, count: 1, difficulty: 2 },
      { skillId: SKILL.twoCars, count: 1, difficulty: 2 },
      // a later start with a half hour in the time or the delay
      { skillId: SKILL.twoCars, count: 1, difficulty: 3 },
      { skillId: SKILL.mistake, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can underline the givens and the unknown, including a later start that relates the two objects.',
    'I can draw two objects moving at right angles and turn each rate into a distance with rate × time.',
    'I can differentiate a² + b² = c² with respect to time, find c first, and solve for dc/dt with units.',
  ],
  notesDoc,
}
