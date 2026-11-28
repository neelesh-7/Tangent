/**
 * Which lesson row in the units list is active, so its card opens in the ring's array beside the
 * list (UnitsOverview): the card under the mouse in the array, else the row under the mouse, else
 * the row with keyboard focus, else the row the scroll has reached. The ring is told through
 * useFocusLesson; the list marks the row (data-active) so the two always agree.
 *
 * The scroll takes each unit in turn (trackRow): the unit's block is held below the header (sticky,
 * units.css) while its track scrolls by, and its lessons take turns, one stretch of scroll each
 * (about 170 px at 900 px tall); then the block moves on and, half way to the next unit's hold, the
 * next unit's first lesson takes over. The first lesson waits for its row to reach the reading line;
 * the last stays active until its row has left the reading band at the top.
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
 * scrolling hands the choice back to the scroll until the mouse moves again. A card hovered in the
 * array (the engine reports it, after a real move too) counts the same way, first. A hovered row
 * stays hovered while the mouse goes right of the list towards its card (hoverAfterMove), so the
 * card stays open to be clicked; moving off the rows anywhere else hands back to the scroll.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { useFocusLesson, usePointedLesson } from '../stage'

/** The reading line, as a share of the viewport's height from the top: the first lesson takes its turn once its row reaches it. */
export const READING_LINE = 0.45

/** The band of the viewport (shares of its height) the last lesson's row must still be in to keep its turn. */
export const READING_BAND = { top: 0.12, bottom: 0.88 } as const

export interface RowBox {
  id: string
  top: number
  bottom: number
}

/** One unit's track in the list: its block is held while the track scrolls by (px from the viewport's top). */
export interface UnitTrack {
  /** the track's top and bottom */
  top: number
  bottom: number
  /** where the block is held: its top while held */
  hold: number
  /** the block's height */
  block: number
  /** its lesson rows as they are on screen now, in order */
  rows: RowBox[]
}

/** The row the scroll has reached, and whether the list has scrolled past its last row. */
export interface ScrollTurn {
  id: string | null
  past: boolean
}

const middle = (r: RowBox) => (r.top + r.bottom) / 2

/** How far below the header a unit's block is held (units.css .tg-unit-block: 1.25rem). */
const HOLD_BELOW_HEADER = 20

/**
 * The lesson the scroll makes active (`line`: the reading line, `bandTop`: the reading band's top,
 * px from the viewport's top): while a unit's block is held, its lessons in turn, an equal share of
 * the held stretch each; between two units, the last lesson of the one leaving until the block of
 * the one arriving is half way to its hold, then that one's first. Before the first unit is held,
 * its first lesson once its row reaches the reading line; after the last unit, its last lesson
 * until its row leaves the reading band or reaches the header (then none, and `past`).
 */
export function trackRow(tracks: readonly UnitTrack[], line: number, bandTop: number): ScrollTurn {
  for (let u = 0; u < tracks.length; u++) {
    const t = tracks[u]
    const n = t.rows.length
    if (n === 0) continue
    const span = Math.max(0, t.bottom - t.top - t.block)
    const into = t.hold - t.top
    if (into < 0) {
      // not held yet: a later unit only gets here once the one before has handed over
      if (u > 0 || middle(t.rows[0]) <= line) return { id: t.rows[0].id, past: false }
      return { id: null, past: false }
    }
    if (into < span) return { id: t.rows[Math.min(n - 1, Math.floor((into / span) * n))].id, past: false }
    let next: UnitTrack | undefined
    for (let v = u + 1; v < tracks.length && !next; v++) if (tracks[v].rows.length > 0) next = tracks[v]
    if (next) {
      // how far this block has gone up since its hold ended, and how far the next still has to come up to its own
      const gone = t.hold + t.block - t.bottom
      if (next.top - next.hold > gone) return { id: t.rows[n - 1].id, past: false }
      continue
    }
    // (and, on a short screen, where the band's top is under the header, until it reaches the
    // header: the hold is 1.25rem below it, units.css)
    const last = t.rows[n - 1]
    return middle(last) >= bandTop && last.top >= t.hold - HOLD_BELOW_HEADER ? { id: last.id, past: false } : { id: null, past: true }
  }
  return { id: null, past: false }
}

/** What decides the active row: the card hovered in the array, the hovered row (both set only by a real mouse move), the focused row, the scroll's row. */
export interface ActiveSources {
  /** the card under the mouse in the array (the engine reports it) */
  pointed?: string | null
  hovered: string | null
  focused: string | null
  scrolled: string | null
  /** the list has scrolled past its last row */
  past?: boolean
}

/**
 * The row the array centres on: the card hovered in the array, then the hovered row, then focus,
 * then the scroll; past the list's last row, the one it centred on before (`previous`), so the
 * array stays where the last row left it.
 */
export function centreRow(sources: ActiveSources, previous: string | null = null): string | null {
  return sources.pointed ?? sources.hovered ?? sources.focused ?? sources.scrolled ?? (sources.past ? previous : null)
}

/** The active row (marked, its card open): as centreRow says, none while the section does not hold the ring. */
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

/**
 * The hovered row after the mouse moves to `x` (px from the viewport's left) over `row` (the lesson
 * row under it, or null): that row; off the rows, the row hovered before while the mouse is right of
 * the list (`listRight`), on its way to that row's card open in the array beside it, so the card
 * stays open to be clicked; anywhere else, none (the scroll's row again).
 */
export function hoverAfterMove(row: string | null, hovered: string | null, x: number, listRight: number): string | null {
  if (row !== null) return row
  return hovered !== null && x > listRight ? hovered : null
}

/** The lesson row (data-lesson-row="<lesson id>") an event happened in, if any. */
function rowOf(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const row = target.closest<HTMLElement>('[data-lesson-row]')
  return row?.dataset.lessonRow || null
}

/** Each unit's track as it is on screen now (data-unit-track, its held block data-unit-block, its rows data-lesson-row). */
function measureTracks(list: HTMLElement): UnitTrack[] {
  const tracks: UnitTrack[] = []
  for (const track of list.querySelectorAll<HTMLElement>('[data-unit-track]')) {
    const block = track.querySelector<HTMLElement>('[data-unit-block]')
    if (!block) continue
    const r = track.getBoundingClientRect()
    const b = block.getBoundingClientRect()
    const rows: RowBox[] = []
    for (const el of block.querySelectorAll<HTMLElement>('[data-lesson-row]')) {
      const id = el.dataset.lessonRow
      if (!id) continue
      const box = el.getBoundingClientRect()
      rows.push({ id, top: box.top, bottom: box.bottom })
    }
    tracks.push({ top: r.top, bottom: r.bottom, hold: parseFloat(getComputedStyle(block).top) || 0, block: b.height, rows })
  }
  return tracks
}

/**
 * The active lesson of the list in `listRef` (unit tracks data-unit-track, rows data-lesson-row
 * with their lesson's id), kept in step with the ring: a card hovered in the array, a row hovered
 * (a mouse that moved), keyboard focus, then the scroll; none while `holds` is false (the
 * section's setting does not hold the ring by itself). It also tells each held block its height
 * (--tg-block-h), so a block taller than the room below the header is held higher (units.css).
 */
export function useActiveLesson(listRef: RefObject<HTMLElement | null>, holds = true): string | null {
  const focusLesson = useFocusLesson()
  const pointed = usePointedLesson()
  const [active, setActive] = useState<string | null>(null)
  // `holds` and `pointed` change as the page scrolls and the mouse moves: they re-apply the sources, they do not reset them
  const holdsRef = useRef(holds)
  const pointedRef = useRef(pointed)
  const applyRef = useRef<() => void>(() => {})

  useEffect(() => {
    holdsRef.current = holds
    pointedRef.current = pointed
    applyRef.current()
  }, [holds, pointed])

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    // what each source says, and what the list and the ring show now
    const sources: ActiveSources = { pointed: null, hovered: null, focused: null, scrolled: null, past: false }
    const at = { current: null as string | null, centre: null as string | null, raf: 0 }
    const seen: PointerSeen = { x: NaN, y: NaN }

    const apply = () => {
      sources.pointed = pointedRef.current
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
      const turn = trackRow(measureTracks(list), vh * READING_LINE, vh * READING_BAND.top)
      sources.scrolled = turn.id
      sources.past = turn.past
      apply()
    }
    const schedule = () => {
      if (!at.raf) at.raf = requestAnimationFrame(measure)
    }
    // each held block's height, for its hold (units.css)
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement
        el.style.setProperty('--tg-block-h', `${Math.ceil(el.offsetHeight)}px`)
      }
      schedule()
    })
    for (const block of list.querySelectorAll<HTMLElement>('[data-unit-block]')) sizes?.observe(block)

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !realMove(seen, e.clientX, e.clientY)) return
      const under = e.target instanceof Node && list.contains(e.target) ? rowOf(e.target) : null
      const row = hoverAfterMove(under, sources.hovered, e.clientX, under === null && sources.hovered !== null ? list.getBoundingClientRect().right : 0)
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
      // the page moved under the mouse: the scroll leads until the mouse moves again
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
      sizes?.disconnect()
      cancelAnimationFrame(at.raf)
      applyRef.current = () => {}
      if (at.centre !== null) focusLesson(null)
    }
  }, [listRef, focusLesson])

  return active
}
