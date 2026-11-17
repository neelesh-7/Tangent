/**
 * Every place in a lesson's video that something on the site points at, for replacing the video
 * from the admin dashboard (src/admin/ReplaceVideo.tsx and RetimePanel.tsx): the chapters, the
 * notes examples' "Watch it" times, the Rewatch links of practice problems and the callouts. Also
 * the clock times written in text ("he fixes it at 10:49"), which no re-timing can change.
 *
 * Times are seconds of the lesson FILE's video (the "base" timeline of videoOverride.ts), so pass
 * the lesson as its file writes it (lessonFileOf), not as the course shows it after an override.
 *
 * Rewatch times live in module-private tables of the skills files, so they are found by sampling
 * the skills' problems with generateWith, which returns base times (the engine is never re-timed).
 * A moment the sampling misses is still mapped at runtime, through the chapter anchors.
 */
import { generateWith } from '../engine/generate'
import type { Difficulty, Problem } from '../engine/types'
import { getSkill } from './index'
import { generatedLessons } from './mcv4u/lessons/generated'
import type { Lesson, NotesBlock, VideoCallout, VideoChapter } from './types'

export interface NotesMoment {
  blockId: string
  title: string
  prompt: string
  /** base seconds */
  t: number
}

export interface RewatchMoment {
  /** base seconds */
  t: number
  /** the problems' own labels for this moment ("Example 1: taking f′(x)"), distinct */
  labels: string[]
  /** skills whose problems link here */
  skills: string[]
}

/** Text that names a time of the video in words, so a new video needs a code edit there. */
export interface ClockTime {
  /** where it is, in words: "Callout at 10:23", "Notes: Example 5", "Practice: mcv4u.power-rule.mixed" */
  where: string
  text: string
  /** the times found, e.g. ['10:49'] */
  times: string[]
}

export interface VideoMoments {
  chapters: VideoChapter[]
  notes: NotesMoment[]
  rewatch: RewatchMoment[]
  callouts: VideoCallout[]
  clockTimes: ClockTime[]
}

/** Rewatch sampling: seeds 1 to 12, every difficulty, no target and each misconception. */
export const REWATCH_SEEDS = 12
export const REWATCH_DIFFICULTIES: readonly Difficulty[] = [1, 2, 3]

/** "10:49" and the like; times of day (2:00 pm) are left out. */
const CLOCK_TIME_RE = /\b\d{1,2}:\d{2}\b(?!\s*(?:[ap]\.?m\b|[ap]\.m\.))/gi

/** The clock times in a piece of text ("at 10:49" → ['10:49']). */
export function clockTimesIn(text: string): string[] {
  return [...text.matchAll(CLOCK_TIME_RE)].map((m) => m[0])
}

/** The notes follow the video chapter by chapter, so a new video must keep its chapter count and titles. */
export function notesFollowChapters(lesson: Lesson): boolean {
  return (lesson.notesDoc ?? []).some((b) => b.kind === 'section' && b.chapter !== undefined)
}

const round2 = (t: number) => Math.round(t * 100) / 100

/** m:ss for labels (rounded down like the site's video clock). */
function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Every Rewatch moment of the lesson's skills (the ones its pages show) that points into this lesson's video. */
export function sampleRewatchMoments(lesson: Lesson, seeds = REWATCH_SEEDS): RewatchMoment[] {
  const found = new Map<number, { labels: Set<string>; skills: Set<string> }>()
  for (const skillId of lesson.skills) {
    const skill = getSkill(skillId)
    if (!skill) continue
    for (const difficulty of REWATCH_DIFFICULTIES) {
      for (const target of [undefined, ...skill.misconceptionIds]) {
        for (let seed = 1; seed <= seeds; seed++) {
          let p: Problem
          try {
            p = generateWith(skillId, seed, target ? { difficulty, targetMisconception: target } : { difficulty })
          } catch {
            continue
          }
          const v = p.video
          if (!v || v.lessonId !== lesson.id || !Number.isFinite(v.t)) continue
          const t = round2(v.t)
          const entry = found.get(t) ?? { labels: new Set<string>(), skills: new Set<string>() }
          if (v.label) entry.labels.add(v.label)
          entry.skills.add(skillId)
          found.set(t, entry)
        }
      }
    }
  }
  return [...found.entries()].sort((a, b) => a[0] - b[0]).map(([t, e]) => ({ t, labels: [...e.labels], skills: [...e.skills] }))
}

/** The text of a notes block, for the clock-time check. */
function blockText(b: NotesBlock): string[] {
  switch (b.kind) {
    case 'section':
      return [b.title]
    case 'text':
    case 'remember':
      return [b.md]
    case 'rule':
      return [b.title, b.md]
    case 'example':
      return [b.title, b.prompt, b.answer, ...b.steps.flatMap((s) => [s.math, s.why])]
    case 'check':
      return [b.prompt, ...b.choices.flatMap((c) => [c.label, c.why])]
    case 'ponder':
      return [b.prompt, b.reveal]
  }
}

function problemText(p: Problem): string[] {
  return [p.stem, p.hint ?? '', ...p.parts.flatMap((part) => [part.prompt, ...part.steps.flatMap((s) => [s.text, s.math ?? ''])])]
}

/** Clock times written in the lesson's own text and in its practice problems (one sample per skill and difficulty). */
export function findClockTimes(lesson: Lesson): ClockTime[] {
  const out: ClockTime[] = []
  const seen = new Set<string>()
  const add = (where: string, text: string) => {
    const times = clockTimesIn(text)
    if (times.length === 0 || seen.has(`${where}\n${text}`)) return
    seen.add(`${where}\n${text}`)
    out.push({ where, text, times })
  }
  for (const c of lesson.video?.callouts ?? []) add(`Callout at ${clock(c.t)}`, c.text)
  for (const ch of lesson.video?.chapters ?? []) add(`Chapter at ${clock(ch.t)}`, ch.title)
  if (lesson.notes) add('Key ideas', lesson.notes)
  for (const g of lesson.goals ?? []) add('Goals', g)
  let section = ''
  for (const b of lesson.notesDoc ?? []) {
    if (b.kind === 'section') section = b.title
    const where = b.kind === 'example' ? `Notes: ${b.title}` : `Notes${section ? `, ${section}` : ''}`
    for (const text of blockText(b)) add(where, text)
  }
  for (const skillId of lesson.skills) {
    for (const difficulty of REWATCH_DIFFICULTIES) {
      let p: Problem
      try {
        p = generateWith(skillId, 1, { difficulty })
      } catch {
        continue
      }
      for (const text of problemText(p)) add(`Practice: ${skillId}`, text)
    }
  }
  return out
}

/** Everything in the lesson's video that the site points at, in base seconds, each list sorted by time. */
export function collectVideoMoments(lesson: Lesson): VideoMoments {
  const video = lesson.video
  const notes: NotesMoment[] = []
  for (const b of lesson.notesDoc ?? []) {
    if (b.kind === 'example' && b.t !== undefined && Number.isFinite(b.t)) notes.push({ blockId: b.id, title: b.title, prompt: b.prompt, t: b.t })
  }
  return {
    chapters: [...(video?.chapters ?? [])].sort((a, b) => a.t - b.t),
    notes: notes.sort((a, b) => a.t - b.t),
    rewatch: video ? sampleRewatchMoments(lesson) : [],
    callouts: [...(video?.callouts ?? [])].sort((a, b) => a.t - b.t),
    clockTimes: findClockTimes(lesson),
  }
}

// ---- The lesson as its file writes it ------------------------------------------------------

const isLesson = (v: unknown): v is Lesson =>
  typeof v === 'object' && v !== null && typeof (v as { id?: unknown }).id === 'string' && typeof (v as { slug?: unknown }).slug === 'string' && 'status' in v

/** Hand-built lesson files (one exported Lesson each); generated lessons come from their index. */
const handBuiltModules = import.meta.glob<Record<string, unknown>>(['./mcv4u/lessons/*.ts', '!./mcv4u/lessons/*.test.ts'], { eager: true })

let fileLessons: Map<string, Lesson> | null = null

/**
 * The lesson as its file writes it, before any video override: the course (course.ts) shows the
 * replaced video and re-timed notes, but the lesson file and its skills keep the base times.
 */
export function lessonFileOf(lessonId: string): Lesson | undefined {
  if (!fileLessons) {
    fileLessons = new Map()
    for (const mod of Object.values(handBuiltModules)) {
      for (const v of Object.values(mod)) if (isLesson(v)) fileLessons.set(v.id, v)
    }
    for (const l of generatedLessons) fileLessons.set(l.id, l)
  }
  return fileLessons.get(lessonId)
}
