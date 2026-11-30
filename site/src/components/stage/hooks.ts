import { useCallback, useContext, useEffect, useId, useSyncExternalStore, type RefObject } from 'react'
import { StageContext } from './context'
import { configKey } from './stageMath'
import type { StageSectionOptions } from './store'
import type { Rect, StageConfig } from './types'

const noop = () => {}

/**
 * The ring's setting for this page while it is mounted; null means no ring on this page. Sections
 * of the page blend in as they scroll into view (useStageSection). Outside a StageProvider this
 * does nothing.
 */
export function useStagePage(config: StageConfig | null): void {
  const registry = useContext(StageContext)
  const id = useId()
  const key = configKey(config)
  useEffect(() => {
    if (!registry) return
    registry.setPage(id, key === 'null' ? null : (JSON.parse(key) as StageConfig))
    return () => registry.removePage(id)
  }, [registry, id, key])
}

/**
 * A section's setting: the ring blends into it as the section's top scrolls from the bottom of the
 * viewport to about a third of the way down (TRANSITION in stageMath), and holds it until a later
 * section's blends in (the page default applies above the first section). `options.from` starts
 * the blend elsewhere (its top that far down the viewport), `options.span` makes it take longer.
 */
export function useStageSection(ref: RefObject<HTMLElement | null>, config: StageConfig, options?: StageSectionOptions): void {
  const registry = useContext(StageContext)
  const id = useId()
  const key = configKey(config)
  const from = options?.from
  const span = options?.span
  useEffect(() => {
    if (!registry) return
    registry.setSection(id, ref, JSON.parse(key) as StageConfig, { from, span })
    return () => registry.removeSection(id)
  }, [registry, id, ref, key, from, span])
}

/**
 * Opens a lesson's card in place from outside the ring, e.g. while a lesson row has hover, keyboard
 * focus or sits on the reading line: `focusLesson(lesson.id)`, and `focusLesson(null)` to let it go
 * back. In the units array the card grows and the array slides it to the middle; on a ring the
 * card grows where it is (dimmed like the rest when page text is over it) and the ring turns it
 * into view. It never pops out over the text, and only opens while one section's setting holds
 * the ring. `focusLesson(lesson.id, false)`: the array only centres on it, closed.
 */
export function useFocusLesson(): (lessonId: string | null, open?: boolean) => void {
  const registry = useContext(StageContext)
  return registry ? registry.focusLesson : noop
}

const noWatch = () => () => {}

/**
 * Whether the section in `ref` (registered with useStageSection) holds the ring by itself: its
 * setting fully blended in and the next section's not begun. The units list opens a lesson's card
 * only then, so the card closes as soon as the next section starts to blend in. True outside a
 * StageProvider (static renders, tests).
 */
export function useStageSectionHolds(ref: RefObject<HTMLElement | null>): boolean {
  const registry = useContext(StageContext)
  const subscribe = useCallback((listener: () => void) => (registry ? registry.watchHolds(listener) : noWatch()), [registry])
  return useSyncExternalStore(
    subscribe,
    () => (registry ? registry.holds(ref) : true),
    () => true,
  )
}

const noPoint = () => null

/**
 * The lesson whose card the mouse is over in the units array (after a real move; the engine opens
 * it there), or null: the units list marks its row and keeps it the active lesson while it lasts.
 * Null outside a StageProvider.
 */
export function usePointedLesson(): string | null {
  const registry = useContext(StageContext)
  const subscribe = useCallback((listener: () => void) => (registry ? registry.watchPointed(listener) : noWatch()), [registry])
  return useSyncExternalStore(subscribe, registry ? registry.pointed : noPoint, noPoint)
}

const noBox = () => false

/**
 * The units array's open card on screen, for hover intent in the units list (hoverIntent.ts): call
 * the returned function with a Rect to fill (px, viewport: the card as drawn and where it is
 * growing to); it returns false when the array has no open card, or outside a StageProvider.
 */
export function useOpenCardBox(): (out: Rect) => boolean {
  const registry = useContext(StageContext)
  return registry ? registry.openCardBox : noBox
}
