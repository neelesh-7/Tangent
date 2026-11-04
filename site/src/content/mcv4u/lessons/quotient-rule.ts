import type { Lesson } from '../../types'

/**
 * The Quotient Rule — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/quotient-rule.json). Practice/quiz skills live in
 * ../skills/quotient-rule.ts and follow the method used in the video.
 */
export const quotientRule: Lesson = {
  id: 'mcv4u.u2.quotient-rule',
  slug: 'quotient-rule',
  title: "The Quotient Rule",
  summary: "Differentiate a quotient: find f′ and g′ first, then use (f′g − fg′)/g².",
  status: 'ready',
  video: {
    src: '/media/videos/quotient-rule.mp4',
    srcSd: '/media/videos/quotient-rule-720p.mp4',
    poster: '/media/posters/quotient-rule.jpg',
    captions: '/media/captions/quotient-rule.vtt',
    durationSec: 188.9,
    chapters: [
      { t: 0, title: "Intro" },
      { t: 7.8, title: "Example: h(x) = (2x + 1)/(x² − 3)" },
    ],
    callouts: [],
  },
  skills: [],
}
