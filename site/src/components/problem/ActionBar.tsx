import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useVirtualKeyboardInset } from '../math/useVirtualKeyboardInset'
import { cx } from '../ui/cx'

/** Below `sm` the bar is pinned (Tailwind's max-sm). */
const PINNED = '(width < 40rem)'

/**
 * The Check / Next row. On phones it is pinned to the bottom of the screen (above the tab bar, or
 * above MathLive's on-screen keyboard when it is open), on the page colour with a 1 px line above
 * it; from `sm` up it sits inline under the problem, on the question column's left edge.
 *
 * While pinned it publishes its height as --app-pinned-h (as the lesson's Up next bar does), so the
 * page's scroll padding (index.css) stops keyboard focus and in-page jumps above it instead of under
 * it, and the layout keeps room for it under the footer.
 */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  const keyboard = useVirtualKeyboardInset()
  const style = { '--tg-bar-bottom': keyboard > 0 ? `${keyboard}px` : 'var(--app-tabbar-h, 0px)' } as CSSProperties
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const bar = barRef.current
    if (!bar || typeof window.matchMedia !== 'function') return
    const root = document.documentElement
    const pinned = window.matchMedia(PINNED)
    const update = () => {
      if (pinned.matches) root.style.setProperty('--app-pinned-h', `${bar.offsetHeight}px`)
      else root.style.removeProperty('--app-pinned-h')
    }
    update()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(bar)
    pinned.addEventListener('change', update)
    return () => {
      ro?.disconnect()
      pinned.removeEventListener('change', update)
      root.style.removeProperty('--app-pinned-h')
    }
  }, [])

  return (
    <>
      {/* keeps the last content clear of the pinned bar on phones */}
      <div aria-hidden="true" className="h-24 sm:hidden" />
      <div
        ref={barRef}
        style={style}
        data-print-hide
        className={cx(
          'fixed inset-x-0 bottom-(--tg-bar-bottom) z-30 border-t border-line bg-canvas/95 px-pad pt-3 backdrop-blur-md',
          'pb-[max(0.75rem,calc(env(safe-area-inset-bottom)_-_var(--app-tabbar-h,0px)))]',
          'sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none',
          className,
        )}
      >
        <div className="flex w-full max-w-[48rem] items-center gap-3 max-sm:mx-auto">{children}</div>
      </div>
    </>
  )
}
