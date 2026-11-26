import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { cx } from './cx'

export interface TooltipProps {
  content: ReactNode
  /** a single focusable element; it receives aria-describedby */
  children: ReactElement<{ 'aria-describedby'?: string }>
  /** 'right': beside the element, vertically centred (`align` is then ignored) */
  side?: 'top' | 'bottom' | 'right'
  align?: 'center' | 'start' | 'end'
  /** no tooltip for now; the element keeps its place in the tree (and its focus) */
  disabled?: boolean
  className?: string
}

/**
 * Simple hover/focus tooltip. Shows after a short hover delay or immediately
 * on keyboard focus; Esc dismisses it (WCAG 1.4.13). The tooltip text is a
 * description, not a name — icon-only buttons still need an aria-label.
 */
export function Tooltip({ content, children, side = 'top', align = 'center', disabled = false, className }: TooltipProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const show = (delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(true), delay)
  }
  const hide = () => {
    window.clearTimeout(timer.current)
    setOpen(false)
  }

  return (
    <span
      className={cx('relative inline-flex', className)}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') show(350)
      }}
      onPointerLeave={hide}
      onFocus={(e) => {
        if (e.target instanceof HTMLElement && e.target.matches(':focus-visible')) show(0)
      }}
      onBlur={hide}
    >
      {disabled ? children : cloneElement(children, { 'aria-describedby': id })}
      {disabled ? null : (
        <span
          id={id}
          role="tooltip"
          className={cx(
            // a flat white label with the page colour on it (the white pill look), no shadow
            'pointer-events-none absolute z-50 w-max max-w-64 rounded-md bg-ink px-2.5 py-1.5 text-[0.8125rem] font-medium leading-snug text-canvas',
            side === 'top' && 'bottom-full mb-2',
            side === 'bottom' && 'top-full mt-2',
            side === 'right' && 'top-1/2 left-full ml-2 -translate-y-1/2',
            side !== 'right' && align === 'center' && 'left-1/2 -translate-x-1/2',
            side !== 'right' && align === 'start' && 'left-0',
            side !== 'right' && align === 'end' && 'right-0',
            // closed, it takes no room at all: a hidden tooltip near the edge of a phone screen
            // would otherwise make the page scroll sideways (still the button's description)
            open ? 'animate-fade-in' : 'hidden',
          )}
        >
          {content}
        </span>
      )}
    </span>
  )
}
