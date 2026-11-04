import type { Lesson } from '../../types'

/**
 * The Power Rule — video by the teacher (recorded 2026-11-03), edited from the raw clips
 * (see media/edl/power-rule.json). Practice/quiz skills live in
 * ../skills/power-rule.ts and follow the method used in the video.
 */
export const powerRule: Lesson = {
  id: 'mcv4u.u2.power-rule',
  slug: 'power-rule',
  title: "The Power Rule",
  summary: "Differentiate powers of x, including negative and fractional exponents, constants and sums.",
  status: 'ready',
  video: {
    src: '/media/videos/power-rule.mp4',
    srcSd: '/media/videos/power-rule-720p.mp4',
    poster: '/media/posters/power-rule.jpg',
    captions: '/media/captions/power-rule.vtt',
    durationSec: 692,
    chapters: [
      { t: 0, title: "Intro: the power rule" },
      { t: 8.3, title: "Example 1: f(x) = x³ − x² + x" },
      { t: 146.2, title: "Example 2: y = 3x² + 5x + 12" },
      { t: 226.9, title: "Example 3: h(x) = 6/x² − 4/x³" },
      { t: 366.9, title: "Example 4: g(x) = 3√x + 2/√x" },
      { t: 526.9, title: "Example 5: f(x) = 9(x⁴)³ + 9/∛(x²) + 13" },
    ],
    callouts: [],
  },
  skills: [],
}
