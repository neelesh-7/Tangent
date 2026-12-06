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
 * When a key that moves focus between controls last went down: Tab (either way), or Enter in an
 * answer box (ProblemCard moves on to the next part's box). Not Enter on a button: "Next question"
 * brings a new question into view itself, and its box takes focus on the way.
 */
let focusKeyAt = Number.NEGATIVE_INFINITY
let watchingKeys = false
function watchFocusKeys() {
  if (watchingKeys || typeof document === 'undefined') return
  watchingKeys = true
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab' || (e.key === 'Enter' && e.composedPath().some((n) => n instanceof Element && n.matches('math-field, input, textarea')))) {
        focusKeyAt = performance.now()
      }
    },
    true,
  )
}

/**
 * Brings a box into view the way MathLive does by default (nearest edge, then clear of its own
 * on-screen keyboard), honouring the page's scroll padding and the box's scroll margin, so it stops
 * clear of the header and of pinned bars. With the on-screen keyboard open, the Check row rides on
 * top of it (ActionBar: pinned on phones, held from sm up), so the box goes above both.
 */
function revealField(mf: MathfieldElement) {
  mf.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  // the keyboard stays in its default place, the body (MathLive checks that too)
  const kbd = window.mathVirtualKeyboard
  if (kbd?.visible) {
    const root = getComputedStyle(document.documentElement)
    const row = (parseFloat(root.getPropertyValue('--app-pinned-h')) || 0) + (parseFloat(root.getPropertyValue('--app-held-h')) || 0)
    const overlap = mf.getBoundingClientRect().bottom - (kbd.boundingRect.top - row)
    if (overlap > 0) document.scrollingElement?.scrollBy(0, overlap + 8)
  }
}

/**
 * React wrapper around MathLive's <math-field>. MathLive is loaded lazily on
 * first mount; until then a same-sized placeholder keeps the layout stable
 * (.tg-math-standin: the field's height at each size, math-input.css).
 * If the library fails to load, a plain text input is used instead (the
 * engine still understands typed answers like 3/4 or x^2), the same height.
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

  // Keeping the box on screen. MathLive scrolls its box into view after every keystroke, even the Tab
  // that has just moved focus on to the next control (which it then pushed off screen): only while
  // the box still has focus. And the browser never scrolls a box that is tabbed into (focus lands in
  // MathLive's fixed-position keyboard sink), so a box below the fold stayed there: bring it into
  // view when focus arrives from the keyboard (a click lands on a box already in view, and focus
  // coming back with the window must not move the page).
  useEffect(() => {
    const mf = fieldRef.current
    if (!ready || !mf) return
    watchFocusKeys()
    mf.onScrollIntoView = () => {
      if (mf.hasFocus()) revealField(mf)
    }
    const onFocusIn = () => {
      if (performance.now() - focusKeyAt < 500) revealField(mf)
    }
    // the on-screen keyboard opening (or changing size) under the box that has focus; it slides up,
    // so look again once it is in place (300 ms, as MathLive does for its own toggle button)
    const settle = { timer: 0 }
    const onKeyboard = () => {
      if (!mf.hasFocus()) return
      revealField(mf)
      window.clearTimeout(settle.timer)
      settle.timer = window.setTimeout(() => mf.hasFocus() && revealField(mf), 300)
    }
    const kbd = window.mathVirtualKeyboard
    mf.addEventListener('focusin', onFocusIn)
    kbd?.addEventListener('geometrychange', onKeyboard)
    kbd?.addEventListener('virtual-keyboard-toggle', onKeyboard)
    return () => {
      mf.onScrollIntoView = null
      window.clearTimeout(settle.timer)
      mf.removeEventListener('focusin', onFocusIn)
      kbd?.removeEventListener('geometrychange', onKeyboard)
      kbd?.removeEventListener('virtual-keyboard-toggle', onKeyboard)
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
      // focus: the white border and a 2 px white outline around it (5:1 on the page and the panels);
      // checked: the mark colours (the tick or cross beside the box says which, ProblemCard)
      className="tg-math-fallback tg-math-standin block w-full rounded-xl border-[1.5px] border-field bg-surface px-3 py-2 font-mono text-lg text-ink placeholder:text-faint focus:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-brand-500 data-[locked=true]:bg-surface-2 data-[status=correct]:border-success-mark data-[status=correct]:bg-success-soft data-[status=wrong]:border-danger-mark data-[status=wrong]:bg-danger-soft"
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
      data-size={size}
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
    // the field's own height at this size (math-input.css), so nothing moves when MathLive arrives
    <div
      className="tg-math-standin flex w-full items-center rounded-xl border-[1.5px] border-field bg-surface px-3 text-faint"
      data-size={size}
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
        <span className="shrink-0 text-[clamp(1.125rem,1rem+0.45vw,1.4rem)] text-ink" aria-hidden="true">
          <Tex latex={prefixLatex} />
        </span>
      )}
      <div className="min-w-0 flex-1">{field}</div>
      {suffix && (
        <span className="shrink-0 text-body text-muted" aria-hidden="true">
          {suffix}
        </span>
      )}
    </div>
  )
}
