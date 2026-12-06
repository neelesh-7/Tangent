import type { Lesson, NotesBlock } from '../../types'
import { E_SKILL_IDS as S } from '../skills/the-number-e'

/**
 * The Number e: video (recorded 2026-11-05), edited from the raw clips IMG_7724_15MB (greeting),
 * IMG_7724_289MB (the rule and Examples 1-3) and IMG_7724_464MB (Examples 4-5 and the sign-off); see
 * media/edl/the-number-e.json. Practice skills live in ../skills/the-number-e.ts and follow the method
 * used in the video. There is no lesson quiz (owner decision): practice, then the unit test and the exam.
 *
 * He states the rule ("As we all know ... the derivative is itself") and never shows why, so the notes
 * don't either. The one fact about e that is not in the video (e is a number, about 2.718) is labelled
 * as ours.
 *
 * Board slips that stay on the board (all covered by correction callouts, never copied into the notes):
 * Example 2's line and Example 3's Leibniz line start "y =" (they are y'), the side note
 * "f(g(x)) = f'(g(x)) · g'(x)" has no prime on the left, Example 3's last line has no brackets round
 * 6x + 7, and Example 4's lines start "=" under y = x²e^(−x). He erases Example 4's Leibniz line later to
 * make room (that aside is cut), so the notes and a callout carry it.
 *
 * Callout and chapter times are FINAL-video seconds (source times mapped through
 * media/edl/the-number-e.render.json) and were checked against frame grabs of the render.
 *
 * notesDoc follows the video chapter by chapter, one example block per board example. Text fields are
 * markdown with $latex$; an example's steps[].math and answer are plain LaTeX (no $). [[word]] is a blank
 * on the printable blank notes. Example t = final-video second where it starts.
 */
const notesDoc: NotesBlock[] = [
  // ---- chapter 0: Intro (0:00)
  { id: 'e-intro', kind: 'section', title: 'Intro', chapter: 0 },
  {
    id: 'e-intro-text',
    kind: 'text',
    md: 'Today we take derivatives with the number $e$: functions like $y = e^{x}$ and $y = e^{8x}$, where the base is $e$ and the variable is in the power.',
  },
  {
    id: 'e-intro-check',
    kind: 'check',
    prompt: 'In $y = e^{8x}$, which part is the power?',
    choices: [
      { id: 'right', label: '$8x$', correct: true, why: 'Right: $e$ is the base and $8x$ is the power.' },
      { id: 'base', label: '$e$', correct: false, why: 'Not quite. $e$ is the base; the power is $8x$, up top.' },
      { id: 'eight', label: '$8$', correct: false, why: 'Not quite. The whole of $8x$ is the power, not just the 8.' },
    ],
  },

  // ---- chapter 1: The rule (0:07)
  { id: 'e-rule', kind: 'section', title: 'The rule: y = eˣ → y′ = eˣ', chapter: 1 },
  // no "the derivative is itself" here: that is the blank in the next block on the printable blank notes
  { id: 'e-rule-box', kind: 'rule', title: 'The derivative of eˣ', md: "$$y = e^{x} \\quad\\Rightarrow\\quad y' = e^{x}$$" },
  {
    id: 'e-rule-text',
    kind: 'text',
    md: 'The teacher states it as something we already know: "when you have y equals e to the x, the derivative is [[itself]]". Every example in this lesson uses this property.',
  },
  {
    id: 'e-rule-remember',
    kind: 'remember',
    md: '*From us (not in the video):* $e$ is a number, about $2.718$, like $\\pi$. So $e^{x}$ is not $x^{n}$, and the power rule does not apply to it.',
  },
  {
    id: 'e-rule-check',
    kind: 'check',
    prompt: 'Which is the derivative of $y = e^{x}$?',
    choices: [
      { id: 'right', label: '$e^{x}$', correct: true, why: 'Right: the derivative of $e^{x}$ is itself.' },
      { id: 'power', label: '$xe^{x-1}$', correct: false, why: 'Not quite. The derivative of $e^{x}$ is itself: nothing comes down in front, and the power stays $x$.' },
      { id: 'zero', label: '$0$', correct: false, why: 'Not quite. $e^{x}$ changes as $x$ changes, so it is not a constant. Its derivative is itself.' },
    ],
  },

  // ---- chapter 2: Using the chain rule with e (0:17)
  { id: 'e-chain', kind: 'section', title: 'Using the chain rule with e', chapter: 2 },
  {
    id: 'e-chain-text',
    kind: 'text',
    md: 'Almost every time you take the derivative of $e$ to some power, you have to use the [[chain rule]], because the function is always in that composite form, $f(g(x))$. For example, $y = e^{8x}$ is $f(g(x))$ with $f(x) = e^{x}$ and $g(x) = 8x$.',
  },
  {
    id: 'e-chain-box',
    kind: 'rule',
    title: 'e to a power',
    md: "$$y = e^{g(x)} \\quad\\Rightarrow\\quad y' = e^{g(x)}\\cdot g'(x)$$ The $e$ part stays $e$ to the same power. Then multiply by the derivative of what's inside.",
  },
  {
    id: 'e-chain-remember',
    kind: 'remember',
    md: 'The teacher says "taking the power of $e$ and then the power of what\'s inside". He means the derivative of each: the derivative of the $e$ part, then times the derivative of the inside.',
  },
  {
    id: 'e-chain-check',
    kind: 'check',
    prompt: 'For $y = e^{6x^{3}}$, which are $f$ and $g$ in $f(g(x))$?',
    choices: [
      { id: 'right', label: '$f(x) = e^{x}$ and $g(x) = 6x^{3}$', correct: true, why: 'Right: the outside is $e$ to a power, and the inside is the power, $6x^{3}$.' },
      { id: 'swap', label: '$f(x) = 6x^{3}$ and $g(x) = e^{x}$', correct: false, why: 'Not quite. That is the other way round. $e$ is on the outside and $6x^{3}$ sits inside it.' },
      { id: 'whole', label: '$f(x) = e^{6x^{3}}$ and $g(x) = 6x^{3}$', correct: false, why: 'Not quite. $f$ is only the outside, $f(x) = e^{x}$. Putting $6x^{3}$ into $e^{6x^{3}}$ does not give $y$.' },
    ],
  },

  // ---- chapter 3: Example 1 (0:54)
  { id: 'e-ex1', kind: 'section', title: 'Example 1: y = e^(8x)', chapter: 3 },
  {
    id: 'e-ex1-text',
    kind: 'text',
    md: 'It is easy to see with [[Leibniz]] notation: $d$ of the whole function over $d$ of the inside, multiplied by $d$ of the inside over $dx$.',
  },
  {
    id: 'e-ex1-example',
    kind: 'example',
    title: 'Example 1: y = e^(8x)',
    prompt: "Find $y'$ for $y = e^{8x}$ using Leibniz notation.",
    t: 54.3,
    steps: [
      { math: "y' = \\frac{d\\left(e^{8x}\\right)}{d(8x)}\\cdot\\frac{d(8x)}{dx}", why: 'Leibniz notation. The inside is $8x$.' },
      {
        math: '= e^{8x}\\cdot 8',
        why: 'First fraction: we are deriving with respect to what\'s inside, so it becomes $e^{8x}$ again. Second: the power rule on $8x$ gives $8$.',
      },
      { math: "\\therefore y' = 8e^{8x}", why: 'Move the $8$ to the front. "Super easy."' },
    ],
    answer: "y' = 8e^{8x}",
  },
  {
    id: 'e-ex1-check',
    kind: 'check',
    prompt: "For $y = e^{-8x}$, what is $y'$?",
    choices: [
      { id: 'right', label: '$-8e^{-8x}$', correct: true, why: 'Right: $e^{-8x}$ again, times the derivative of the inside, $-8$.' },
      { id: 'no-inner', label: '$e^{-8x}$', correct: false, why: 'Not quite. That leaves out the derivative of the inside, $-8$.' },
      { id: 'inside', label: '$-8xe^{-8x}$', correct: false, why: 'Not quite. Multiply by the derivative of the inside, $-8$, not by the inside itself.' },
    ],
  },

  // ---- chapter 4: Example 2 (1:34)
  { id: 'e-ex2', kind: 'section', title: 'Example 2: y = e^(x²)', chapter: 4 },
  {
    id: 'e-ex2-text',
    kind: 'text',
    md: 'This time, use the chain rule as $f(g(x))$: copy $e^{g(x)}$ down, then multiply it by the derivative of what\'s inside.',
  },
  { id: 'e-ex2-rule', kind: 'rule', title: 'The chain rule as f(g(x))', md: "$$[f(g(x))]' = f'(g(x))\\cdot g'(x)$$" },
  {
    id: 'e-ex2-example',
    kind: 'example',
    title: 'Example 2: y = e^(x²)',
    prompt: "Find $y'$ for $y = e^{x^{2}}$ using $f'(g(x))\\cdot g'(x)$.",
    t: 94,
    steps: [
      { math: "y' = e^{x^{2}}\\cdot 2x", why: 'Copy $e^{x^{2}}$ down and multiply it by the derivative of what\'s inside: the derivative of $x^{2}$ is $2x$.' },
      { math: "\\therefore y' = 2xe^{x^{2}}", why: 'Move $2x$ to the front. The power stays $x^{2}$.' },
    ],
    answer: "y' = 2xe^{x^{2}}",
  },
  {
    id: 'e-ex2-remember',
    kind: 'remember',
    md: 'On the board this line starts "$y =$" and the rule note reads "$f(g(x)) = \\dots$". Both left sides are derivatives: $y\'$ and $[f(g(x))]\'$. The teacher also says "2x e to the 2x", but the power stays $x^{2}$.',
  },
  {
    id: 'e-ex2-check',
    kind: 'check',
    prompt: "For $y = e^{x^{5}}$, which is $y'$?",
    choices: [
      { id: 'right', label: '$5x^{4}e^{x^{5}}$', correct: true, why: 'Right: copy $e^{x^{5}}$ down and multiply by the derivative of the inside, $5x^{4}$.' },
      { id: 'into-power', label: '$5x^{4}e^{5x^{4}}$', correct: false, why: 'Not quite. That puts the derivative of the inside into the power. The power stays $x^{5}$.' },
      { id: 'no-inner', label: '$e^{x^{5}}$', correct: false, why: 'Not quite. Multiply by the derivative of what\'s inside, $5x^{4}$.' },
    ],
  },

  // ---- chapter 5: Example 3 (2:03)
  { id: 'e-ex3', kind: 'section', title: 'Example 3: y = e^(3x² + 7x)', chapter: 5 },
  {
    id: 'e-ex3-example',
    kind: 'example',
    title: 'Example 3: y = e^(3x² + 7x)',
    prompt: "Find $y'$ for $y = e^{3x^{2}+7x}$ using Leibniz notation.",
    t: 123.5,
    steps: [
      {
        math: "y' = \\frac{d\\left(e^{3x^{2}+7x}\\right)}{d\\left(3x^{2}+7x\\right)}\\cdot\\frac{d\\left(3x^{2}+7x\\right)}{dx}",
        why: 'Leibniz again. The inside is $3x^{2} + 7x$.',
      },
      { math: '= e^{3x^{2}+7x}\\cdot(6x + 7)', why: 'The same pattern: $e$ to the same power, times the derivative of the inside, $6x + 7$.' },
      {
        math: "\\therefore y' = e^{3x^{2}+7x}(6x + 7)",
        why: '"If you want, you can put this in front, but it\'s the same answer": $(6x + 7)e^{3x^{2}+7x}$.',
      },
    ],
    answer: "y' = e^{3x^{2}+7x}(6x + 7)",
  },
  {
    id: 'e-ex3-remember',
    kind: 'remember',
    md: 'The board starts the Leibniz line with "$y =$" (it is $y\'$) and writes the last line without brackets. $6x + 7$ needs them: all of it multiplies $e^{3x^{2}+7x}$.',
  },
  {
    id: 'e-ex3-ponder',
    kind: 'ponder',
    prompt: 'Why is $e^{3x^{2}+7x}\\cdot 6x + 7$ a different function from $e^{3x^{2}+7x}(6x + 7)$?',
    reveal: 'Without brackets, only $6x$ is multiplied by $e^{3x^{2}+7x}$, and the $7$ is added on its own. The whole derivative of the inside has to multiply.',
  },
  {
    id: 'e-ex3-check',
    kind: 'check',
    prompt: "For $y = e^{6x^{2}-5x}$, which is $y'$?",
    choices: [
      { id: 'right', label: '$e^{6x^{2}-5x}(12x - 5)$', correct: true, why: 'Right: $e$ to the same power, times the derivative of the inside in brackets.' },
      { id: 'brackets', label: '$e^{6x^{2}-5x}\\cdot 12x - 5$', correct: false, why: 'Not quite. Without brackets only $12x$ is multiplied. All of $12x - 5$ multiplies.' },
      { id: 'into-power', label: '$e^{12x-5}$', correct: false, why: 'Not quite. The power stays $6x^{2} - 5x$; its derivative multiplies in front or behind.' },
    ],
  },

  // ---- chapter 6: Example 4 (2:39)
  { id: 'e-ex4', kind: 'section', title: 'Example 4: y = x²e^(−x)', chapter: 6 },
  {
    id: 'e-ex4-text',
    kind: 'text',
    md: 'Both factors have $x$ in them, so now we add the [[product rule]] as well. The $e$ part still needs the chain rule, so its derivative goes in brackets in Leibniz notation.',
  },
  { id: 'e-ex4-rule', kind: 'rule', title: 'The product rule', md: "$$y' = f'g + fg'$$ The two products are added." },
  {
    id: 'e-ex4-example',
    kind: 'example',
    title: 'Example 4: y = x²e^(−x)',
    prompt: "Find $y'$ for $y = x^{2}e^{-x}$.",
    t: 159.45,
    steps: [
      {
        math: "y' = \\frac{d\\left(x^{2}\\right)}{dx}\\cdot e^{-x} + x^{2}\\left(\\frac{d\\left(e^{-x}\\right)}{d(-x)}\\cdot\\frac{d(-x)}{dx}\\right)",
        why: "Here $f = x^{2}$ and $g = e^{-x}$: $f'g$, plus $f$ times $g'$ in Leibniz notation.",
      },
      {
        math: '= 2xe^{-x} + x^{2}\\left(e^{-x}\\cdot(-1)\\right)',
        why: 'The power rule gives $2x$. The $e$ part stays $e^{-x}$, times the derivative of $-x$, which is $-1$.',
      },
      { math: '= 2xe^{-x} - x^{2}e^{-x}', why: 'The $-1$ makes the second term negative.' },
      { math: "\\therefore y' = xe^{-x}(2 - x)", why: 'Factor out $xe^{-x}$, which both terms share. The first term leaves $2$; the second leaves $-x$.' },
    ],
    answer: "y' = xe^{-x}(2 - x)",
  },
  {
    id: 'e-ex4-remember',
    kind: 'remember',
    md: 'On the board these lines start with "$=$" under $y = x^{2}e^{-x}$: they are all $y\'$. The teacher says "times" between the two products; they are added. He erases the Leibniz line later to make room, so it is written out here.',
  },
  {
    id: 'e-ex4-check',
    kind: 'check',
    prompt: 'What is the derivative of $e^{-x}$?',
    choices: [
      { id: 'right', label: '$-e^{-x}$', correct: true, why: 'Right: $e^{-x}$ times the derivative of $-x$, which is $-1$.' },
      { id: 'no-inner', label: '$e^{-x}$', correct: false, why: 'Not quite. Multiply by the derivative of the inside, $-x$, which is $-1$.' },
      { id: 'power', label: '$-xe^{-x-1}$', correct: false, why: 'Not quite. The $e$ part stays $e^{-x}$: copy it down and multiply by the derivative of $-x$, which is $-1$.' },
    ],
  },
  {
    id: 'e-ex4-check-2',
    kind: 'check',
    prompt: 'What do $3x^{2}e^{7x}$ and $7x^{3}e^{7x}$ both share, to factor out?',
    choices: [
      { id: 'right', label: '$x^{2}e^{7x}$', correct: true, why: 'Right: both terms have $x^{2}$ and $e^{7x}$, leaving $x^{2}e^{7x}(3 + 7x)$.' },
      { id: 'cube', label: '$x^{3}e^{7x}$', correct: false, why: 'Not quite. The first term has only $x^{2}$, so $x^{3}$ is not in both.' },
      { id: 'e-only', label: '$e^{7x}$', correct: false, why: 'Not quite. Both terms also have $x^{2}$. Factor out all that both share.' },
    ],
  },

  // ---- chapter 7: Example 5, the first derivative (4:04)
  { id: 'e-ex5', kind: 'section', title: 'Example 5: y = xe^(2x), find y″', chapter: 7 },
  {
    id: 'e-ex5-text',
    kind: 'text',
    md: "To find $y''$, start with the first derivative: the product rule again, this time without Leibniz notation. The teacher says $f'$, $g$, $f$ and $g'$ out loud as he writes $y'$, in the order of $f'g + fg'$.",
  },
  {
    id: 'e-ex5-example',
    kind: 'example',
    title: 'Example 5: y = xe^(2x), find y″',
    prompt: "Find $y''$ for $y = xe^{2x}$.",
    t: 244.3,
    steps: [
      { math: "f' = 1,\\quad g = e^{2x},\\quad f = x,\\quad g' = e^{2x}\\cdot 2", why: "The teacher says these as he writes the next line, in the order of $f'g + fg'$. $g'$ uses the chain rule: $e^{2x}$ times the derivative of $2x$." },
      { math: "y' = 1\\cdot e^{2x} + x\\left(e^{2x}\\cdot 2\\right)", why: 'The product rule. (The teacher calls it the "power rule" here; he means the product rule.)' },
      { math: '= e^{2x} + 2xe^{2x}', why: "Tidy each term. Leave $y'$ like this and go on." },
      {
        math: "y'' = e^{2x}\\cdot 2 + 2\\left(e^{2x} + 2xe^{2x}\\right)",
        why: "One term at a time. The first term gives $e^{2x}\\cdot 2$. For the second, $2xe^{2x} = 2\\left(xe^{2x}\\right)$: keep the $2$ out, and the derivative of $xe^{2x}$ is the $y'$ we already found.",
      },
      { math: '= 2e^{2x} + 2e^{2x} + 4xe^{2x}', why: 'Expand.' },
      { math: '= 4e^{2x} + 4xe^{2x}', why: 'Collect the like terms.' },
      { math: "\\therefore y'' = 4e^{2x}(1 + x)", why: '"If we want to factor this", take out $4e^{2x}$.' },
    ],
    answer: "y'' = 4e^{2x}(1 + x)",
  },
  {
    id: 'e-ex5-check',
    kind: 'check',
    prompt: "For $y = xe^{-10x}$, what is $g'$?",
    choices: [
      { id: 'right', label: '$e^{-10x}\\cdot(-10)$', correct: true, why: 'Right: $e^{-10x}$ again, times the derivative of the inside, $-10$.' },
      { id: 'no-inner', label: '$e^{-10x}$', correct: false, why: 'Not quite. $g = e^{-10x}$ needs the chain rule: multiply by the derivative of $-10x$.' },
      { id: 'inner-only', label: '$-10$', correct: false, why: 'Not quite. That is only the derivative of the inside. Keep $e^{-10x}$ and multiply by $-10$.' },
    ],
  },

  // ---- chapter 8: Example 5, the second derivative (4:46)
  { id: 'e-ex5-second', kind: 'section', title: 'Example 5: the second derivative', chapter: 8 },
  {
    id: 'e-ex5-second-text',
    kind: 'text',
    md: "Take the derivative of $y' = e^{2x} + 2xe^{2x}$ one term at a time. For the second term, use a [[trick]]: write $2xe^{2x}$ as $2\\left(xe^{2x}\\right)$. The derivative of $xe^{2x}$ is the first derivative we already have, so keep the $2$ out and put in $e^{2x} + 2xe^{2x}$.",
  },
  {
    id: 'e-ex5-second-remember',
    kind: 'remember',
    md: 'The teacher says "$xe^{2x}$ equals all of this together". He means its derivative does: $\\left(xe^{2x}\\right)\' = e^{2x} + 2xe^{2x}$.',
  },
  {
    id: 'e-ex5-second-ponder',
    kind: 'ponder',
    prompt: "Why can we reuse $y'$ for the second term of $y''$?",
    reveal: "Because $2xe^{2x}$ is $2$ times the function we started with, $xe^{2x}$, and its derivative is already on the board: $y' = e^{2x} + 2xe^{2x}$.",
  },
  {
    id: 'e-ex5-second-check',
    kind: 'check',
    prompt: 'For $y = xe^{2x}$, what is the derivative of $3xe^{2x}$?',
    choices: [
      { id: 'right', label: '$3\\left(e^{2x} + 2xe^{2x}\\right)$', correct: true, why: "Right: keep the $3$ out and use the $y'$ we already found." },
      { id: 'lost-k', label: '$e^{2x} + 2xe^{2x}$', correct: false, why: 'Not quite. Keep the $3$ out in front and multiply it by the derivative of $xe^{2x}$.' },
      { id: 'x-const', label: '$3xe^{2x}\\cdot 2$', correct: false, why: 'Not quite. That treats $x$ as a number. $xe^{2x}$ is a product, so it needs the product rule.' },
    ],
  },
]

export const theNumberE: Lesson = {
  id: 'mcv4u.u3.the-number-e',
  slug: 'the-number-e',
  title: 'The Number e',
  summary: "Differentiate eˣ, which is its own derivative, and e to a power with the chain rule, in Leibniz notation or as f′(g(x)) · g′(x). Then use the product rule with e and find a second derivative.",
  status: 'ready',
  video: {
    src: '/media/videos/the-number-e.mp4',
    srcSd: '/media/videos/the-number-e-720p.mp4',
    poster: '/media/posters/the-number-e.jpg',
    captions: '/media/captions/the-number-e.vtt',
    durationSec: 369.2,
    // each chapter starts on the first words of that step in the captions
    chapters: [
      { t: 0, title: 'Intro' },
      { t: 7.25, title: 'The rule: y = eˣ → y′ = eˣ' },
      { t: 17, title: 'Using the chain rule with e' },
      { t: 54.3, title: 'Example 1: y = e^(8x)' },
      { t: 94, title: 'Example 2: y = e^(x²)' },
      { t: 123.5, title: 'Example 3: y = e^(3x² + 7x)' },
      { t: 159.45, title: 'Example 4: y = x²e^(−x)' },
      { t: 244.3, title: 'Example 5: y = xe^(2x), find y″' },
      { t: 286.8, title: 'Example 5: the second derivative' },
    ],
    callouts: [
      // "when y equals e x to the 8" (src A 24.4); the side note f(g(x)) → f(x) = e^x, g(x) = 8x is written 0:34–0:44.5, tiny
      { t: 31, until: 45, kind: 'correction', text: '$y = e^{8x}$ is $f(g(x))$ with $f(x) = e^{x}$ and $g(x) = 8x$\n(he reads $e^{8x}$ as "e x to the 8")' },
      // "taking the power of e and then the power of what's inside" (src A 41.4–47.7)
      { t: 47.6, until: 54.2, kind: 'correction', text: '"The power of" means **the derivative of**: the derivative of the $e$ part, then times the derivative of what\'s inside.' },
      // the Ex1 Leibniz line is small and hidden behind him while he writes it (1:02.4–1:17)
      { t: 66.5, until: 80.5, kind: 'key-step', text: "$y' = \\dfrac{d\\left(e^{8x}\\right)}{d(8x)}\\cdot\\dfrac{d(8x)}{dx}$" },
      { t: 87, until: 93.8, kind: 'key-step', text: "$y' = e^{8x}\\cdot 8 = 8e^{8x}$" },
      // the side note "f(g(x)) = f'(g(x)) · g'(x)" (1:42–1:50) has no prime on the left and stays to the end
      { t: 103, until: 110.5, kind: 'correction', text: "The rule note is $[f(g(x))]' = f'(g(x))\\cdot g'(x)$:\nthe board leaves out the prime on the left." },
      // the Ex2 line starts "y =" and stays to the end
      { t: 111, until: 120.5, kind: 'correction', text: "This line is $y'$, not $y$:\n$y' = e^{x^{2}}\\cdot 2x$" },
      // "so you're going to be left with 2x e to the 2x" (src A 114.8)
      { t: 120.9, until: 126, kind: 'correction', text: 'He says "2x e to the 2x", but the power stays $x^{2}$:\n$y\' = 2xe^{x^{2}}$' },
      // the Ex3 Leibniz line starts "y =" and is hidden behind him while he writes it (2:08.6–2:24.2)
      {
        t: 130.5,
        until: 144.5,
        kind: 'correction',
        text: "This line is $y'$, not $y$:\n$y' = \\dfrac{d\\left(e^{3x^{2}+7x}\\right)}{d\\left(3x^{2}+7x\\right)}\\cdot\\dfrac{d\\left(3x^{2}+7x\\right)}{dx}$",
      },
      // "= e^(3x²+7x) · 6x+7" has no brackets (2:32.2–2:34.6)
      { t: 152.5, until: 159.4, kind: 'correction', text: "Brackets round the inside's derivative:\n$y' = e^{3x^{2}+7x}(6x + 7)$, or $(6x + 7)e^{3x^{2}+7x}$" },
      // "f prime times g of x times f times g prime of x" (src B 15.4–20.0)
      { t: 175, until: 182.5, kind: 'correction', text: "The product rule **adds** the two terms (\"times\" should be \"plus\"):\n$y' = f'g + fg'$" },
      // the Ex4 lines start "=" under y = x²e^(−x); his back hides the Leibniz line while he writes it, and it is
      // first readable at 3:23, so the typeset line runs up to then (3:09–3:23)
      {
        t: 189,
        until: 203,
        kind: 'correction',
        text: "These lines are $y'$ (the board starts them with $=$):\n$y' = \\dfrac{d\\left(x^{2}\\right)}{dx}\\cdot e^{-x} + x^{2}\\left(\\dfrac{d\\left(e^{-x}\\right)}{d(-x)}\\cdot\\dfrac{d(-x)}{dx}\\right)$",
      },
      // he blocks these lines while he writes them (3:28–3:56.5); the board's "-1" has no bracket
      { t: 222.5, until: 236.5, kind: 'key-step', text: "$y' = 2xe^{-x} + x^{2}\\left(e^{-x}\\cdot(-1)\\right)$\n$= 2xe^{-x} - x^{2}e^{-x}$" },
      { t: 237, until: 244.2, kind: 'key-step', text: "Factor out $xe^{-x}$, which both terms share:\n$y' = xe^{-x}(2 - x)$" },
      // "apply that power rule" (src B 124.6) and "The power rule tells us ..." (B 128.6)
      { t: 255, until: 265, kind: 'correction', text: "He means the **product rule**:\n$y' = f'g + fg'$" },
      // the cut at 4:35.7 drops his "times g prime"; this gives f, g, f′, g′ in his order
      { t: 276, until: 286.5, kind: 'key-step', text: "$f' = 1,\\ g = e^{2x},\\ f = x,\\ g' = e^{2x}\\cdot 2$\n$y' = 1\\cdot e^{2x} + x\\left(e^{2x}\\cdot 2\\right) = e^{2x} + 2xe^{2x}$" },
      // he adds the brackets 2(xe^(2x)) at 5:01–5:07
      { t: 301, until: 309.6, kind: 'key-step', text: "The trick: $2xe^{2x} = 2\\left(xe^{2x}\\right)$\nKeep the 2 out. The derivative of $xe^{2x}$ is the $y'$ we already found." },
      // "x e to the 2x equals all of this together" (src B 189.2)
      { t: 310, until: 318, kind: 'correction', text: "\"$xe^{2x}$ equals all of this\" means its **derivative** does:\n$\\left(xe^{2x}\\right)' = e^{2x} + 2xe^{2x}$" },
      // during the sign-off he stands in front of Ex5's last lines (from 5:54)
      { t: 354.5, until: 368.5, kind: 'key-step', text: "$y'' = e^{2x}\\cdot 2 + 2\\left(e^{2x} + 2xe^{2x}\\right)$\n$= 4e^{2x} + 4xe^{2x} = 4e^{2x}(1 + x)$" },
    ],
  },
  notes: [
    "**The rule:** $y = e^{x}$ gives $y' = e^{x}$: \"the derivative is itself\".",
    "**e to a power:** almost every time, use the chain rule. $y = e^{g(x)}$ is $f(g(x))$ with $f(x) = e^{x}$ and $g(x)$ the inside. The $e$ part stays $e$ to the same power, then multiply by the derivative of what's inside: $y' = e^{g(x)}\\cdot g'(x)$.",
    "**Two layouts:** Leibniz notation, $y' = \\frac{d(e^{g})}{d(g)}\\cdot\\frac{d(g)}{dx}$, or $[f(g(x))]' = f'(g(x))\\cdot g'(x)$. Then tidy: a number or one term goes in front ($8e^{8x}$, $2xe^{x^{2}}$), and a sum stays in brackets after $e^{g}$, as in $e^{3x^{2}+7x}(6x + 7)$, or in front.",
    "**Products:** when both factors have $x$, use the product rule as well, $f'g + fg'$, with the chain rule on the $e$ part. Then factor out what both terms share: $xe^{-x}(2 - x)$.",
    "**Second derivative:** take $y'$ one term at a time. For $y = xe^{2x}$, write $2xe^{2x}$ as $2\\left(xe^{2x}\\right)$: keep the $2$ out, and the derivative of $xe^{2x}$ is the $y'$ you already have. Expand, collect and, if you want, factor: $y'' = 4e^{2x}(1 + x)$.",
    "**On the board:** the lines of Examples 2 to 4 are all $y'$ (the board writes $y =$ or just $=$), and Example 3's last line needs brackets round $6x + 7$.",
    "*From us (not in the video):* $e$ is a number, about $2.718$, so the power rule does not apply to $e^{x}$. Any equivalent answer is marked correct here.",
  ].join('\n\n'),
  skills: [S.rule, S.composition, S.leibniz, S.product, S.secondDerivative, S.errorAnalysis],
  // ≈ 20 min (easy → hard; the session builder orders by difficulty; scripts/measure-assessments.ts).
  // Shapes like the class's Day 1 handout and Unit 3 test: e^(kx) and e^(polynomial) one-liners, the
  // f(g(x)) and Leibniz layouts by name, xⁿe^(kx) by the product rule, and y″ of x·e^(kx).
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: S.rule, count: 1, difficulty: 1 },
      { skillId: S.rule, count: 1, difficulty: 2 },
      { skillId: S.composition, count: 1, difficulty: 1 },
      { skillId: S.leibniz, count: 1, difficulty: 1 },
      { skillId: S.leibniz, count: 1, difficulty: 2 },
      { skillId: S.product, count: 1, difficulty: 1 },
      { skillId: S.secondDerivative, count: 1, difficulty: 2 },
      { skillId: S.errorAnalysis, count: 1, difficulty: 1 },
      { skillId: S.product, count: 1, difficulty: 3 },
    ],
  },
  goals: [
    'I can differentiate eˣ: its derivative is itself.',
    'I can differentiate e to a power with the chain rule, in Leibniz notation or as f′(g(x)) · g′(x).',
    'I can use the product rule with e and factor out what both terms share.',
    'I can find y″ for a product like xe^(2x), one term at a time.',
  ],
  notesDoc,
}
