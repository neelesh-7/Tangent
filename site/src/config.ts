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

/**
 * Contact details for the footer. No address is set yet, so no "Contact us" link is shown
 * ("Report a mistake" is always there). Set a real address the owner reads to show it.
 */
export const CONTACT: { email: string | null; label: string } = {
  email: null,
  label: 'Contact us',
}

/** The course the home page "Start learning" button goes to. */
export const DEFAULT_COURSE_SLUG = 'calculus-and-vectors'

export const FEATURES = {
  /** optional username + password account for syncing progress */
  accounts: true,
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
