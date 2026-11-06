/**
 * Site-wide constants. The product name is a working name — change it here and
 * every page, title and footer follows.
 */

export const SITE_NAME = 'Tangent'

export const TAGLINE = 'Calculus & Vectors, the Ontario way'

/** Used as the full document title on the home page. */
export const DEFAULT_TITLE = `${SITE_NAME} — ${TAGLINE}`

export const REGION_LINE = 'Built for Ontario students — Peel, Mississauga, Brampton & the GTA'

export const ABOUT_LINE =
  `${SITE_NAME} is a free study site for Ontario high-school math: short video lessons, practice with instant feedback, timed unit tests, a practice exam and review built from your own mistakes.`

export const DISCLAIMER =
  'Independent project. Not affiliated with the Ontario Ministry of Education or any school board.'

/** Contact details for the footer ("Contact us" opens an email to this address; null hides the link). */
export const CONTACT: { email: string | null; label: string } = {
  email: '[removed]',
  label: 'Contact us',
}

/** The course the home page "Start learning" button goes to. */
export const DEFAULT_COURSE_SLUG = 'calculus-and-vectors'

/**
 * Built for static hosting (GitHub Pages: `VITE_STATIC_SITE=1 npm run build`). There is no
 * server there, so the optional account/sync and "Report a mistake" are switched off, and
 * only the 720p video files are published (every lesson video plays its 720p file).
 */
export const STATIC_SITE =
  // import.meta.env only exists under Vite; Node scripts (npx tsx scripts/…) see the normal build
  typeof import.meta.env !== 'undefined' && import.meta.env.VITE_STATIC_SITE === '1'

export const FEATURES = {
  /** optional username + password account for syncing progress (needs the server) */
  accounts: !STATIC_SITE,
  /** anonymous "Report a mistake" (needs the server) */
  reports: !STATIC_SITE,
  /** university courses are listed as "coming soon" until this flips */
  universityCourses: false,
  /** hide the mobile bottom tab bar on focus-mode routes (practice, unit tests, the exam, challenges) */
  focusModeRoutes: ['/practice/', '/test/', '/exam/', '/challenge/'] as readonly string[],
} as const

/** Every localStorage key the shell and video player use, in one place. */
export const STORAGE_KEYS = {
  theme: 'tangent.theme',
  videoRate: 'tangent.video.rate',
  videoCaptions: 'tangent.video.captions',
  videoVolume: 'tangent.video.volume',
  videoQuality: 'tangent.video.quality',
} as const
