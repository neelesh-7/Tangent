import { useId } from 'react'
import type { ProblemPart, StudentResponse } from '../../engine/types'
import { MathInput, type MathInputStatus } from '../math/MathInput'
import { texToSpeech } from '../math/speech'
import { ChoiceInput } from './ChoiceInput'
import { TupleInput } from './TupleInput'

export interface AnswerInputProps {
  part: ProblemPart
  response: StudentResponse | null | undefined
  onChange: (response: StudentResponse | null) => void
  onSubmit?: () => void
  /** inputs are read-only (after checking, or in the results view) */
  locked?: boolean
  /** show right/wrong styling (after checking) */
  status?: MathInputStatus
  /** id of the element holding the part's prompt */
  labelledBy?: string
  /** "part (a)" etc. for aria labels */
  context: string
  autoFocus?: boolean
}

/**
 * The maths beside the box ("f'(x) =") is hidden from screen readers, so the box's label says it in
 * words, as the choices are read: " for d squared y over dx squared equals".
 */
const forPrefix = (prefixLatex: string | undefined): string => (prefixLatex ? ` for ${texToSpeech(prefixLatex).trim()}` : '')

/** The right input for each answer kind. */
export function AnswerInput({ part, response, onChange, onSubmit, locked, status, labelledBy, context, autoFocus }: AnswerInputProps) {
  const helperId = useId()
  const a = part.answer

  switch (a.kind) {
    case 'choice':
      return (
        <ChoiceInput
          answer={a}
          response={response}
          onChange={onChange}
          onSubmit={onSubmit}
          locked={locked}
          revealed={status !== undefined}
          labelledBy={labelledBy}
        />
      )
    case 'tuple':
      return (
        <TupleInput
          answer={a}
          response={response}
          onChange={onChange}
          onSubmit={onSubmit}
          locked={locked}
          status={status}
          context={context}
          autoFocus={autoFocus}
        />
      )
    case 'set':
      return (
        <div className="space-y-1.5">
          <MathInput
            value={response?.kind === 'set' ? response.latex : ''}
            onChange={(latex) => onChange({ kind: 'set', latex })}
            onSubmit={onSubmit}
            prefixLatex={a.prefixLatex}
            placeholder="e.g. 2, −3"
            disabled={locked}
            status={status}
            size="lg"
            autoFocus={autoFocus}
            describedBy={helperId}
            ariaLabel={`Answer${forPrefix(a.prefixLatex)}, ${context}. Separate values with commas.`}
          />
          <p id={helperId} className="text-body text-muted">
            Separate values with commas{a.values.length > 1 ? ` (${a.values.length} values)` : ''}.
          </p>
        </div>
      )
    case 'expression':
      return (
        <MathInput
          value={response?.kind === 'expression' ? response.latex : ''}
          onChange={(latex) => onChange({ kind: 'expression', latex })}
          onSubmit={onSubmit}
          prefixLatex={a.prefixLatex}
          placeholder={a.prefixLatex ? undefined : 'Answer'}
          disabled={locked}
          status={status}
          size="lg"
          autoFocus={autoFocus}
          ariaLabel={`Answer${forPrefix(a.prefixLatex)}, ${context}`}
        />
      )
    case 'numeric':
      return (
        <MathInput
          value={response?.kind === 'numeric' ? response.latex : ''}
          onChange={(latex) => onChange({ kind: 'numeric', latex })}
          onSubmit={onSubmit}
          suffix={a.unit}
          placeholder="Answer"
          disabled={locked}
          status={status}
          size="lg"
          autoFocus={autoFocus}
          ariaLabel={`Answer${a.unit ? ` in ${a.unit}` : ''}, ${context}`}
        />
      )
  }
}
