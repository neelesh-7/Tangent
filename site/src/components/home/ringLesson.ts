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
