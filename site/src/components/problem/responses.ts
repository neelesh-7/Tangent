import type { Problem, ProblemPart, ProblemResult, StudentResponse } from '../../engine/types'
import type { Attempt, AttemptPart, SessionMode } from '../../lib/progress/types'
import { answerToLatex, responseToLatex, type ProblemRef } from '../../engine/api'

/** What the learner has entered so far, by part id. `null` = nothing yet. */
export type Responses = Record<string, StudentResponse | null>

/** True when the response has no content at all. */
export function isBlankResponse(response: StudentResponse | null | undefined): boolean {
  if (!response) return true
  switch (response.kind) {
    case 'choice':
      return !response.choiceId
    case 'tuple':
      return response.latex.every((v) => !v.trim())
    default:
      return !response.latex.trim()
  }
}

/** True when every slot of the response is filled in (tuples need every value). */
export function isCompleteResponse(response: StudentResponse | null | undefined): boolean {
  if (!response) return false
  if (response.kind === 'tuple') return response.latex.every((v) => v.trim().length > 0)
  return !isBlankResponse(response)
}

/** Every part has something entered (enables the Check button). */
export function isProblemAnswered(problem: Problem, responses: Responses): boolean {
  return problem.parts.every((p) => isCompleteResponse(responses[p.id]))
}

/** Some part has something entered (quiz navigator "answered" state). */
export function isProblemStarted(problem: Problem, responses: Responses | undefined): boolean {
  if (!responses) return false
  return problem.parts.some((p) => !isBlankResponse(responses[p.id]))
}

/** Blank responses become null so the engine reports them as `blank`. */
export function normaliseResponses(problem: Problem, responses: Responses | undefined): Responses {
  const out: Responses = {}
  for (const part of problem.parts) {
    const r = responses?.[part.id] ?? null
    out[part.id] = isBlankResponse(r) ? null : r
  }
  return out
}

/** Label (markdown) of the chosen option for a choice part, if any. */
export function choiceLabel(part: ProblemPart, response: StudentResponse | null | undefined): string | null {
  if (part.answer.kind !== 'choice' || response?.kind !== 'choice') return null
  return part.answer.choices.find((c) => c.id === response.choiceId)?.label ?? null
}

/** Label (markdown) of the correct option for a choice part. */
export function correctChoiceLabel(part: ProblemPart): string | null {
  if (part.answer.kind !== 'choice') return null
  return part.answer.choices.find((c) => c.correct)?.label ?? null
}

function safeLatex(fn: () => string, fallback: string): string {
  try {
    return fn()
  } catch {
    return fallback
  }
}

/** Per-part detail stored with an attempt (enough for the mistakes log). */
export function buildAttemptParts(problem: Problem, responses: Responses, result: ProblemResult): AttemptPart[] {
  return problem.parts.map((part) => {
    const response = responses[part.id] ?? null
    const pr = result.parts.find((r) => r.partId === part.id)
    // Always LaTeX (choice labels are converted by the engine) so the mistakes log can render it with <Tex>.
    // When the checker reread a power the box cut short or let run on (PartResult.readAs), the log shows
    // that reading, the one the mark and the named mistake are about.
    const shown: StudentResponse | null =
      response && pr?.readAs && response.kind !== 'choice' && response.kind !== 'tuple' ? { ...response, latex: pr.readAs } : response
    const responseLatex = shown === null ? '' : safeLatex(() => responseToLatex(part, shown), rawResponseText(shown))
    return {
      partId: part.id,
      promptSnapshot: part.prompt,
      correct: pr?.correct ?? false,
      response,
      responseLatex,
      correctLatex: safeLatex(() => answerToLatex(part), ''),
      misconceptionId: pr?.misconception?.id,
      misconceptionLabel: pr?.misconception?.label,
      generic: pr?.generic,
    }
  })
}

function rawResponseText(response: StudentResponse): string {
  switch (response.kind) {
    case 'choice':
      return response.choiceId
    case 'tuple':
      return response.latex.join(', ')
    default:
      return response.latex
  }
}

/** Everything recordAttempt needs, built from one checked problem. */
export function buildAttempt(args: {
  problem: Problem
  ref: ProblemRef
  responses: Responses
  result: ProblemResult
  sessionId: string
  mode: SessionMode
  lessonId: string
  timeSec: number
  usedHint?: boolean
}): Omit<Attempt, 'id' | 'ts'> {
  const { problem, ref, responses, result, sessionId, mode, lessonId, timeSec, usedHint } = args
  return {
    sessionId,
    mode,
    lessonId,
    skillId: problem.skillId,
    seed: ref.seed,
    difficulty: ref.difficulty,
    targetMisconception: ref.targetMisconception,
    correct: result.correct,
    timeSec: Math.max(0, Math.round(timeSec)),
    usedHint: usedHint || undefined,
    parts: buildAttemptParts(problem, responses, result),
    stemSnapshot: problem.stem,
  }
}
