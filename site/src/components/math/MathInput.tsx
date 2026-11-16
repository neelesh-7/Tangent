import { useEffect, useId, useRef, useState } from 'react'
import type { MathfieldElement } from 'mathlive'
import { Tex } from './MathText'
import { getLoadedMathLive, isTouchDevice, loadMathLive } from './mathlive'
import './math-input.css'

export type MathInputSize = 'sm' | 'md' | 'lg'
export type MathInputStatus = 'correct' | 'wrong'

export interface MathInputProps {
  /** current value as LaTeX */
  value: string
  onChange: (latex: string) => void
  /** Enter on the physical keyboard or the return key on the on-screen keyboard */
  onSubmit?: () => void
  ariaLabel: string
  /** plain-text placeholder shown while empty */
  placeholder?: string
  /** locks the field (read-only, still selectable) */
  disabled?: boolean
  /** LaTeX shown before the field, e.g. "f'(x) =" */
  prefixLatex?: string
  /** plain text shown after the field, e.g. a unit */
  suffix?: string
  size?: MathInputSize
  /** colours the field after checking */
  status?: MathInputStatus
  /** focus on mount (ignored on touch devices so the keyboard doesn't cover the question) */
  autoFocus?: boolean
  id?: string
  /** id(s) of elements describing the field (helper text, errors) */
  describedBy?: string
  className?: string
}

/** Escapes plain text for use inside \text{...}. */
function textToLatex(text: string): string {
  return `\\text{${text.replace(/[\\{}$&#^_%~]/g, (c) => `\\${c}`)}}`
}

/**
 * React wrapper around MathLive's <math-field>. MathLive is loaded lazily on
 * first mount; until then a same-sized placeholder keeps the layout stable.
 * If the library fails to load, a plain text input is used instead (the
 * engine still understands typed answers like 3/4 or x^2).
 */
export function MathInput({
  value,
  onChange,
  onSubmit,
  ariaLabel,
  placeholder,
  disabled = false,
  prefixLatex,
  suffix,
  size = 'md',
  status,
  autoFocus,
  id,
  describedBy,
  className,
}: MathInputProps) {
  const [ready, setReady] = useState(() => getLoadedMathLive() !== null)
  const [failed, setFailed] = useState(false)
  const fieldRef = useRef<MathfieldElement | null>(null)
  const handlers = useRef({ onChange, onSubmit })
  const autoId = useId()
  const fieldId = id ?? `math-input-${autoId}`

  useEffect(() => {
    handlers.current = { onChange, onSubmit }
  })

  useEffect(() => {
    if (ready) return
    let alive = true
    loadMathLive().then(
      () => alive && setReady(true),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [ready])

  // One-time configuration + event wiring once the element exists.
  useEffect(() => {
    const mf = fieldRef.current
    if (!ready || !mf) return
    mf.smartMode = false
    mf.smartFence = true
    // leaves a power after one digit so x^2+1 is easy to type; the checker rereads 3^2x as 3^{2x} when
    // that is the right answer (engine/powerReadings.ts)
    mf.smartSuperscript = true
    mf.mathVirtualKeyboardPolicy = 'auto'
    mf.popoverPolicy = 'off'
    mf.environmentPopoverPolicy = 'off'
    mf.letterShapeStyle = 'tex'
    mf.defaultMode = 'math'

    const onInput = () => handlers.current.onChange(mf.value)
    const onBeforeInput = (ev: InputEvent) => {
      if (ev.inputType !== 'insertLineBreak') return
      ev.preventDefault()
      // MathLive fires `input` asynchronously; flush the latest value before submitting.
      handlers.current.onChange(mf.value)
      handlers.current.onSubmit?.()
    }
    mf.addEventListener('input', onInput)
    mf.addEventListener('beforeinput', onBeforeInput)
    return () => {
      mf.removeEventListener('input', onInput)
      mf.removeEventListener('beforeinput', onBeforeInput)
    }
  }, [ready])

  useEffect(() => {
    const mf = fieldRef.current
    if (!ready || !mf) return
    mf.placeholder = placeholder ? textToLatex(placeholder) : ''
  }, [ready, placeholder])

  useEffect(() => {
    const mf = fieldRef.current
    if (!ready || !mf) return
    mf.readOnly = disabled
    if (disabled && document.activeElement === mf) mf.blur()
  }, [ready, disabled])

  // Controlled value: only push into the field when it differs, so typing never fights the caret.
  useEffect(() => {
    const mf = fieldRef.current
    if (!ready || !mf) return
    if (mf.value !== value) mf.setValue(value, { silenceNotifications: true })
  }, [ready, value])

  useEffect(() => {
    const mf = fieldRef.current
    if (!ready || !mf || !autoFocus || disabled || isTouchDevice()) return
    const raf = requestAnimationFrame(() => mf.focus())
    return () => cancelAnimationFrame(raf)
  }, [ready, autoFocus, disabled])

  const field = failed ? (
    <input
      id={fieldId}
      type="text"
      inputMode="text"
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      className="tg-math-fallback block min-h-12 w-full rounded-xl border-[1.5px] border-field bg-surface px-3 py-2 font-mono text-lg text-ink placeholder:text-faint focus:border-brand-500 focus:outline-none data-[locked=true]:bg-surface-2 data-[status=correct]:border-success data-[status=correct]:bg-success-soft data-[status=wrong]:border-danger data-[status=wrong]:bg-danger-soft"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          onSubmit?.()
        }
      }}
      readOnly={disabled}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      placeholder={placeholder}
      data-locked={disabled ? 'true' : undefined}
      data-status={status}
    />
  ) : ready ? (
    <math-field
      ref={fieldRef}
      id={fieldId}
      className="tg-math-field"
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      aria-readonly={disabled || undefined}
      data-size={size}
      data-status={status}
      data-locked={disabled ? 'true' : undefined}
    />
  ) : (
    <div
      className="flex min-h-12 w-full items-center rounded-xl border-[1.5px] border-field bg-surface px-3 text-faint"
      aria-busy="true"
      aria-label={`${ariaLabel} (loading)`}
      role="status"
    >
      <span className="h-5 w-24 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
    </div>
  )

  return (
    <div className={['flex w-full items-center gap-2', className].filter(Boolean).join(' ')}>
      {prefixLatex && (
        <span className="shrink-0 text-lg text-ink" aria-hidden="true">
          <Tex latex={prefixLatex} />
        </span>
      )}
      <div className="min-w-0 flex-1">{field}</div>
      {suffix && (
        <span className="shrink-0 text-base text-muted" aria-hidden="true">
          {suffix}
        </span>
      )}
    </div>
  )
}
