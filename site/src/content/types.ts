import type { Difficulty, Skill } from '../engine/types'

export interface VideoChapter {
  /** seconds from start */
  t: number
  title: string
}

export interface LessonVideo {
  /** path under /media/videos (served by the app) or a full URL */
  src: string
  /** poster image path */
  poster?: string
  /** WebVTT captions path */
  captions?: string
  durationSec: number
  chapters: VideoChapter[]
  /** lighter 720p file for phones / slow connections (player picks automatically) */
  srcSd?: string
  /**
   * On-screen pop-ups at given times: corrections of board/narration slips,
   * typeset key lines that are hard to read on the board, or a title fix.
   * Also listed under the video as "Notes & corrections".
   */
  callouts?: VideoCallout[]
  /** alternative hosting: if set, the player embeds YouTube instead of using src */
  youtubeId?: string
  /**
   * Where the lesson's teaser (the 5 s muted clip on the home page ring) starts, in seconds of
   * this video. Optional: without it the teaser starts 8 s into the first chapter after 0 s whose
   * title starts with "Example", else 8 s into the second chapter; either way it is kept inside
   * [0, durationSec - 5.5] (teaserStart() in lessonMedia.ts). On a lesson file it is a second of
   * that file's own video, like every other hand-written time: a replaced video maps it with
   * mapVideoTime(). Set it, then run `node scripts/make-teasers.mjs` to make the clip again.
   */
  teaserT?: number
}

export interface VideoCallout {
  /** show from this second … */
  t: number
  /** … until this second */
  until: number
  kind: 'correction' | 'key-step' | 'title'
  /** markdown with $latex$, one or two short lines */
  text: string
}

/** One line of a practice set (or an authored extra test item): `count` problems from `skillId`. */
export interface SetItem {
  skillId: string
  count: number
  difficulty?: Difficulty
}

export interface PracticeSpec {
  items: SetItem[]
  /** target length for an average student */
  targetMinutes: number
}

export interface Lesson {
  /** globally unique, e.g. "mcv4u.u2.l1" */
  id: string
  slug: string
  title: string
  /** 1–2 sentences shown on the course page */
  summary: string
  status: 'ready' | 'coming-soon'
  video?: LessonVideo
  /** short "key ideas" notes under the video (markdown with $latex$) */
  notes?: string
  skills: string[]
  /**
   * Skills whose generators exist but that this lesson's video doesn't teach yet
   * (e.g. evaluating f′(a), taught in "Equations of Tangents"). Never shown, practised
   * or tested until a video covers them — then move them into `skills`.
   */
  heldBackSkills?: string[]
  practice?: PracticeSpec
  // (No lesson quiz: owner decision. Practice leads to the unit test and the course exam.)
  /** beyond the 2007 Ontario MCV4U expectations but taught and tested by the class — show an "Extension" tag */
  extension?: boolean
  /** 1–4 "I can …" goals shown under "What you'll learn" */
  goals?: string[]
  /** the written lesson, following the video chapter by chapter (built from the video, never from other sources) */
  notesDoc?: NotesBlock[]
}

export interface Unit {
  id: string
  slug: string
  /** 5.5 is allowed (the class numbers the trig unit 5.5) */
  number: number
  title: string
  summary: string
  lessons: Lesson[]
  /** unit test settings; items are derived by buildUnitTest (every skill of every ready lesson at least once) */
  test?: AssessmentSpec
}

/** Timed assessment settings. Coverage beats the clock: every skill appears; the limit is a target. */
export interface AssessmentSpec {
  /** target time; the real limit is derived from item estimates and stays close to this */
  targetMinutes: number
  /** optional hand-picked extra items on top of the one-per-skill coverage (added only while they fit the target) */
  extraItems?: SetItem[]
}

/** The course exam: one sitting, ~90 min, every skill of every ready lesson in the course. */
export interface ExamSpec {
  targetMinutes: number
}

/** `id` is stable (used for saved check answers and ponder notes). */
export type NotesBlock =
  | { id: string; kind: 'section'; title: string; chapter?: number } // chapter = index into video.chapters
  | { id: string; kind: 'text'; md: string } // [[word]] marks a fill-in blank on the printable blank notes
  | { id: string; kind: 'rule'; title: string; md: string } // boxed formula
  | { id: string; kind: 'remember'; md: string } // "Remember:" tip box
  | { id: string; kind: 'example'; title: string; prompt: string; steps: { math: string; why: string }[]; answer: string; t?: number } // t = video second
  | { id: string; kind: 'check'; prompt: string; choices: { id: string; label: string; correct: boolean; why: string }[] }
  | { id: string; kind: 'ponder'; prompt: string; reveal: string }

export interface Course {
  id: string
  slug: string
  /** Ontario course code, e.g. "MCV4U" (blank for university courses) */
  code: string
  title: string
  /** "Grade 12", "Grade 11", "1st-year Engineering", ... */
  level: string
  category: 'high-school' | 'university'
  summary: string
  status: 'ready' | 'coming-soon'
  /** accent colour token name used on cards, e.g. "indigo" */
  accent: string
  units: Unit[]
  /** course exam settings (~90 min) */
  exam?: ExamSpec
  /**
   * What's next for the course, shown as one quiet line on the home page ("Coming soon: Vectors").
   * The only place the site mentions anything that isn't published yet.
   */
  comingSoon?: { title: string; summary?: string }[]
}

export interface ContentRegistry {
  courses: Course[]
  skills: Record<string, Skill>
}
