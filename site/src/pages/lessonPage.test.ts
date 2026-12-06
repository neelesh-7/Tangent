/**
 * The lesson page keeps the tab a visit had open (Notes or Transcript) for that history entry, and
 * builds a tab's body only once the tab is open.
 *
 * The bug: on a lesson, choose Transcript, Start practice, then Back. The scroll position came back
 * (ScrollRestoration, by history entry) but the page opened on Notes, so the learner landed at the
 * transcript's scroll offset inside the notes (simulations, Dec 5). Rendered to static markup in node,
 * with a stand-in sessionStorage.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { findLessonBySlugs, lessonPath } from '../content'
import { LESSON_TAB_KEY, historyEntry, rememberTab, rememberedTab } from './lessonHistory'
import LessonPage from './LessonPage'
import lessonPageSource from './LessonPage.tsx?raw'

// the player needs a browser (fullscreen checks); it is not what these tests are about
vi.mock('../components/video/VideoPlayer', () => ({ VideoPlayer: () => createElement('div', { 'data-player': '' }) }))

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubSession(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial))
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
  })
  return store
}

/** a ready lesson with notes and captions (so both tabs show) */
function lessonWithBothTabs() {
  const loc = findLessonBySlugs('calculus-and-vectors', 'derivatives', 'power-rule')
  if (!loc) throw new Error('power-rule is missing')
  expect(loc.lesson.status).toBe('ready')
  expect(loc.lesson.video?.captions).toBeTruthy()
  expect(loc.lesson.notesDoc?.length ?? 0).toBeGreaterThan(0)
  return loc
}

function renderLesson(pathname: string, key: string): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [{ pathname, key }] },
      createElement(Routes, null, createElement(Route, { path: '/course/:courseSlug/:unitSlug/:lessonSlug', element: createElement(LessonPage) })),
    ),
  )
}

/** The tabs as "Notes*,Transcript" (the selected one starred), and each panel's markup by tab. */
function tabsOf(html: string) {
  const tabs = [...html.matchAll(/<button [^>]*role="tab" aria-selected="(true|false)"[^>]*>([^<]*)/g)].map((m) => `${m[2]}${m[1] === 'true' ? '*' : ''}`)
  const panels = new Map<string, string>()
  for (const m of html.matchAll(/<div id="[^"]*-panel-(notes|transcript)" role="tabpanel"[^>]*>([\s\S]*?)<\/div>(?=<div id="[^"]*-panel-|<\/div><\/div>|$)/g)) {
    panels.set(m[1], m[2])
  }
  return { tabs: tabs.join(','), panels }
}

describe('the open tab is kept per history entry', () => {
  it('names an entry as ScrollRestoration does: its key, or for the entry a visit landed on, its path', () => {
    expect(historyEntry({ key: 'x7f3k2ab', pathname: '/course/a/b/c' })).toBe('x7f3k2ab')
    expect(historyEntry({ key: 'default', pathname: '/course/a/b/c' })).toBe('/course/a/b/c')
    expect(lessonPageSource).toMatch(/const entry = historyEntry\(location\)/)
  })

  it('remembers a tab for an entry and a lesson, the newest choice winning, the most recent 40 entries kept', () => {
    const store = stubSession()
    expect(rememberedTab('k1', 'lesson-a')).toBeNull()
    rememberTab('k1', 'lesson-a', 'transcript')
    expect(rememberedTab('k1', 'lesson-a')).toBe('transcript')
    expect(rememberedTab('k1', 'lesson-b')).toBeNull() // another lesson on that entry: not this one's tab
    expect(rememberedTab('k2', 'lesson-a')).toBeNull() // a new visit (a link, not Back) opens on Notes
    rememberTab('k1', 'lesson-a', 'notes')
    expect(rememberedTab('k1', 'lesson-a')).toBe('notes')
    for (let i = 0; i < 45; i++) rememberTab(`n${i}`, 'lesson-a', 'transcript')
    expect(JSON.parse(store.get(LESSON_TAB_KEY)!)).toHaveLength(40)
    expect(rememberedTab('k1', 'lesson-a')).toBeNull()
    expect(rememberedTab('n44', 'lesson-a')).toBe('transcript')
  })

  it('never throws: no storage, or something unreadable in it, means the default tab', () => {
    vi.stubGlobal('sessionStorage', undefined) // storage off (some private windows, blocked site data)
    expect(rememberedTab('k1', 'lesson-a')).toBeNull()
    expect(() => rememberTab('k1', 'lesson-a', 'transcript')).not.toThrow()
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    })
    expect(rememberedTab('k1', 'lesson-a')).toBeNull()
    expect(() => rememberTab('k1', 'lesson-a', 'transcript')).not.toThrow()
    stubSession({ [LESSON_TAB_KEY]: '{not json' })
    expect(rememberedTab('k1', 'lesson-a')).toBeNull()
    stubSession({ [LESSON_TAB_KEY]: JSON.stringify([{ entry: 'k1', lesson: 'lesson-a', tab: 'quiz' }, null, 7]) })
    expect(rememberedTab('k1', 'lesson-a')).toBeNull()
    rememberTab('k1', 'lesson-a', 'transcript')
    expect(rememberedTab('k1', 'lesson-a')).toBe('transcript')
  })

  it('back from practice, the lesson opens on the Transcript it had open', () => {
    const loc = lessonWithBothTabs()
    const path = lessonPath(loc.lesson.id)
    stubSession({ [LESSON_TAB_KEY]: JSON.stringify([{ entry: 'back1234', lesson: loc.lesson.id, tab: 'transcript' }]) })
    expect(tabsOf(renderLesson(path, 'back1234')).tabs).toBe('Notes,Transcript*') // before: 'Notes*,Transcript'
    // the same lesson opened afresh (a new entry) starts on Notes
    expect(tabsOf(renderLesson(path, 'new56789')).tabs).toBe('Notes*,Transcript')
    // the entry the visit landed on (no key) goes by its path
    stubSession({ [LESSON_TAB_KEY]: JSON.stringify([{ entry: path, lesson: loc.lesson.id, tab: 'transcript' }]) })
    expect(tabsOf(renderLesson(path, 'default')).tabs).toBe('Notes,Transcript*')
  })

  it('saves the open tab for its entry whenever it changes', () => {
    expect(lessonPageSource).toMatch(/useEffect\(\(\) => rememberTab\(entry, lesson\.id, tab\), \[entry, lesson\.id, tab\]\)/)
    expect(lessonPageSource).toMatch(/tab: rememberedTab\(entry, lesson\.id\) \?\? available\[0\] \?\? 'notes',/)
  })

  it('Back or Forward to another entry of the same lesson (the page stays mounted) shows that entry’s tab', () => {
    // a link to the lesson with ?t= is a new entry on the same page: without this, Back kept the tab of
    // the entry being left and saved it over the one being returned to
    expect(lessonPageSource).toMatch(/if \(picked\.entry !== entry\) setPicked\(\{ entry, tab: rememberedTab\(entry, lesson\.id\) \?\? picked\.tab \}\)/)
    expect(lessonPageSource).toMatch(/const chooseTab = \(id: TabId\) => setPicked\(\{ entry, tab: id \}\)/)
  })
})

describe('a tab’s body is built once the tab is open', () => {
  it('the hidden tab’s panel is empty until it is opened; the open one is built', () => {
    const loc = lessonWithBothTabs()
    const path = lessonPath(loc.lesson.id)
    stubSession()
    const onNotes = tabsOf(renderLesson(path, 'k-notes'))
    expect(onNotes.tabs).toBe('Notes*,Transcript')
    expect(onNotes.panels.get('notes')).toContain('Lesson notes')
    expect(onNotes.panels.get('transcript')).toBe('') // before: the transcript (or its skeleton) was built hidden
    stubSession({ [LESSON_TAB_KEY]: JSON.stringify([{ entry: 'k-tr', lesson: loc.lesson.id, tab: 'transcript' }]) })
    const onTranscript = tabsOf(renderLesson(path, 'k-tr'))
    expect(onTranscript.panels.get('transcript')).toContain('Loading the transcript')
    expect(onTranscript.panels.get('notes')).toBe('')
  })

  it('keeps a body once built, so switching tabs keeps a revealed example or the transcript’s place', () => {
    expect(lessonPageSource).toMatch(/const built = \(id: TabId\) => id === activeTab \|\| opened\.includes\(id\)/)
    // every tab that has been the open one stays built, however it became the open one (a click, Back
    // to another entry, the transcript failing to load)
    expect(lessonPageSource).toMatch(/useState<readonly TabId\[\]>\(\(\) => \[activeTab\]\)/)
    expect(lessonPageSource).toMatch(/if \(!opened\.includes\(activeTab\)\) setOpened\(\[\.\.\.opened, activeTab\]\)/)
    expect(lessonPageSource).toMatch(/onChange=\{chooseTab\}/)
  })
})
