/**
 * "Up next" under the lesson video: the one recommended step from `nextStep`
 * (WP3), with a single button. On phones, once the bar has scrolled off the
 * top of the screen it pins itself to the bottom (above the tab bar) so the
 * next step stays one tap away while reading the notes. It unpins when the
 * end of the lesson is in view or scrolled past (so it never sits over the
 * footer), while the on-screen keyboard is likely open
 * (a text field has focus), and on short screens (a phone on its side, or
 * zoomed in) where the header and tab bar already take much of the height.
 * While pinned it publishes its height as --app-pinned-h, so the page keeps
 * room for it and focused controls never hide behind it.
 */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { NextStep } from '../../lib/nextStep'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { ArrowRightIcon, BookIcon, GraduationIcon, PencilIcon, PlayIcon, StopwatchIcon } from '../ui/Icon'
import { useMediaQuery } from '../ui/useMediaQuery'

export interface UpNextBarProps {
  step: NextStep
  /** "Watch" / "Resume" for this lesson's own video: play it here instead of navigating */
  onWatch?: () => void
  /** an element at the end of the lesson; the pinned bar steps aside once it is visible */
  endRef?: RefObject<HTMLElement | null>
  className?: string
}

/** Up next is only ever a video, practice, a lesson, a unit test or the exam. */
const ICONS: Record<NextStep['kind'], ReactNode> = {
  video: <PlayIcon size={18} />,
  practice: <PencilIcon size={20} />,
  'unit-test': <StopwatchIcon size={20} />,
  exam: <GraduationIcon size={20} />,
  lesson: <BookIcon size={20} />,
}

function isTextField(el: Element | null): boolean {
  if (!el) return false
  if (el instanceof HTMLTextAreaElement) return true
  if (el instanceof HTMLInputElement) return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'file', 'color'].includes(el.type)
  return el instanceof HTMLElement && el.isContentEditable
}

/** True while a text field has focus (the on-screen keyboard is probably up). */
function useTyping(): boolean {
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    let timer = 0
    const update = () => setTyping(isTextField(document.activeElement))
    // on focusout the next element isn't focused yet: look once the move is done
    const later = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(update, 0)
    }
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', later)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', later)
    }
  }, [])
  return typing
}

export function UpNextBar({ step, onWatch, endRef, className }: UpNextBarProps) {
  const phone = useMediaQuery('(max-width: 767.98px)')
  const short = useMediaQuery('(max-height: 499.98px)')
  const slotRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLElement>(null)
  const [above, setAbove] = useState(false)
  const [endVisible, setEndVisible] = useState(false)
  const [height, setHeight] = useState(0)
  const typing = useTyping()

  // Has the bar's own spot scrolled off the top of the screen?
  useEffect(() => {
    const slot = slotRef.current
    if (!slot || !phone || typeof IntersectionObserver === 'undefined') {
      setAbove(false)
      return
    }
    const io = new IntersectionObserver(([e]) => setAbove(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 })
    io.observe(slot)
    return () => io.disconnect()
  }, [phone])

  // Is the end of the lesson on screen, or above it (the footer is in view)? The root reaches far
  // above the screen, so "above" counts as in view and a jump back up past it still reports a change.
  useEffect(() => {
    const end = endRef?.current
    if (!end || !phone || typeof IntersectionObserver === 'undefined') {
      setEndVisible(false)
      return
    }
    const io = new IntersectionObserver(([e]) => setEndVisible(e.isIntersecting), { threshold: 0, rootMargin: '1000000px 0px 0px 0px' })
    io.observe(end)
    return () => io.disconnect()
  }, [phone, endRef])

  const pinned = phone && !short && above && !endVisible && !typing

  // keep the bar's place in the page while it is pinned, so nothing jumps: remember its inline height
  const pinnedRef = useRef(pinned)
  useLayoutEffect(() => {
    pinnedRef.current = pinned
  }, [pinned])
  useEffect(() => {
    const bar = barRef.current
    if (!bar || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (!pinnedRef.current) setHeight(bar.offsetHeight)
    })
    ro.observe(bar)
    return () => ro.disconnect()
  }, [])

  // while pinned, tell the layout how much room to keep at the bottom (scroll padding, page padding)
  useEffect(() => {
    if (!pinned) return
    const root = document.documentElement
    const set = () => root.style.setProperty('--app-pinned-h', `${barRef.current?.offsetHeight ?? 0}px`)
    set()
    const bar = barRef.current
    const ro = bar && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(set) : null
    if (bar) ro?.observe(bar)
    return () => {
      ro?.disconnect()
      root.style.removeProperty('--app-pinned-h')
    }
  }, [pinned])

  const label = step.short ?? step.label
  const action = step.action ?? 'Go'
  const playHere = step.kind === 'video' && onWatch !== undefined

  return (
    <div ref={slotRef} style={pinned && height ? { height } : undefined} className={className}>
      <section
        ref={barRef}
        aria-label="Up next"
        data-print-hide
        className={cx(
          // in the page: a flat panel like the home page's Up next card (a line, no shadow); pinned: a
          // bar on the page's side padding, above the phone's tab bar
          pinned
            ? 'fixed inset-x-0 bottom-(--app-tabbar-h) z-30 animate-sheet-up border-t border-line bg-surface/95 px-pad py-2.5 shadow-pop backdrop-blur-md'
            : 'rounded-card border border-line bg-surface p-3.5 sm:p-5',
        )}
      >
        {/* The icon, then the text and the button. The text keeps at least 8rem (and never less than
            its widest fact, "aim for 70% on a new set"): where the button does not fit beside that,
            it moves under the text instead of squeezing it (the in-page panel under about 415 px).
            The pinned bar stays one row: under 23rem it drops the icon, which is only decoration. */}
        <div className={cx('flex w-full', pinned ? 'items-center gap-3' : 'items-start gap-3 sm:gap-4')}>
          <span
            aria-hidden="true"
            className={cx('grid shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-ink', pinned ? 'size-10 max-[23rem]:hidden' : 'size-10 sm:size-11')}
          >
            {ICONS[step.kind]}
          </span>
          <div className={cx('flex min-w-0 flex-1 flex-wrap items-center gap-y-3', pinned ? 'gap-x-3' : 'gap-x-3 sm:gap-x-4')}>
            <div className="min-w-min grow basis-32">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">Up next</p>
              {/* in the page the step's name is a row title (the medium size, like the review card's title
                  under it); the pinned bar keeps it small */}
              <p className={cx('text-ink', pinned ? 'font-medium leading-snug' : 'mt-1 text-medium')}>{label}</p>
              {/* the facts wrap between " · " parts instead of being cut off ("8 questions · ~2…" at 320 px) */}
              {step.meta ? (
                <p className={cx('text-muted', pinned ? 'text-xs' : 'mt-1 text-sm sm:text-body')}>
                  {step.meta.split(' · ').map((part, i) => (
                    <Fragment key={i}>
                      {i > 0 ? ' · ' : null}
                      <span className="whitespace-nowrap">{part}</span>
                    </Fragment>
                  ))}
                </p>
              ) : null}
            </div>
            {playHere ? (
              <Button size={pinned ? 'sm' : 'md'} onClick={onWatch} leading={<PlayIcon size={14} />} className="shrink-0">
                {action}
              </Button>
            ) : (
              <Button size={pinned ? 'sm' : 'md'} to={step.href} trailing={<ArrowRightIcon size={16} />} className="shrink-0">
                {action}
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
