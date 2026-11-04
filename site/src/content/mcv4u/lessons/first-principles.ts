import type { Lesson } from '../../types'

/**
 * The Derivative from First Principles — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/first-principles.json). Practice/quiz skills live in
 * ../skills/first-principles.ts and follow the method used in the video.
 */
export const firstPrinciples: Lesson = {
  id: 'mcv4u.u1.first-principles',
  slug: 'derivative-from-first-principles',
  title: "The Derivative from First Principles",
  summary: "Use the limit definition to find f′(x) for polynomials and square roots (with the conjugate).",
  status: 'ready',
  video: {
    src: '/media/videos/first-principles.mp4',
    srcSd: '/media/videos/first-principles-720p.mp4',
    poster: '/media/posters/first-principles.jpg',
    captions: '/media/captions/first-principles.vtt',
    durationSec: 863.5,
    chapters: [
      { t: 0, title: "Intro" },
      { t: 8.6, title: "The first principles formula" },
      { t: 66.8, title: "Example 1: f(x) = 3x² − 5x" },
      { t: 363.1, title: "Example 2: f(x) = √(2x − 1)" },
      { t: 781, title: "Recap" },
    ],
    callouts: [],
  },
  skills: [],
}
