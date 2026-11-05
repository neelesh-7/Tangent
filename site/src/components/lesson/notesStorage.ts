/**
 * What a learner did inside the written notes, kept on this device only:
 * the option they checked in each inline check, and what they typed in each
 * "pause and think" box. Not synced, never part of mastery or attempts.
 *
 * localStorage key `tangent.notes.v1` →
 *   { [lessonId]: { checks: { [blockId]: choiceId }, ponder: { [blockId]: text } } }
 *
 * Every read and write is wrapped in try/catch (private mode, quota, disabled
 * storage); the notes work the same without it, they just don't remember.
 */

export const NOTES_STORAGE_KEY = 'tangent.notes.v1'
/** longest ponder note kept */
export const PONDER_MAX = 2000

interface LessonNotesState {
  checks?: Record<string, string>
  ponder?: Record<string, string>
}

type NotesState = Record<string, LessonNotesState>

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function readAll(): NotesState {
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) ? (parsed as NotesState) : {}
  } catch {
    return {}
  }
}

function writeAll(state: NotesState): void {
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // storage unavailable or full: the notes just won't remember
  }
}

function readField(lessonId: string, field: 'checks' | 'ponder', blockId: string): string | null {
  const lesson = readAll()[lessonId]
  const map = isRecord(lesson) ? lesson[field] : undefined
  const v = isRecord(map) ? map[blockId] : undefined
  return typeof v === 'string' ? v : null
}

function writeField(lessonId: string, field: 'checks' | 'ponder', blockId: string, value: string | null): void {
  const all = readAll()
  const lesson: LessonNotesState = isRecord(all[lessonId]) ? { ...all[lessonId] } : {}
  const map: Record<string, string> = isRecord(lesson[field]) ? { ...lesson[field] } : {}
  if (value === null || value === '') delete map[blockId]
  else map[blockId] = value
  lesson[field] = map
  all[lessonId] = lesson
  writeAll(all)
}

/** The choice id last checked for this check block, or null. */
export function savedCheck(lessonId: string, blockId: string): string | null {
  return readField(lessonId, 'checks', blockId)
}

/** Remember (or with null, forget) the checked choice. */
export function saveCheck(lessonId: string, blockId: string, choiceId: string | null): void {
  writeField(lessonId, 'checks', blockId, choiceId)
}

/** What the learner typed in this ponder box ('' when nothing). */
export function savedPonder(lessonId: string, blockId: string): string {
  return readField(lessonId, 'ponder', blockId) ?? ''
}

export function savePonder(lessonId: string, blockId: string, text: string): void {
  writeField(lessonId, 'ponder', blockId, text.slice(0, PONDER_MAX))
}
