/** Copy shared by the unit test and exam screens (Canadian spelling, neutral tone). */
import { formatDuration } from '../course/assessmentInfo'
import { keepTogether } from '../home/testRows'

/**
 * The course exam's own name: its page title, the browser tab and the results (owner, Nov 28). Its
 * cards on the home page put "Practice" in front (CALCULUS_EXAM_TITLE in course/AssessmentCards.tsx).
 */
export const EXAM_NAME = 'Calculus Final Exam'

export function timedRules(noun: 'test' | 'exam'): string[] {
  return [
    'Each question shows its marks in brackets, e.g. [3]. A question with several parts earns marks for the parts you get right.',
    `No feedback until you hand it in. Then you’ll see your marks, your level in each category, every answer, why it was wrong and how to do it.`,
    'Move between questions and change your answers any time. Flag a question to come back to it.',
    `The timer keeps running even if you close this tab. When it reaches zero, your ${noun} is handed in automatically.`,
    'Questions are new every time.',
  ]
}

/**
 * The calculator policy by unit of the class the course follows (docs/curriculum/TEST_FORMAT.md §2.1):
 * no calculator for Units 1, 2, 3 and 5.5; a calculator for Units 4 (Optimization) and 5 (Curve
 * Sketching). Units not listed (vectors) have no stated policy yet, so they add no line. The lines
 * speak of "your class", the student's own (never "the class", which they can't place).
 */
const NO_CALCULATOR_UNITS: ReadonlySet<number> = new Set([1, 2, 3, 5.5])
const CALCULATOR_UNITS: ReadonlySet<number> = new Set([4, 5])

const unitList = (units: readonly number[]) => {
  const names = units.map((n) => `Unit ${n}`)
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** The calculator line for a test or exam over these units, or null when the class has no stated policy for them. */
export function calculatorRule(unitNumbers: readonly number[], noun: 'test' | 'exam'): string | null {
  const known = unitNumbers.filter((n) => NO_CALCULATOR_UNITS.has(n) || CALCULATOR_UNITS.has(n))
  if (known.length === 0) return null
  const allowed = known.filter((n) => CALCULATOR_UNITS.has(n))
  if (allowed.length === 0) return noun === 'exam' && known.length > 1 ? 'No calculator, as on your class’s tests for these units.' : 'No calculator, as on your class’s test for this unit.'
  if (allowed.length === known.length) return 'Calculator allowed, as on your class’s tests.'
  return `Calculator allowed only on the ${unitList(allowed)} part${allowed.length === 1 ? '' : 's'}; none on the others.`
}

/** The exam's conventions (Ontario exam style), with the calculator line for the units it covers. */
export function examConventions(unitNumbers: readonly number[]): string[] {
  const calc = calculatorRule(unitNumbers, 'exam')
  return [
    ...(calc ? [calc] : []),
    'Work on paper, then type your final answer.',
    // the answer rule (exact, or rounded where a question says so) is in the start screen's facts row: instructionsFor
    'One sitting: there is no pause.',
  ]
}

/** "Covers the 3 lessons that are recorded" / "Covers all 4 lessons in this unit". */
export function coverageHeading(ready: number, total: number, where: 'unit' | 'course'): string {
  if (ready >= total) return ready === 1 ? `Covers the 1 lesson in this ${where}` : `Covers all ${ready} lessons in this ${where}`
  return ready === 1 ? 'Covers the 1 lesson that’s recorded so far' : `Covers the ${ready} lessons that are recorded so far`
}

/**
 * A note when the derived limit differs from the target (coverage beats the clock).
 * `onePerSkill`: the engine put one question on each part of each lesson and nothing extra, so
 * covering the lessons alone set the length (the note says so in terms of lessons).
 * Durations read as the start screen's facts do ("2 h 15 min", from formatDuration).
 */
export function timeNote(minutes: number, target: number, noun: 'test' | 'exam', partial: boolean, onePerSkill: boolean): string | null {
  const time = (m: number) => keepTogether(formatDuration(m))
  if (minutes >= target + 5 && onePerSkill) return `This ${noun} runs ${time(minutes)} instead of the usual ${time(target)} so that it covers every part of each lesson.`
  if (minutes <= target - 5 && partial) return `Shorter than the usual ${time(target)} because only some lessons are recorded so far.`
  return null
}

/**
 * "1 h 30 min" with no-break spaces inside each number and unit, so a narrow label column breaks
 * between them only. One copy, the homepage rows' (home/testRows.ts, tested there), so the start
 * screens and the homepage always format a time the same way.
 */
export { keepTogether }

/** "Unit 1 test · practice version" with a no-break space before each " · ", so a wrapped label never starts a line with the dot. */
export function keepSeparator(text: string): string {
  return text.replace(/ · /g, ' · ')
}

export function shortDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}
