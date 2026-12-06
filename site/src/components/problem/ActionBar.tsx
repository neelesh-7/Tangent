import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useVirtualKeyboardInset } from '../math/useVirtualKeyboardInset'
import { cx } from '../ui/cx'

/** Below `sm` the bar is pinned (Tailwind's max-sm). */
const PINNED = '(width < 40rem)'
/** Below `md` the tab bar shows (outside focus mode), and the row is held above it. */
const TAB_BAR = '(max-width: 767.98px)'
/**
 * sticky: how far above the screen the end line still counts as passed (px), far more than any page
 * is tall (as the lesson's Up next bar watches its end). The observer's area runs from there down to
 * where the row is held, so the line is inside it whenever it is anywhere above that, and a jump of
 * any length (a fast scrollbar drag, find in page, Home or End with no smooth scrolling) still
 * crosses its edge and is reported. With only the screen as its area, a jump from below the screen
 * to above it in one frame was never reported.
 */
const PASSED_REACH = 1_000_000

/**
 * The Check / Next row. On phones it is pinned to the bottom of the screen (above the tab bar, or
 * above MathLive's on-screen keyboard when it is open), on the page colour with a 1 px line above
 * it; from `sm` up it sits inline under the problem, on the question column's left edge.
 *
 * `sticky` (practice): from `sm` up the row also stays on screen. It sits in its own place under the
 * problem when that is on screen, and otherwise is held at the bottom of the screen, with the line
 * above it, while the content above it runs on (a long worked solution under the feedback), so the
 * button focus moves to after a Check is always on screen (PracticeRunner, feedbackScroll.ts).
 *
 * While pinned it publishes its height as --app-pinned-h (as the lesson's Up next bar does), so the
 * page's scroll padding (index.css) stops keyboard focus and in-page jumps above it instead of under
 * it, and the layout keeps room for it under the footer. While held it publishes it as --app-held-h,
 * which only the scroll padding takes: a held row is still in the page flow, so it needs no room
 * under the footer.
 */
export function ActionBar({ children, className, sticky = false }: { children: ReactNode; className?: string; sticky?: boolean }) {
  const keyboard = useVirtualKeyboardInset()
  const style = { '--tg-bar-bottom': keyboard > 0 ? `${keyboard}px` : 'var(--app-tabbar-h, 0px)' } as CSSProperties
  const barRef = useRef<HTMLDivElement>(null)
  /** sticky: an empty line where the row ends in its own place */
  const endRef = useRef<HTMLDivElement>(null)
  /** sticky, from `sm` up: the row is held at the bottom of the screen (its own place is further down) */
  const [held, setHeld] = useState(false)

  useEffect(() => {
    const end = endRef.current
    const bar = barRef.current
    if (!sticky || !end || !bar || typeof IntersectionObserver === 'undefined') return
    /** the observer watching now (one at a time) */
    const watching: IntersectionObserver[] = []
    const stop = () => {
      for (const io of watching.splice(0)) io.disconnect()
    }
    const watch = () => {
      stop()
      // the screen above where the row is held (--tg-bar-bottom: the on-screen keyboard, or the tab bar
      // below md); on phones the line isn't shown (its box is all zero), so it never counts as below
      const above = parseFloat(getComputedStyle(bar).bottom) || 0
      const io = new IntersectionObserver(
        (entries) => {
          const e = entries[entries.length - 1]
          // held: the line is below where the row is held; anywhere above it (on screen, or passed) it is not
          if (e) setHeld(!e.isIntersecting && e.boundingClientRect.top >= (e.rootBounds?.bottom ?? window.innerHeight - above))
        },
        { rootMargin: `${PASSED_REACH}px 0px ${-above}px 0px` },
      )
      io.observe(end)
      watching.push(io)
    }
    watch()
    // the tab bar comes and goes at md (index.css --app-tabbar-h), and the line at sm: a new observer
    // reports where the line is now (a line that only appears or goes, not crossing, is never reported)
    const media = typeof window.matchMedia === 'function' ? [window.matchMedia(TAB_BAR), window.matchMedia(PINNED)] : []
    for (const q of media) q.addEventListener('change', watch)
    return () => {
      for (const q of media) q.removeEventListener('change', watch)
      stop()
    }
  }, [sticky, keyboard])

  useEffect(() => {
    const bar = barRef.current
    if (!bar || typeof window.matchMedia !== 'function') return
    const root = document.documentElement
    const pinned = window.matchMedia(PINNED)
    const update = () => {
      // pinned (phones): out of the page flow, so the layout keeps room for it under the footer too
      if (pinned.matches) root.style.setProperty('--app-pinned-h', `${bar.offsetHeight}px`)
      else root.style.removeProperty('--app-pinned-h')
      // held (from sm up): still in the page flow, so only the scroll padding takes its height
      if (held && !pinned.matches) root.style.setProperty('--app-held-h', `${bar.offsetHeight}px`)
      else root.style.removeProperty('--app-held-h')
    }
    update()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(bar)
    pinned.addEventListener('change', update)
    return () => {
      ro?.disconnect()
      pinned.removeEventListener('change', update)
      root.style.removeProperty('--app-pinned-h')
      root.style.removeProperty('--app-held-h')
    }
  }, [held])

  return (
    <>
      {/* keeps the last content clear of the pinned bar on phones */}
      <div aria-hidden="true" className="h-24 sm:hidden" />
      <div
        ref={barRef}
        style={style}
        data-print-hide
        data-action-row
        data-held={held || undefined}
        className={cx(
          'fixed inset-x-0 bottom-(--tg-bar-bottom) z-30 border-t border-line bg-canvas/95 px-pad pt-3 backdrop-blur-md',
          'pb-[max(0.75rem,calc(env(safe-area-inset-bottom)_-_var(--app-tabbar-h,0px)))]',
          // sticky: no space under it (a parent's space-y), so the end line marks where it ends; the line above shows while held
          sticky ? cx('mb-0 sm:sticky sm:px-0', !held && 'sm:border-transparent') : 'sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none',
          className,
        )}
      >
        <div className="flex w-full max-w-[48rem] items-center gap-3 max-sm:mx-auto">{children}</div>
      </div>
      {sticky ? <div ref={endRef} aria-hidden="true" className="hidden sm:block" /> : null}
    </>
  )
}
