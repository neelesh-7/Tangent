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

/** One line of a practice set or quiz: `count` problems from `skillId`. */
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

export interface QuizSpec {
  items: SetItem[]
  timeLimitMinutes: number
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
  practice?: PracticeSpec
  quiz?: QuizSpec
}

export interface Unit {
  id: string
  slug: string
  number: number
  title: string
  summary: string
  lessons: Lesson[]
}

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
}

export interface ContentRegistry {
  courses: Course[]
  skills: Record<string, Skill>
}
