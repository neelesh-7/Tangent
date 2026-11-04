import type { Lesson } from '../../types'

/**
 * Test fixture: the original demo lesson built on the demo skills in
 * u1-l1-demo.ts. Not part of the course outline; engine tests use it so they
 * don't depend on real content that changes as lessons are recorded.
 */
export const demoLesson: Lesson = {
  id: 'mcv4u.u1.l1',
  slug: 'demo-derivatives-of-polynomials',
  title: 'Derivatives of Polynomial Functions (demo)',
  summary: 'The power rule, constant multiple, sum and difference rules.',
  status: 'ready',
  video: {
    src: '/media/videos/demo.mp4',
    poster: '/media/posters/demo.jpg',
    captions: '/media/captions/demo.vtt',
    durationSec: 90,
    chapters: [
      { t: 0, title: 'The power rule' },
      { t: 30, title: 'Example 1: differentiate a polynomial' },
      { t: 60, title: 'Example 2: slope of a tangent' },
    ],
  },
  skills: ['mcv4u.u1.l1.power-rule', 'mcv4u.u1.l1.tangent-slope', 'mcv4u.u1.l1.tangent-line'],
  practice: {
    targetMinutes: 20,
    items: [
      { skillId: 'mcv4u.u1.l1.power-rule', count: 4 },
      { skillId: 'mcv4u.u1.l1.tangent-slope', count: 3 },
      { skillId: 'mcv4u.u1.l1.tangent-line', count: 3 },
    ],
  },
  quiz: {
    timeLimitMinutes: 20,
    items: [
      { skillId: 'mcv4u.u1.l1.power-rule', count: 4 },
      { skillId: 'mcv4u.u1.l1.tangent-slope', count: 3 },
      { skillId: 'mcv4u.u1.l1.tangent-line', count: 2 },
    ],
  },
}
