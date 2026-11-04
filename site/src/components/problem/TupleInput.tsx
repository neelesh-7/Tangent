import { Fragment } from 'react'
import type { StudentResponse, TupleAnswer } from '../../engine/types'
import { MathInput, type MathInputStatus } from '../math/MathInput'
import { MathText, Tex } from '../math/MathText'

export interface TupleInputProps {
  answer: TupleAnswer
  response: StudentResponse | null | undefined
  onChange: (response: StudentResponse) => void
  onSubmit?: () => void
  locked?: boolean
  status?: MathInputStatus
  /** e.g. "part (a)" for the aria labels */
  context: string
  autoFocus?: boolean
}

/** Short labels like "x" read best as math; longer ones as text. */
function SlotLabel({ label }: { label: string }) {
  return /^[A-Za-z]$|\\|[_^]/.test(label) ? <Tex latex={label} /> : <MathText source={label} />
}

/** A point (a, b) or vector [a, b, c]: one labelled box per value. */
export function TupleInput({ answer, response, onChange, onSubmit, locked, status, context, autoFocus }: TupleInputProps) {
  const n = answer.values.length
  const values = response?.kind === 'tuple' ? response.latex : Array.from({ length: n }, () => '')
  const [open, close] = answer.style === 'vector' ? ['[', ']'] : ['(', ')']
  const what = answer.style === 'vector' ? 'component' : 'coordinate'

  const setSlot = (i: number, latex: string) => {
    const next = Array.from({ length: n }, (_, j) => (j === i ? latex : (values[j] ?? '')))
    onChange({ kind: 'tuple', latex: next })
  }

  return (
    <div role="group" aria-label={`${answer.style === 'vector' ? 'Vector' : 'Point'} with ${n} values, ${context}`} className="flex items-end gap-1.5">
      <span aria-hidden="true" className="pb-1.5 font-serif text-4xl leading-none text-muted">
        {open}
      </span>
      {Array.from({ length: n }, (_, i) => {
        const label = answer.labels?.[i]
        return (
          <Fragment key={i}>
            {i > 0 ? (
              <span aria-hidden="true" className="pb-3 text-2xl leading-none text-muted">
                ,
              </span>
            ) : null}
            <div className="min-w-0 flex-1">
              {label ? (
                <span className="mb-1 block text-center text-sm font-semibold text-muted" aria-hidden="true">
                  <SlotLabel label={label} />
                </span>
              ) : null}
              <MathInput
                size="sm"
                value={values[i] ?? ''}
                onChange={(latex) => setSlot(i, latex)}
                onSubmit={onSubmit}
                disabled={locked}
                status={status}
                autoFocus={autoFocus && i === 0}
                ariaLabel={`${label ? `${label} ` : ''}${what} ${i + 1} of ${n}, ${context}`}
              />
            </div>
          </Fragment>
        )
      })}
      <span aria-hidden="true" className="pb-1.5 font-serif text-4xl leading-none text-muted">
        {close}
      </span>
    </div>
  )
}
