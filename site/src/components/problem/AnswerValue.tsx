import type { ProblemPart, StudentResponse } from '../../engine/types'
import { answerToLatex, responseToLatex } from '../../engine/api'
import { MathText, Tex } from '../math/MathText'
import { choiceLabel, correctChoiceLabel, isBlankResponse } from './responses'

/** The engine's LaTeX already carries prefixes ("f'(x) =") and units. */
function safe(fn: () => string): string {
  try {
    return fn()
  } catch {
    return ''
  }
}

/** The learner's answer for one part, rendered as math (or the option label for choices). */
export function ResponseValue({ part, response }: { part: ProblemPart; response: StudentResponse | null | undefined }) {
  if (isBlankResponse(response)) return <span className="text-base italic text-muted">No answer</span>
  const label = choiceLabel(part, response)
  if (label !== null) return <MathText source={label} displayStyle />
  const latex = safe(() => responseToLatex(part, response ?? null))
  if (!latex) return <span className="text-base italic text-muted">No answer</span>
  return <Tex latex={`\\displaystyle ${latex}`} />
}

/** The correct answer for one part. */
export function CorrectValue({ part }: { part: ProblemPart }) {
  const label = correctChoiceLabel(part)
  if (label !== null) return <MathText source={label} displayStyle />
  const latex = safe(() => answerToLatex(part))
  if (!latex) return <span className="text-base italic text-muted">See the solution below</span>
  return <Tex latex={`\\displaystyle ${latex}`} />
}
