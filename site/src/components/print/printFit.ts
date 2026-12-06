/**
 * Which printed questions are kept whole on one page.
 *
 * Chrome keeps a `break-inside: avoid` block whole by moving it to the next page. A block taller
 * than a page breaks anyway, at its last line, so that page carries only the line left over (a
 * lone "Video" line, or the foot of a working box), and the next question, also kept whole, starts
 * a page later (the edge-print check, Dec 4: 7 of 14 solution sheets had such a page). So only a
 * question that fits in about half a page is kept whole: moving it leaves at most half a page
 * empty. A taller one may break between its blocks (its stem with the first part, each part's
 * answer, each solution step), never inside one.
 *
 * The height is a rough estimate from the content, in CSS px as the sheet prints (18 px question
 * text, 16.8 px solution steps, about 670 px of line beside the question number). It leans tall,
 * so a doubtful question is allowed to break rather than leave a page nearly empty.
 */
import type { FigureSpec, Problem, ProblemPart } from '../../engine/types'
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

/** The graph's printed height: as wide as max-w-xs (320 px), its shape from the axes' ranges (Graph.tsx). */
export function figureHeight(figure: FigureSpec): number {
  const xSpan = Math.abs(figure.xRange[1] - figure.xRange[0]) || 1
  const ySpan = Math.abs(figure.yRange[1] - figure.yRange[0]) || 1
  const aspect = Math.min(1, Math.max(0.55, ySpan / xSpan))
  return Math.min(320 * aspect, 420)
}

/** A choice part's options, two to a row on paper. */
function choicesHeight(part: ProblemPart): number {
  return part.answer.kind === 'choice' ? Math.ceil(part.answer.choices.length / 2) * CHOICE_ROW : 0
}

/** A display line of maths in a solution step: its margins and padding, then one line, or two for a fraction. */
function displayMathHeight(latex: string): number {
  return 20 + (TALL_MATH.test(latex) ? 52 : 28)
}

/** One solution step, as it prints (SolutionSteps.tsx). */
export function stepHeight(step: { text: string; math?: string }): number {
  return Math.max(28, textHeight(step.text, STEP_LINE)) + (step.math ? 6 + displayMathHeight(step.math) : 0)
}

/** Rough printed height of a whole question (the worksheet, or the solutions with every step), in CSS px. */
export function questionPrintHeight(problem: Problem, variant: 'questions' | 'solutions'): number {
  const multi = problem.parts.length > 1
  // the text as it prints (paperText: without the rounding sentence the header gives)
  let px = TOP_PAD + Math.max(QUESTION_LINE.px, textHeight(paperText(problem.stem), QUESTION_LINE))
  if (problem.figure) px += GAP + figureHeight(problem.figure)
  for (const part of problem.parts) {
    px += GAP
    const prompt = paperText(part.prompt)
    if (prompt || multi) px += Math.max(QUESTION_LINE.px, textHeight(prompt, QUESTION_LINE)) + PART_GAP
    if (variant === 'questions') {
      px += part.answer.kind === 'choice' ? choicesHeight(part) : ANSWER_LINE
    } else {
      const choices = choicesHeight(part)
      px += (choices ? choices + SOLUTION_GAP : 0) + ANSWER_LINE
      if (part.steps.length > 0) px += SOLUTION_GAP + part.steps.reduce((sum, s) => sum + stepHeight(s), 0) + (part.steps.length - 1) * GAP
    }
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
