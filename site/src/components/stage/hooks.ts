import { useContext, useEffect, useId, type RefObject } from 'react'
import { StageContext } from './context'
import { configKey } from './stageMath'
import type { StageConfig } from './types'

const noop = () => {}

/**
 * The ring's setting for this page while it is mounted; null means no ring on this page. Sections
 * of the page can take over as they scroll into view (useStageSection). Outside a StageProvider
 * this does nothing.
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
 * A section's setting: it becomes the ring's once the section's top passes the bottom of the
 * viewport, until a later section's does (the page default applies above the first section).
 */
export function useStageSection(ref: RefObject<HTMLElement | null>, config: StageConfig): void {
  const registry = useContext(StageContext)
  const id = useId()
  const key = configKey(config)
  useEffect(() => {
    if (!registry) return
    registry.setSection(id, ref, JSON.parse(key) as StageConfig)
    return () => registry.removeSection(id)
  }, [registry, id, ref, key])
}

/**
 * Brings a lesson's card forward from outside the ring, e.g. when a lesson link in the units list
 * gets focus: `onFocus={() => focusLesson(lesson.id)} onBlur={() => focusLesson(null)}`. The card
 * goes to the side of the focused link with the most room, so it never covers the link.
 */
export function useFocusLesson(): (lessonId: string | null) => void {
  const registry = useContext(StageContext)
  return registry ? registry.focusLesson : noop
}
