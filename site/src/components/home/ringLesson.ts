/**
 * Which lesson an element stands for on the 3D ring: the lesson links in the units list carry their
 * lesson id as `data-lesson-id` (UnitsOverview). Returns null for anything else and for `except`
 * (the link the pointer is leaving), so moving the mouse off one lesson hands the ring back to the
 * lesson link that still has keyboard focus instead of sending every card back.
 */
export function lessonIdOf(el: unknown, except?: unknown): string | null {
  if (!el || el === except || typeof el !== 'object' || !('dataset' in el)) return null
  const id = (el as { dataset?: { lessonId?: unknown } }).dataset?.lessonId
  return typeof id === 'string' && id !== '' ? id : null
}

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface RoomRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * The empty space an open unit's lesson list leaves for a lesson's card: right of its longest
 * title, left of its first minutes, over the list's height. Null when the minutes sit under the
 * titles (a narrow screen) or nothing is measured.
 */
export function roomBeside(list: Box, titles: readonly Box[], metas: readonly Box[]): RoomRect | null {
  if (titles.length === 0 || metas.length === 0) return null
  const left = Math.max(...titles.map((t) => t.right))
  const right = Math.min(...metas.map((m) => m.left))
  if (!(right > left) || !(list.bottom > list.top)) return null
  return { left, top: list.top, width: right - left, height: list.bottom - list.top }
}

/**
 * The room beside the open unit's lesson list that `link` sits in (UnitsOverview's
 * `.tg-unit-lessons` list, each title marked `data-lesson-title` and each minutes
 * `data-lesson-meta`), measured now. For useFocusLesson's `room`: the ring measures it every time it
 * places the card.
 */
export function lessonRoom(link: Element): RoomRect | null {
  const list = link.closest('.tg-unit-lessons')
  if (!list) return null
  const shown = (els: NodeListOf<Element>) =>
    [...els].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
  return roomBeside(list.getBoundingClientRect(), shown(list.querySelectorAll('[data-lesson-title]')), shown(list.querySelectorAll('[data-lesson-meta]')))
}
