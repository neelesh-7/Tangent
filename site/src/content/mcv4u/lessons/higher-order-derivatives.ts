import type { Lesson, NotesBlock } from '../../types'
import { HIGHER_ORDER_SKILL_IDS as SKILL } from '../skills/higher-order-derivatives'

/**
 * Second & Higher-Order Derivatives — video by the teacher (recorded 2026-11-04), edited from the raw
 * clips IMG_7708_12MB, IMG_7708_358MB and IMG_7709_508MB (see media/edl/higher-order-derivatives.json
 * and media/analysis/). Practice skills live in ../skills/higher-order-derivatives.ts and follow
 * the method used in the video. No lesson quiz (owner decision).
 *
 * Velocity and acceleration (s, v = s′, a = s″) have their own planned lesson with no video yet,
 * so nothing here mentions motion.
 *
 * Callout and chapter times are FINAL-video seconds (media/edl/higher-order-derivatives.render.json),
 * checked against a word-timed transcript of the render and frame grabs.
 *
 * notesDoc follows the video chapter by chapter; each board example sits in the chapter where it
 * starts. Text fields are markdown with $latex$; an example's steps[].math and answer are plain
 * LaTeX (no $). [[word]] is a blank on the printable blank notes. Example t = final-video second.
 */

const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'hod-intro', kind: 'section', title: 'Intro', chapter: 0 },
  {
    id: 'hod-intro-text',
    kind: 'text',
    md: 'Today we take [[higher-order]] derivatives: the derivative of a derivative. The second derivative is the derivative taken one more time, and the third is one more time again.',
  },
  {
    id: 'hod-intro-rule',
    kind: 'rule',
    title: 'Notation',
    md: "Second derivative: $y''$, $\\dfrac{d^{2}y}{dx^{2}}$, $f''(x)$. Third derivative: $y'''$, $\\dfrac{d^{3}y}{dx^{3}}$, $f'''(x)$, also written $f^{(3)}(x)$.",
  },
  {
    id: 'hod-intro-check',
    kind: 'check',
    prompt: 'What is the second derivative of a function?',
    choices: [
      { id: 'right', label: 'The derivative of its first derivative', correct: true, why: 'Right: take the derivative one more time.' },
      { id: 'square', label: 'Its first derivative squared', correct: false, why: 'Not quite. The 2 counts derivatives; nothing is squared.' },
      { id: 'double', label: 'Two times its first derivative', correct: false, why: 'Not quite. You differentiate again; you do not multiply by 2.' },
    ],
  },

  // ---- chapter 1: Example 1 (0:07)
  { id: 'hod-ex1', kind: 'section', title: 'Example 1: y = 6x⁷, find d²y/dx²', chapter: 1 },
  {
    id: 'hod-ex1-example',
    kind: 'example',
    title: 'Example 1: y = 6x⁷, find d²y/dx²',
    prompt: 'Find $\\dfrac{d^{2}y}{dx^{2}}$ for $y = 6x^{7}$, in Leibniz notation.',
    t: 7.0,
    steps: [
      { math: '\\frac{dy}{dx} = 6(7x^{6})', why: 'The first derivative is just the power rule: take the 6 out as a factor, and $x^{7}$ becomes $7x^{6}$.' },
      { math: '= 42x^{6}', why: 'Multiply the 6 and the 7.' },
      { math: '\\frac{d^{2}y}{dx^{2}} = 42(6x^{5})', why: 'Take the derivative one more time: keep the 42 out and apply the power rule to $x^{6}$.' },
      { math: '\\therefore \\frac{d^{2}y}{dx^{2}} = 252x^{5}', why: 'Multiply the two numbers.' },
    ],
    answer: '\\frac{d^{2}y}{dx^{2}} = 252x^{5}',
  },
  {
    id: 'hod-ex1-check',
    kind: 'check',
    prompt: 'For $y = 5x^{4}$, what is $\\dfrac{d^{2}y}{dx^{2}}$?',
    choices: [
      { id: 'right', label: '$60x^{2}$', correct: true, why: 'Right: $\\frac{dy}{dx} = 20x^{3}$, then $20(3x^{2}) = 60x^{2}$.' },
      { id: 'early', label: '$20x^{3}$', correct: false, why: 'Not quite. That is $\\frac{dy}{dx}$; take the derivative one more time.' },
      { id: 'kept', label: '$60x^{3}$', correct: false, why: 'Not quite. The power goes down by 1 each time: $x^{3}$ becomes $x^{2}$.' },
    ],
  },

  // ---- chapter 2: The second derivative d²y/dx² (0:39)
  { id: 'hod-leibniz', kind: 'section', title: 'The second derivative: where the 2s go', chapter: 2 },
  {
    id: 'hod-leibniz-text',
    kind: 'text',
    md: 'For the second derivative, take the derivative of $\\dfrac{dy}{dx}$ one more time. In the notation, the 2 goes [[before]] the $y$ on top and after the $x$ on the bottom: $\\dfrac{d^{2}y}{dx^{2}}$.',
  },
  { id: 'hod-leibniz-remember', kind: 'remember', md: 'Keep the number out as a factor, apply the power rule, then multiply: $42(6x^{5}) = 252x^{5}$.' },
  {
    id: 'hod-leibniz-check',
    kind: 'check',
    prompt: 'Which is the second derivative written in Leibniz notation?',
    choices: [
      { id: 'right', label: '$\\dfrac{d^{2}y}{dx^{2}}$', correct: true, why: 'Right: the 2 is before the $y$ on top and after the $x$ on the bottom.' },
      { id: 'swapped', label: '$\\dfrac{dy^{2}}{d^{2}x}$', correct: false, why: 'Not quite. The 2s are in the wrong places.' },
      { id: 'top', label: '$\\dfrac{d^{2}y}{dx}$', correct: false, why: 'Not quite. The bottom needs its 2 as well: $dx^{2}$.' },
    ],
  },

  // ---- chapter 3: Example 2 (1:09)
  { id: 'hod-ex2', kind: 'section', title: 'Example 2: f(x) = 3√x, find f⁽³⁾(x)', chapter: 3 },
  {
    id: 'hod-ex2-text',
    kind: 'text',
    md: 'First, as always, [[rewrite]] the root as a power: $3\\sqrt{x} = 3x^{\\frac{1}{2}}$. Then take one derivative per line.',
  },
  {
    id: 'hod-ex2-example',
    kind: 'example',
    title: 'Example 2: f(x) = 3√x, find f⁽³⁾(x)',
    prompt: 'Find the third derivative, $f^{(3)}(x)$, of $f(x) = 3\\sqrt{x}$.',
    t: 68.8,
    steps: [
      { math: 'f(x) = 3x^{\\frac{1}{2}}', why: 'Rewrite the square root as a power of a half.' },
      { math: "f'(x) = 3\\left(\\tfrac{1}{2}x^{-\\frac{1}{2}}\\right) = \\frac{3}{2}x^{-\\frac{1}{2}}", why: 'The power rule with the 3 kept out: subtracting 1 from the half leaves negative a half. Then multiply in.' },
      { math: "f''(x) = \\frac{3}{2}\\left(-\\tfrac{1}{2}x^{-\\frac{3}{2}}\\right)", why: 'Again: bring the $-\\frac{1}{2}$ down and add another $-1$ to the power.' },
      { math: '= -\\frac{3}{4}x^{-\\frac{3}{2}}', why: 'Simplify before taking the next derivative.' },
      { math: "f'''(x) = -\\frac{3}{4}\\left(-\\tfrac{3}{2}x^{-\\frac{5}{2}}\\right) = \\frac{9}{8}x^{-\\frac{5}{2}}", why: 'Keep the $-\\frac{3}{4}$ out, apply the power rule, and multiply.' },
      { math: '\\therefore f^{(3)}(x) = \\frac{9}{8}x^{-\\frac{5}{2}} = \\frac{9}{8\\sqrt{x^{5}}}', why: "If you don't want a fraction and a negative power, write it as a root." },
    ],
    answer: 'f^{(3)}(x) = \\frac{9}{8}x^{-\\frac{5}{2}} = \\frac{9}{8\\sqrt{x^{5}}}',
  },
  {
    id: 'hod-ex2-check',
    kind: 'check',
    prompt: 'What is $5\\sqrt{x}$ written as a power?',
    choices: [
      { id: 'right', label: '$5x^{\\frac{1}{2}}$', correct: true, why: 'Right: a square root is a power of a half, and the 5 stays in front.' },
      { id: 'two', label: '$5x^{2}$', correct: false, why: 'Not quite. A square root is the power $\\frac{1}{2}$, not 2.' },
      { id: 'inside', label: '$x^{\\frac{5}{2}}$', correct: false, why: 'Not quite. The 5 is a number in front, not part of the power.' },
    ],
  },

  // ---- chapter 4: The second derivative f″(x) (1:42)
  { id: 'hod-fpp', kind: 'section', title: 'The second derivative f″(x)', chapter: 4 },
  {
    id: 'hod-fpp-text',
    kind: 'text',
    md: "The second derivative of $f$ is $f''(x)$. It can also be written $f^{(2)}(x)$: the number in brackets counts the derivatives, and the two mean the exact same thing. Each time, bring the current power down and subtract 1 from it: $-\\frac{1}{2} - 1 = -\\frac{3}{2}$.",
  },
  {
    id: 'hod-fpp-ponder',
    kind: 'ponder',
    prompt: "If $f'(x) = \\frac{3}{2}x^{-\\frac{1}{2}}$, which power comes down in front for $f''(x)$, and what is the new power?",
    reveal: "The current power, $-\\frac{1}{2}$, comes down. The new power is $-\\frac{1}{2} - 1 = -\\frac{3}{2}$, so $f''(x) = \\frac{3}{2}\\left(-\\frac{1}{2}x^{-\\frac{3}{2}}\\right)$.",
  },
  {
    id: 'hod-fpp-check',
    kind: 'check',
    prompt: "Which of these also means $f'''(x)$?",
    choices: [
      { id: 'right', label: '$f^{(3)}(x)$', correct: true, why: 'Right: the 3 in brackets counts three derivatives.' },
      { id: 'cube', label: '$f^{3}(x)$', correct: false, why: 'Not quite. Without brackets it reads as $f(x)$ cubed.' },
      { id: 'times', label: "$3f'(x)$", correct: false, why: 'Not quite. The order of the derivative does not multiply anything.' },
    ],
  },

  // ---- chapter 5: Simplify, then the third derivative (2:09)
  { id: 'hod-third', kind: 'section', title: 'Simplify, then the third derivative', chapter: 5 },
  {
    id: 'hod-third-text',
    kind: 'text',
    md: "Before the next derivative, [[simplify]] the one you have: $\\frac{3}{2}\\left(-\\frac{1}{2}x^{-\\frac{3}{2}}\\right) = -\\frac{3}{4}x^{-\\frac{3}{2}}$. Then keep $-\\frac{3}{4}$ out and differentiate once more: $f'''(x) = \\frac{9}{8}x^{-\\frac{5}{2}}$.",
  },
  {
    id: 'hod-third-remember',
    kind: 'remember',
    md: 'Writing the answer as a root, $\\frac{9}{8\\sqrt{x^{5}}}$, is optional: $\\frac{9}{8}x^{-\\frac{5}{2}}$ is a full answer.',
  },
  {
    id: 'hod-third-check',
    kind: 'check',
    prompt: 'Simplify $-\\frac{3}{4}\\left(-\\frac{3}{2}x^{-\\frac{5}{2}}\\right)$.',
    choices: [
      { id: 'right', label: '$\\frac{9}{8}x^{-\\frac{5}{2}}$', correct: true, why: 'Right: a negative times a negative is positive, and $\\frac{3}{4} \\cdot \\frac{3}{2} = \\frac{9}{8}$.' },
      { id: 'sign', label: '$-\\frac{9}{8}x^{-\\frac{5}{2}}$', correct: false, why: 'Not quite. Two negatives multiply to a positive.' },
      { id: 'add', label: '$-\\frac{9}{4}x^{-\\frac{5}{2}}$', correct: false, why: 'Not quite. Multiply the tops and the bottoms: $\\frac{9}{8}$, positive.' },
    ],
  },

  // ---- chapter 6: Example 3 (2:57)
  { id: 'hod-ex3', kind: 'section', title: 'Example 3: y = (x² + 1)/x, find y″(1)', chapter: 6 },
  {
    id: 'hod-ex3-text',
    kind: 'text',
    md: 'With $x$ on the top and the bottom, use the [[quotient rule]]: $f$ is the top, $g$ is the bottom, and the two primes come first. Moving the $x$ up with a negative power and using the product rule would also work.',
  },
  { id: 'hod-ex3-rule', kind: 'rule', title: 'The quotient rule', md: "$$\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^{2}}$$" },
  {
    id: 'hod-ex3-example',
    kind: 'example',
    title: 'Example 3: y = (x² + 1)/x, find y″(1)',
    prompt: "Find $y''$ for $y = \\dfrac{x^{2} + 1}{x}$, then find $y''(1)$.",
    t: 176.6,
    steps: [
      { math: 'f(x) = x^{2} + 1 \\qquad g(x) = x', why: '$f$ is the top and $g$ is the bottom.' },
      { math: "f'(x) = 2x \\qquad g'(x) = 1", why: 'The primes first: $x^{2}$ goes to $2x$ and the 1 goes to 0.' },
      { math: "y' = \\frac{(2x)(x) - (x^{2} + 1)(1)}{x^{2}} = \\frac{2x^{2} - x^{2} - 1}{x^{2}}", why: "$f'g$ minus $fg'$, all over $g$ squared." },
      { math: '= \\frac{x^{2} - 1}{x^{2}}', why: 'Subtract the like terms. That is the first derivative.' },
      { math: "f(x) = x^{2} - 1 \\qquad g(x) = x^{2} \\qquad f'(x) = 2x \\qquad g'(x) = 2x", why: "The quotient rule again, on $y'$: a new top and a new bottom." },
      { math: "y'' = \\frac{2x^{3} - 2x(x^{2} - 1)}{x^{4}}", why: "$f'g = 2x \\cdot x^{2} = 2x^{3}$, minus $fg'$, over $(x^{2})^{2} = x^{4}$." },
      { math: '= \\frac{2x^{3} - 2x^{3} + 2x}{x^{4}} = \\frac{2x}{x^{4}} = \\frac{2}{x^{3}}', why: 'Expand, the $2x^{3}$ terms cancel, then reduce by one $x$.' },
      { math: "\\therefore y''(1) = \\frac{2}{1^{3}} = 2", why: 'Substitute $x = 1$ wherever there is an $x$.' },
    ],
    answer: "y'' = \\frac{2}{x^{3}}, \\quad y''(1) = 2",
  },
  {
    id: 'hod-ex3-check',
    kind: 'check',
    prompt: "For $y = \\dfrac{x^{2} + 1}{x}$, which pair is right?",
    choices: [
      { id: 'right', label: "$f'(x) = 2x$ and $g'(x) = 1$", correct: true, why: 'Right: the power rule on the top and on the bottom.' },
      { id: 'const', label: "$f'(x) = 2x + 1$ and $g'(x) = 1$", correct: false, why: 'Not quite. The constant 1 goes to 0.' },
      { id: 'swap', label: "$f'(x) = 1$ and $g'(x) = 2x$", correct: false, why: 'Not quite. $f$ is the top, $x^{2} + 1$, and $g$ is the bottom, $x$.' },
    ],
  },

  // ---- chapter 7: y″: the quotient rule again (5:17)
  { id: 'hod-again', kind: 'section', title: 'y″: the quotient rule again', chapter: 7 },
  {
    id: 'hod-again-text',
    kind: 'text',
    md: "For $y''$, use the quotient rule one more time, on $y' = \\frac{x^{2} - 1}{x^{2}}$: the new $f$ is its top, $x^{2} - 1$, and the new $g$ is its bottom, $x^{2}$. Simplify fully before you substitute anything.",
  },
  {
    id: 'hod-again-check',
    kind: 'check',
    prompt: "For $y' = \\dfrac{x^{2} - 1}{x^{2}}$, what is the bottom of $y''$ before you reduce?",
    choices: [
      { id: 'right', label: '$x^{4}$', correct: true, why: 'Right: the new $g$ is $x^{2}$, and $(x^{2})^{2} = x^{4}$.' },
      { id: 'same', label: '$x^{2}$', correct: false, why: 'Not quite. The bottom is the new $g$ squared.' },
      { id: 'prime', label: '$(2x)^{2}$', correct: false, why: "Not quite. It is $g$ squared, not $g'$ squared." },
    ],
  },

  // ---- chapter 8: Evaluate y″(1) (7:03)
  { id: 'hod-value', kind: 'section', title: 'Evaluate y″(1)', chapter: 8 },
  {
    id: 'hod-value-text',
    kind: 'text',
    md: "To find $y''(1)$, find $y''$ first, then substitute $x = 1$ wherever there is an $x$: $y''(1) = \\frac{2}{1^{3}} = 2$.",
  },
  { id: 'hod-value-remember', kind: 'remember', md: 'Find the second derivative first, then substitute the value of $x$.' },
  {
    id: 'hod-value-ponder',
    kind: 'ponder',
    prompt: "With $y'' = \\frac{2}{x^{3}}$, what is $y''(-1)$?",
    reveal: '$\\frac{2}{(-1)^{3}} = \\frac{2}{-1} = -2$.',
  },
  {
    id: 'hod-value-check',
    kind: 'check',
    prompt: "If $f(x) = x^{3} - 2x^{2}$, what is $f''(2)$?",
    choices: [
      { id: 'right', label: '$8$', correct: true, why: "Right: $f''(x) = 6x - 4$, so $f''(2) = 12 - 4 = 8$." },
      { id: 'first', label: '$4$', correct: false, why: "Not quite. That is $f'(2)$; take the derivative one more time first." },
      { id: 'zero', label: '$0$', correct: false, why: 'Not quite. Substitute after differentiating, not before.' },
    ],
  },
]

export const higherOrderDerivatives: Lesson = {
  id: 'mcv4u.u2.higher-order-derivatives',
  slug: 'higher-order-derivatives',
  title: 'Second & Higher-Order Derivatives',
  summary: 'Take the derivative one more time: d²y/dx², f″ and f⁽³⁾, the quotient rule twice, and y″ at a point.',
  status: 'ready',
  video: {
    src: '/media/videos/higher-order-derivatives.mp4',
    srcSd: '/media/videos/higher-order-derivatives-720p.mp4',
    poster: '/media/posters/higher-order-derivatives.jpg',
    captions: '/media/captions/higher-order-derivatives.vtt',
    durationSec: 446.5,
    // the home page ring's teaser: the full board of Example 3, the teacher writing y″ (the default, 8 s into the first example, shows a nearly empty board)
    teaserT: 391.5,
    // each chapter starts on the first words of that step
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 7.0, title: 'Example 1: y = 6x⁷, find d²y/dx²' },
      { t: 38.8, title: 'The second derivative: where the 2s go' },
      { t: 68.8, title: 'Example 2: f(x) = 3√x, find f⁽³⁾(x)' },
      { t: 101.7, title: 'The second derivative f″(x)' },
      { t: 129.4, title: 'Simplify, then the third derivative' },
      { t: 176.6, title: 'Example 3: y = (x² + 1)/x, find y″(1)' },
      { t: 316.5, title: 'y″: the quotient rule again' },
      { t: 423.0, title: 'Evaluate y″(1)' },
    ],
    callouts: [
      // "The subscript, though, is going to be a little bit different here" (0:45.8)
      { t: 45.8, until: 53.4, kind: 'correction', text: 'The 2s are written up high (superscripts):\n$\\dfrac{d^{2}y}{dx^{2}}$, 2 before the $y$, 2 after the $x$' },
      // he hides the line while writing it
      { t: 64.9, until: 68.7, kind: 'key-step', text: '$\\dfrac{d^{2}y}{dx^{2}} = 42(6x^{5}) = 252x^{5}$' },
      // "It's going to be x double prime of x equals 3 over 2" (1:44.7)
      { t: 104.6, until: 111.2, kind: 'correction', text: "“x double prime of x” means $f''(x)$, the second derivative." },
      { t: 111.3, until: 120.4, kind: 'key-step', text: "$f''(x) = \\dfrac{3}{2}\\left(-\\dfrac{1}{2}x^{-\\frac{3}{2}}\\right)$\nthe power: $-\\tfrac{1}{2} - 1 = -\\tfrac{3}{2}$" },
      // "we could write this instead as a 2 here"
      { t: 120.8, until: 129.3, kind: 'key-step', text: "$f''(x)$ can also be written $f^{(2)}(x)$:\nthe number in brackets counts the derivatives" },
      { t: 131.7, until: 141.0, kind: 'key-step', text: "Simplify first: $f''(x) = -\\dfrac{3}{4}x^{-\\frac{3}{2}}$" },
      { t: 146.7, until: 160.7, kind: 'key-step', text: "$f'''(x) = -\\dfrac{3}{4}\\left(-\\dfrac{3}{2}x^{-\\frac{5}{2}}\\right) = \\dfrac{9}{8}x^{-\\frac{5}{2}}$" },
      { t: 162.7, until: 176.4, kind: 'key-step', text: "Or with a positive power, as a root:\n$f'''(x) = \\dfrac{9}{8\\sqrt{x^{5}}}$" },
      // "f of g prime, or the derivative of f of g, will be equal to f prime of g minus fg′ all over g squared"
      { t: 225.9, until: 237.2, kind: 'correction', text: "The rule: $\\left(\\dfrac{f}{g}\\right)' = \\dfrac{f'g - fg'}{g^{2}}$\n(“f prime of g” means $f'$ times $g$)" },
      // "So I want to find our f of x prime and our g of x prime"
      { t: 250.4, until: 256.3, kind: 'correction', text: "“f of x prime” means $f'(x)$, the derivative of the top." },
      // the plugged-in line is said, not written
      { t: 277.3, until: 291.0, kind: 'key-step', text: "$y' = \\dfrac{(2x)(x) - (x^{2} + 1)(1)}{x^{2}} = \\dfrac{2x^{2} - x^{2} - 1}{x^{2}}$" },
      // "with 2x minus 1 as our f" (5:21.8)
      { t: 321.8, until: 330.0, kind: 'correction', text: "The new top is $f = x^{2} - 1$, from $y' = \\dfrac{x^{2} - 1}{x^{2}}$\n(not $2x - 1$)" },
      // "So we can go g double prime equals" (5:52.3)
      { t: 352.2, until: 358.5, kind: 'correction', text: "“g double prime” means $y''$, the second derivative of $y$." },
      { t: 365.4, until: 379.0, kind: 'key-step', text: "$y'' = \\dfrac{(2x)(x^{2}) - (x^{2} - 1)(2x)}{(x^{2})^{2}} = \\dfrac{2x^{3} - 2x(x^{2} - 1)}{x^{4}}$" },
      // he stands in front of the line while simplifying
      { t: 405.5, until: 419.4, kind: 'key-step', text: '$= \\dfrac{2x^{3} - 2x^{3} + 2x}{x^{4}} = \\dfrac{2x}{x^{4}} = \\dfrac{2}{x^{3}}$' },
    ],
  },
  notes: [
    "**Higher-order derivatives:** the second derivative is the derivative taken one more time; the third is one more again. Notation: $y''$, $\\dfrac{d^{2}y}{dx^{2}}$, $f''(x) = f^{(2)}(x)$, and $y'''$, $\\dfrac{d^{3}y}{dx^{3}}$, $f'''(x) = f^{(3)}(x)$.",
    '**Leibniz notation:** in $\\dfrac{d^{2}y}{dx^{2}}$ the 2 goes before the $y$ on top and after the $x$ on the bottom.',
    [
      '**1. Rewrite** roots as powers first: $3\\sqrt{x} = 3x^{\\frac{1}{2}}$.',
      '**2. One derivative per line**, keeping the number out as a factor: $6(7x^{6}) = 42x^{6}$, then $42(6x^{5}) = 252x^{5}$.',
      '**3. Simplify** each line before the next derivative: $\\frac{3}{2}\\left(-\\frac{1}{2}x^{-\\frac{3}{2}}\\right) = -\\frac{3}{4}x^{-\\frac{3}{2}}$.',
      '**4. If you want**, write the answer back as a root: $\\frac{9}{8}x^{-\\frac{5}{2}} = \\frac{9}{8\\sqrt{x^{5}}}$.',
    ].join('\n'),
    "**A quotient:** the quotient rule for $y'$ ($f$ = top, $g$ = bottom, primes first), simplify, then the quotient rule again on $y'$. For $y = \\dfrac{x^{2} + 1}{x}$: $y' = \\dfrac{x^{2} - 1}{x^{2}}$ and $y'' = \\dfrac{2}{x^{3}}$.",
    "**At a point:** find $y''$ first, then substitute: $y''(1) = \\dfrac{2}{1^{3}} = 2$.",
    "*Tips from us (not from the video):* $\\dfrac{d^{2}y}{dx^{2}}$ is not $\\left(\\dfrac{dy}{dx}\\right)^{2}$. The order goes in brackets, $y^{(3)}$, because $y^{3}$ means $y$ cubed. Tests usually ask for positive exponents in final answers; any equivalent answer is marked correct here.",
  ].join('\n\n'),
  skills: [SKILL.secondDerivative, SKILL.thirdDerivative, SKILL.quotientTwice, SKILL.valueAtPoint, SKILL.notation, SKILL.errorAnalysis],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty — scripts/measure-assessments.ts)
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: SKILL.secondDerivative, count: 1, difficulty: 1 },
      { skillId: SKILL.notation, count: 1, difficulty: 1 },
      { skillId: SKILL.secondDerivative, count: 1, difficulty: 2 },
      { skillId: SKILL.thirdDerivative, count: 1, difficulty: 2 },
      { skillId: SKILL.quotientTwice, count: 1, difficulty: 2 },
      { skillId: SKILL.valueAtPoint, count: 1, difficulty: 2 },
      { skillId: SKILL.errorAnalysis, count: 1, difficulty: 2 },
      { skillId: SKILL.thirdDerivative, count: 1, difficulty: 3 },
      { skillId: SKILL.valueAtPoint, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can take the second and third derivatives, one line at a time, simplifying each line before the next one.',
    'I can write higher derivatives as d²y/dx², y″, f″(x) or f⁽³⁾(x), with the 2s and brackets in the right places.',
    'I can find y″ of a quotient by using the quotient rule twice, and evaluate it at a point.',
  ],
  notesDoc,
}
