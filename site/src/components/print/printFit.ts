/**
 * Which printed questions are kept whole on one page.
 *
 * Chrome keeps a `break-inside: avoid` block whole by moving it to the next page. A block taller
 * than a page breaks anyway, at its last line, so that page carries only the line left over (a
 * lone "Video" line, or the foot of a working box), and the next question, also kept whole, starts
 * a page later (the edge-print check, Dec 4: 7 of 14 solution sheets had such a page). So only a
 * question that fits in about half a page is kept whole: moving it leaves at most half a page
 * empty. A taller one may break between its blocks (its stem with the first part when the two fit
 * in half a page, each part's answer, each solution step), never inside one. It also says when a
 * line of maths is too wide for half the page's width (choices and answers print two to a row), and
 * which blocks of the printed notes are kept whole.
 *
 * The height is a rough estimate from the content, in CSS px as the sheet prints (18 px question
 * text, 16.8 px solution steps, about 670 px of line beside the question number). It leans tall,
 * so a doubtful question is allowed to break rather than leave a page nearly empty.
 */
import type { FigureSpec, Problem, ProblemPart } from '../../engine/types'
import type { PrintBlock } from '../lesson/notesText'
import { paperText } from './worksheetSet'

/** The content height of the smallest page a sheet prints on: Letter at the notes package's 18 mm margins. */
export const PAGE_PX = 920
/** A question estimated at most this tall stays whole on one page. */
export const KEEP_WHOLE_PX = PAGE_PX / 2

/** One line of text: its height and about how many characters fit on it. */
interface Line {
  px: number
  chars: number
}

/** The question's own text (text-lg, leading-relaxed) beside the number and the marks. */
const QUESTION_LINE: Line = { px: 29, chars: 64 }
/** A solution step's text (1.05rem from sm, leading-relaxed) beside the step's badge. */
const STEP_LINE: Line = { px: 27, chars: 70 }
/** The print padding at the top of each question (keeps a raised fraction off the page above). */
const TOP_PAD = 8
/** space-y-4, space-y-3 and space-y-2.5 */
const GAP = 16
const PART_GAP = 12
const SOLUTION_GAP = 10
const WORK_BOX = 112
const VIDEO_LINE = 20
const ANSWER_LINE = 30
const CHOICE_ROW = 37

/** About how many characters wide a piece of LaTeX prints: commands count as one, braces and scripts as none. */
export function mathChars(latex: string): number {
  return latex
    .replace(/\\(?:left|right|displaystyle|q?quad)\b|\\[,;:! ]/g, '')
    .replace(/\\[a-zA-Z]+/g, 'x')
    .replace(/[{}^_\\\s]/g, '').length
}

/** A fraction or a root in inline maths makes its line taller. */
const TALL_MATH = /\\d?frac|\\sqrt|\\int|\\sum|\\lim/

/** Rough printed height of a markdown string with $maths$, at `line`. */
export function textHeight(md: string, line: Line): number {
  const text = md.trim()
  if (!text) return 0
  let px = 0
  const paragraphs = text.split(/\n\s*\n/)
  for (const p of paragraphs) {
    let chars = 0
    let tall = 0
    let display = 0
    const plain = p.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (_, d: string | undefined, inline: string | undefined) => {
      if (d !== undefined) {
        display++
        if (TALL_MATH.test(d)) tall++
        return ' '
      }
      chars += mathChars(inline ?? '')
      if (TALL_MATH.test(inline ?? '')) tall++
      return ' '
    })
    chars += plain.replace(/\*\*|\*/g, '').length
    const lines = Math.max(1, Math.ceil(chars / line.chars))
    // a fraction raises its line by about half a line; display maths takes two lines, three with a fraction
    px += lines * line.px + Math.min(tall, lines + display) * line.px * 0.5 + display * line.px * 2
  }
  return px + (paragraphs.length - 1) * PART_GAP
}

/**
 * How wide maths prints, for the two-column lists on paper (a question's choices, the Answers box).
 * KaTeX breaks a line of inline maths only after a + or = (a binary operator or a relation) at the
 * formula's top level, so a fraction, a limit with its fraction, or a \left…\right bracket prints in
 * one piece. A piece wider than its column runs out of it, and when that column is the right one it
 * runs off the page, so Chrome shrinks the whole document to fit (the Unit 1 workbook printed at
 * about 92%: a first principles choice, f′(x) = lim (3x² + 6xh + …)/h, 325 px in a 270 px column).
 *
 * Widths are in em of the maths' own size (KaTeX's fonts), from the glyphs' widths and TeX's spacing:
 * a fraction in inline maths sets its top and bottom at 70%, as do powers and subscripts.
 */
const BIN = new Set(['+', '-', '\\pm', '\\mp', '\\times', '\\cdot', '\\div'])
const REL = new Set(['=', '<', '>', '\\le', '\\leq', '\\ge', '\\geq', '\\ne', '\\neq', '\\approx', '\\equiv', '\\to', '\\rightarrow', '\\Rightarrow', '\\implies'])
const SPACE: Record<string, number> = { '\\,': 0.17, '\\:': 0.22, '\\;': 0.28, '\\ ': 0.33, '\\!': -0.17, '\\quad': 1, '\\qquad': 2 }
const NAMED = /^\\(lim|ln|log|exp|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|max|min)$/
const SCRIPT = 0.7

/** display: a \frac sets its top and bottom full size; text (inline maths): at 70%; script: inside a power or a fraction */
type MathStyle = 'display' | 'text' | 'script'

const texTokens = (latex: string): string[] => latex.match(/\\[a-zA-Z]+|\\[^a-zA-Z]|\S/g) ?? []

/** Where the argument that starts at `i` ends: a {…} group, or one token. */
function argEnd(t: readonly string[], i: number): number {
  if (t[i] !== '{') return Math.min(i + 1, t.length)
  for (let j = i, depth = 0; j < t.length; j++) {
    if (t[j] === '{') depth++
    else if (t[j] === '}' && --depth === 0) return j + 1
  }
  return t.length
}
const argBody = (t: readonly string[], i: number, end: number) => (t[i] === '{' ? t.slice(i + 1, end - 1) : t.slice(i, end))

/** One symbol's width; `spaced`: with the space TeX sets around an operator or a relation (not in a power or a fraction's parts). */
function symbolWidth(tok: string, spaced: boolean): number {
  if (BIN.has(tok)) return (tok === '\\cdot' ? 0.28 : 0.78) + (spaced ? 0.44 : 0)
  if (REL.has(tok)) return (tok === '\\to' || tok.endsWith('arrow') ? 1 : 0.78) + (spaced ? 0.56 : 0)
  if (tok in SPACE) return SPACE[tok] ?? 0
  if (/^[0-9]$/.test(tok)) return 0.5
  if (/^[a-z]$/.test(tok)) return 0.55
  if (/^[A-Z]$/.test(tok)) return 0.72
  if (/^[()[\]|]$/.test(tok)) return 0.39
  if (tok === ',') return 0.28 + (spaced ? 0.17 : 0)
  const named = NAMED.exec(tok)
  if (named) return (named[1] ?? '').length * 0.5 + 0.17
  // a Greek letter or another symbol
  return /^\\[a-zA-Z]+$/.test(tok) ? 0.6 : 0.4
}

/**
 * The widths of the pieces a formula prints in. `top`: it may wrap after a top-level operator or
 * relation (not one that starts the formula or follows another, which KaTeX sets as a sign).
 */
function texPieces(t: readonly string[], style: MathStyle, top: boolean): number[] {
  const pieces: number[] = []
  let w = 0
  for (let i = 0; i < t.length; ) {
    const tok = t[i] ?? ''
    let end = i + 1
    if (tok === '^' || tok === '_') {
      end = argEnd(t, i + 1)
      w += SCRIPT * width(argBody(t, i + 1, end), 'script')
    } else if (tok === '{') {
      end = argEnd(t, i)
      w += width(argBody(t, i, end), style)
    } else if (/^\\[dtc]?frac$/.test(tok)) {
      const mid = argEnd(t, i + 1)
      end = argEnd(t, mid)
      const full = tok === '\\dfrac' || tok === '\\cfrac' || (tok === '\\frac' && style === 'display')
      const part = full ? 'text' : 'script'
      // the wider of its top and bottom, and the null delimiters either side
      w += (full ? 1 : SCRIPT) * Math.max(width(argBody(t, i + 1, mid), part), width(argBody(t, mid, end), part)) + 0.24
    } else if (tok === '\\sqrt') {
      // past an index ("\sqrt[3]{x}"), which sits over the root
      let j = i + 1
      if (t[j] === '[') {
        while (j < t.length && t[j] !== ']') j++
        j++
      }
      end = argEnd(t, j)
      w += width(argBody(t, j, end), style) + 0.85
    } else if (tok === '\\left') {
      // to its \right and that one's delimiter, in one piece
      let j = i
      for (let depth = 0; j < t.length; j++) {
        if (t[j] === '\\left') depth++
        else if (t[j] === '\\right' && --depth === 0) break
      }
      end = Math.min(j + 2, t.length)
      w += width(t.slice(i + 2, j), style) + 0.8
    } else if (tok === '\\right') {
      end = i + 2
      w += 0.4
    } else if (/^\\(text|textbf|textit|mathrm|mathbf|mathit|operatorname)$/.test(tok)) {
      end = argEnd(t, i + 1)
      w += argBody(t, i + 1, end).join('').length * 0.5
    } else {
      const prev = t[i - 1]
      // a - (or +) that starts the formula or a bracket, or follows another operator, is a sign: no space, no break
      const sign = BIN.has(tok) && (prev === undefined || BIN.has(prev) || REL.has(prev) || prev === '(' || prev === '[')
      w += symbolWidth(tok, style !== 'script' && !sign)
      if (top && !sign && (REL.has(tok) || BIN.has(tok)) && !REL.has(t[i + 1] ?? '')) {
        pieces.push(w)
        w = 0
      }
    }
    i = end
  }
  pieces.push(w)
  return pieces
}

/** A group's width, in one piece. */
function width(t: readonly string[], style: MathStyle): number {
  return texPieces(t, style, false)[0] ?? 0
}

/**
 * The widest piece of a markdown string with $maths$ that cannot wrap, in em of the maths' size:
 * a formula's piece (display maths never wraps), or a word of the text (the text is 1/1.21 of it).
 */
export function widestPiece(md: string): number {
  let widest = 0
  const text = md.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, (_, display: string | undefined, inline: string | undefined) => {
    const pieces = display !== undefined ? texPieces(texTokens(display), 'display', false) : texPieces(texTokens(inline ?? ''), 'text', true)
    widest = Math.max(widest, ...pieces)
    return ' '
  })
  for (const word of text.replace(/\*\*|\*/g, '').split(/\s+/)) widest = Math.max(widest, (word.length * 0.5) / 1.21)
  return widest
}

/**
 * The room a choice has in half the page, in em of its maths. On the notes package's page (680 px wide
 * at 18 mm margins), take off the question number (40 px), the solutions' rule beside the answer
 * (14 px) and the gap between the columns (32 px), halve it, and take off the letter's circle (34 px):
 * about 263 px, at 18 px text with its maths at 1.21 em, so 12.07 em. widestPiece comes out a little
 * under what KaTeX prints (every choice above 9.5 em measured in Chrome, Dec 6: by 1.6% to 4.6%, about
 * 2% as a rule), so a piece counts as fitting only up to 11.5 em, which is 263 px at the largest of
 * those errors. At 12 em a first principles choice estimated at 11.92 em counted, printed 266 px wide
 * and ran 3 px off the page from a right-hand column. An answer in the Answers box has a little more
 * room (about 270 px at 16.3 px text), so the same measure keeps it in its column too.
 */
export const HALF_WIDTH_EM = 11.5

/** This text prints within half the page's width: every piece that cannot wrap fits. */
export function fitsHalfWidth(md: string): boolean {
  return widestPiece(md) <= HALF_WIDTH_EM
}

/** A choice part's options print two to a row on paper only when every one fits in half the width. */
export function choicesTwoAcross(part: ProblemPart): boolean {
  return part.answer.kind === 'choice' && part.answer.choices.every((c) => fitsHalfWidth(c.label))
}

/** The graph's printed height: as wide as max-w-xs (320 px), its shape from the axes' ranges (Graph.tsx). */
export function figureHeight(figure: FigureSpec): number {
  const xSpan = Math.abs(figure.xRange[1] - figure.xRange[0]) || 1
  const ySpan = Math.abs(figure.yRange[1] - figure.yRange[0]) || 1
  const aspect = Math.min(1, Math.max(0.55, ySpan / xSpan))
  return Math.min(320 * aspect, 420)
}

/** A choice part's options: two to a row on paper, or one when one of them is too wide for half the page. */
function choicesHeight(part: ProblemPart): number {
  return part.answer.kind === 'choice' ? Math.ceil(part.answer.choices.length / (choicesTwoAcross(part) ? 2 : 1)) * CHOICE_ROW : 0
}

/** A display line of maths in a solution step: its margins and padding, then one line, or two for a fraction. */
function displayMathHeight(latex: string): number {
  return 20 + (TALL_MATH.test(latex) ? 52 : 28)
}

/** One solution step, as it prints (SolutionSteps.tsx). */
export function stepHeight(step: { text: string; math?: string }): number {
  return Math.max(28, textHeight(step.text, STEP_LINE)) + (step.math ? 6 + displayMathHeight(step.math) : 0)
}

/** The stem as it prints (paperText: without the rounding sentence the header gives), with the padding over the question. */
function stemHeight(problem: Problem): number {
  return TOP_PAD + Math.max(QUESTION_LINE.px, textHeight(paperText(problem.stem), QUESTION_LINE))
}

/** A part's prompt and its letter, when it prints them. */
function promptHeight(problem: Problem, part: ProblemPart): number {
  const prompt = paperText(part.prompt)
  return prompt || problem.parts.length > 1 ? Math.max(QUESTION_LINE.px, textHeight(prompt, QUESTION_LINE)) + PART_GAP : 0
}

/** What a part's prompt is kept with: its choices or answer line, or on the solutions its choices and Answer. */
function answerHeight(part: ProblemPart, variant: 'questions' | 'solutions'): number {
  if (variant === 'questions') return part.answer.kind === 'choice' ? choicesHeight(part) : ANSWER_LINE
  const choices = choicesHeight(part)
  return (choices ? choices + SOLUTION_GAP : 0) + ANSWER_LINE
}

/** Rough printed height of a whole question (the worksheet, or the solutions with every step), in CSS px. */
export function questionPrintHeight(problem: Problem, variant: 'questions' | 'solutions'): number {
  let px = stemHeight(problem)
  if (problem.figure) px += GAP + figureHeight(problem.figure)
  for (const part of problem.parts) {
    px += GAP + promptHeight(problem, part) + answerHeight(part, variant)
    if (variant === 'solutions' && part.steps.length > 0) px += SOLUTION_GAP + part.steps.reduce((sum, s) => sum + stepHeight(s), 0) + (part.steps.length - 1) * GAP
  }
  if (variant === 'questions') {
    if (problem.parts.some((p) => p.answer.kind !== 'choice')) px += GAP + WORK_BOX
  } else if (problem.video) px += GAP + VIDEO_LINE
  return Math.round(px)
}

/** Keep this question whole on one page (break-inside: avoid), or let it break between its blocks. */
export function keepQuestionWhole(problem: Problem, variant: 'questions' | 'solutions'): boolean {
  return questionPrintHeight(problem, variant) <= KEEP_WHOLE_PX
}

/**
 * Rough printed height of the opening that cannot break when the stem is kept with what follows it
 * (break-after: avoid): the stem, the figure, then the first part's prompt with its choices or answer
 * line (on the worksheet that whole part, with the working space when it is the only part).
 */
export function stemOpeningHeight(problem: Problem, variant: 'questions' | 'solutions'): number {
  let px = stemHeight(problem)
  if (problem.figure) px += GAP + figureHeight(problem.figure)
  const first = problem.parts[0]
  if (first) {
    px += GAP + promptHeight(problem, first) + answerHeight(first, variant)
    if (variant === 'questions' && problem.parts.length === 1 && first.answer.kind !== 'choice') px += GAP + WORK_BOX
  }
  return Math.round(px)
}

/**
 * Keep the stem with the first part on paper, as for a question kept whole: only when that opening
 * fits in half a page, so moving it leaves at most half a page empty. A taller stem (a student's
 * work to check, a long word problem) may end a page with the first part on the next: chained, the
 * opening of a "What mistake did the student make?" question came to most of a page, and under a
 * leftover solution step it moved over whole, so that page held only the step and the Video line
 * (the cones solutions, set 72354, p5 of 15). A graph always stays with its stem: when the opening
 * may part, the page breaks after the graph (WorksheetSheet.tsx).
 */
export function keepStemWithFirstPart(problem: Problem, variant: 'questions' | 'solutions'): boolean {
  return stemOpeningHeight(problem, variant) <= KEEP_WHOLE_PX
}

/** A filled-in example in the printed notes with more steps than this is taller than a page, so it may break between steps. */
const LONG_EXAMPLE_STEPS = 7

/** The printed notes' blocks kept on one page (break-inside: avoid): all but a heading, the text and a long filled-in example. */
export function keepNotesBlockWhole(block: PrintBlock): boolean {
  switch (block.kind) {
    case 'section':
    case 'text':
      return false
    case 'example':
      return (block.steps?.length ?? 0) <= LONG_EXAMPLE_STEPS
    default:
      return true
  }
}
