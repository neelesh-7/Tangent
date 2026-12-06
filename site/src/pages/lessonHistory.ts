/**
 * The lesson tab (Notes or Transcript) each visit to a lesson had open, by history entry, kept in
 * sessionStorage. Back from practice the lesson opens on that tab again, where the scroll position is
 * restored (AppLayout's ScrollRestoration keeps those the same way, by entry). Simulations on Dec 5
 * found the page opening on Notes at the Transcript's scroll offset.
 */

export type LessonTabId = 'notes' | 'transcript'

const isTabId = (value: unknown): value is LessonTabId => value === 'notes' || value === 'transcript'

/** sessionStorage key: a list of { entry, lesson, tab }, newest last. */
export const LESSON_TAB_KEY = 'tangent.lessonTab.v1'

/** The most recent entries kept. */
const LESSON_TAB_MAX = 40

interface SavedTab {
  entry: string
  lesson: string
  tab: LessonTabId
}

/** A history entry's name, as ScrollRestoration has it in AppLayout (the entry a visit landed on has no key: its path). */
export function historyEntry(location: { key: string; pathname: string }): string {
  return location.key === 'default' ? location.pathname : location.key
}

function savedTabs(): SavedTab[] {
  try {
    const list: unknown = JSON.parse(sessionStorage.getItem(LESSON_TAB_KEY) ?? '[]')
    if (!Array.isArray(list)) return []
    return list.filter((s): s is SavedTab => {
      const saved = s as Partial<SavedTab> | null
      return !!saved && typeof saved.entry === 'string' && typeof saved.lesson === 'string' && isTabId(saved.tab)
    })
  } catch {
    return [] // no storage (a private window, blocked site data) or nothing readable: the default tab
  }
}

/** The tab `entry` had open on this lesson, or null when none was saved. */
export function rememberedTab(entry: string, lessonId: string): LessonTabId | null {
  return savedTabs().find((s) => s.entry === entry && s.lesson === lessonId)?.tab ?? null
}

/** Saves the tab `entry` has open on this lesson. */
export function rememberTab(entry: string, lessonId: string, tab: LessonTabId): void {
  const list = savedTabs().filter((s) => s.entry !== entry)
  list.push({ entry, lesson: lessonId, tab })
  try {
    sessionStorage.setItem(LESSON_TAB_KEY, JSON.stringify(list.slice(-LESSON_TAB_MAX)))
  } catch {
    // storage unavailable: the tab is simply not remembered
  }
}
