/**
 * Which lesson row in the units list is active, so its card opens in the ring's array beside the
 * list (UnitsOverview): the row under the mouse, else the row with keyboard focus, else the row
 * nearest the reading line as the list scrolls. The ring is told through useFocusLesson; the list
 * marks the row (data-active) so the two always agree.
 *
 * Only while the units section holds the ring by itself (`holds`, useStageSectionHolds): as soon as
 * the next section starts to blend in (or before the section has blended in), no row is active and
 * the card closes back into the array, so it never swells or lights up under the text. The array
 * still stays centred on that row's card (closed), so it does not slide away as it morphs; and once
 * the list has scrolled past its last row (the Units page, down to the footer) it stays where the
 * last row left it, never sliding back to the first unit.
 *
 * Hover counts only after the mouse really moves: while the page scrolls under a resting mouse the
 * row under it changes by itself (and browsers report that as the pointer going over a new row), so
 * scrolling hands the choice back to the reading line until the mouse moves again.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { useFocusLesson } from '../stage'

/** The reading line, as a share of the viewport's height from the top. */
export const READING_LINE = 0.45

/** Only rows inside this band of the viewport (shares of its height) become active as the list scrolls. */
export const READING_BAND = { top: 0.12, bottom: 0.88 } as const

export interface RowBox {
  id: string
  top: number
  bottom: number
}

/**
 * The row whose middle is nearest the reading line `line` (px from the viewport's top), among the
 * rows whose middle is inside the band; null when none is (the list is not in view).
 */
export function nearestRow(rows: readonly RowBox[], line: number, band: { top: number; bottom: number }): string | null {
  let best: string | null = null
  let bestDistance = Infinity
  for (const row of rows) {
    const middle = (row.top + row.bottom) / 2
    if (middle < band.top || middle > band.bottom || !(row.bottom > row.top)) continue
    const distance = Math.abs(middle - line)
    if (distance < bestDistance) {
      best = row.id
      bestDistance = distance
    }
  }
  return best
}

/** What decides the active row: the hovered row (set only by a real mouse move), the focused row, the reading line's row. */
export interface ActiveSources {
  hovered: string | null
  focused: string | null
  scrolled: string | null
  /** the list has scrolled past its last row (every row above the reading band) */
  past?: boolean
}

/**
 * Whether the list has scrolled past its last row: it has rows and the last one's middle is above
 * the reading band (`bandTop`, px from the viewport's top).
 */
export function pastLastRow(rows: readonly RowBox[], bandTop: number): boolean {
  const last = rows[rows.length - 1]
  return last !== undefined && (last.top + last.bottom) / 2 < bandTop
}

/**
 * The row the array centres on: hover, then focus, then the reading line; past the list's last
 * row, the one it centred on before (`previous`), so the array stays where the last row left it.
 */
export function centreRow(sources: ActiveSources, previous: string | null = null): string | null {
  return sources.hovered ?? sources.focused ?? sources.scrolled ?? (sources.past ? previous : null)
}

/** The active row (marked, its card open): the hovered, focused or reading line's row, none while the section does not hold the ring. */
export function activeRow(sources: ActiveSources, holds: boolean): string | null {
  return holds ? centreRow(sources) : null
}

/**
 * The pointer as the list sees it: a move counts only when the mouse is somewhere new (a move a
 * browser reports after a scroll, at the same place, is the page moving, not the mouse).
 */
export interface PointerSeen {
  x: number
  y: number
}

/** Whether a pointermove at (x, y) is the mouse really moving since `seen`; updates `seen`. */
export function realMove(seen: PointerSeen, x: number, y: number): boolean {
  if (x === seen.x && y === seen.y) return false
  seen.x = x
  seen.y = y
  return true
}

/** The lesson row (data-lesson-row="<lesson id>") an event happened in, if any. */
function rowOf(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const row = target.closest<HTMLElement>('[data-lesson-row]')
  return row?.dataset.lessonRow || null
}

/**
 * The active lesson of the list in `listRef` (rows marked data-lesson-row with their lesson's id),
 * kept in step with the ring: hover (a mouse that moved), then keyboard focus, then the reading
 * line; none while `holds` is false (the section's setting does not hold the ring by itself).
 */
export function useActiveLesson(listRef: RefObject<HTMLElement | null>, holds = true): string | null {
  const focusLesson = useFocusLesson()
  const [active, setActive] = useState<string | null>(null)
  // `holds` changes as the page scrolls: it re-applies the sources, it does not reset them
  const holdsRef = useRef(holds)
  const applyRef = useRef<() => void>(() => {})

  useEffect(() => {
    holdsRef.current = holds
    applyRef.current()
  }, [holds])

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    // what each source says, and what the list and the ring show now
    const sources: ActiveSources = { hovered: null, focused: null, scrolled: null, past: false }
    const at = { current: null as string | null, centre: null as string | null, raf: 0 }
    const seen: PointerSeen = { x: NaN, y: NaN }

    const apply = () => {
      const next = activeRow(sources, holdsRef.current)
      const centre = centreRow(sources, at.centre)
      if (next === at.current && centre === at.centre) return
      at.centre = centre
      if (next !== at.current) {
        at.current = next
        setActive(next)
      }
      focusLesson(centre, next !== null)
    }
    const measure = () => {
      at.raf = 0
      const vh = window.innerHeight
      const rows: RowBox[] = []
      for (const el of list.querySelectorAll<HTMLElement>('[data-lesson-row]')) {
        const id = el.dataset.lessonRow
        if (!id) continue
        const r = el.getBoundingClientRect()
        rows.push({ id, top: r.top, bottom: r.bottom })
      }
      sources.scrolled = nearestRow(rows, vh * READING_LINE, { top: vh * READING_BAND.top, bottom: vh * READING_BAND.bottom })
      sources.past = pastLastRow(rows, vh * READING_BAND.top)
      apply()
    }
    const schedule = () => {
      if (!at.raf) at.raf = requestAnimationFrame(measure)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !realMove(seen, e.clientX, e.clientY)) return
      const row = e.target instanceof Node && list.contains(e.target) ? rowOf(e.target) : null
      if (row === sources.hovered) return
      sources.hovered = row
      apply()
    }
    const onOut = (e: PointerEvent) => {
      // the mouse left the window
      if (e.pointerType !== 'mouse' || e.relatedTarget !== null || sources.hovered === null) return
      sources.hovered = null
      apply()
    }
    const onScroll = () => {
      // the page moved under the mouse: the reading line leads until the mouse moves again
      if (sources.hovered !== null) {
        sources.hovered = null
        apply()
      }
      schedule()
    }
    const onFocusIn = (e: FocusEvent) => {
      sources.focused = rowOf(e.target)
      apply()
    }
    const onFocusOut = (e: FocusEvent) => {
      sources.focused = rowOf(e.relatedTarget)
      apply()
    }
    applyRef.current = apply
    if (document.activeElement && list.contains(document.activeElement)) sources.focused = rowOf(document.activeElement)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerout', onOut, { passive: true })
    list.addEventListener('focusin', onFocusIn)
    list.addEventListener('focusout', onFocusOut)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    schedule()
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerout', onOut)
      list.removeEventListener('focusin', onFocusIn)
      list.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(at.raf)
      applyRef.current = () => {}
      if (at.centre !== null) focusLesson(null)
    }
  }, [listRef, focusLesson])

  return active
}
