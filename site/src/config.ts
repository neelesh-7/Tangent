/**
 * Site-wide constants. The product name is a working name — change it here and
 * every page, title and footer follows.
 */

export const SITE_NAME = 'Tangent'

export const TAGLINE = 'Calculus & Vectors, the Ontario way'

/** Used as the full document title on the home page. */
export const DEFAULT_TITLE = `${SITE_NAME} · ${TAGLINE}`

export const REGION_LINE = 'Built for Ontario high-school students'

export const ABOUT_LINE =
  `${SITE_NAME} is a free study site for Ontario high-school math: short video lessons, practice with instant feedback, timed unit tests, a practice exam and review built from your own mistakes.`

export const DISCLAIMER = 'Not affiliated with the Ontario Ministry of Education or any school board.'

/** Contact details for the footer ("Contact us" opens an email to this address; null hides the link). */
export const CONTACT: { email: string | null; label: string } = {
  // the owner's address since Nov 30 2026 (none Nov 28-30: the old one was the former partner's;
  // null hides "Contact us" in the footer and the Privacy page)
  email: 'admin@limends.com',
  label: 'Contact us',
}

/** The course the home page "Start learning" button goes to. */
export const DEFAULT_COURSE_SLUG = 'calculus-and-vectors'

/**
 * Built for static hosting (GitHub Pages: `VITE_STATIC_SITE=1 npm run build`). There is no
 * server there, so "Report a mistake" is switched off, the optional account/sync is off unless
 * API_ORIGIN names a separate API host, and only the 720p video files are published (every
 * lesson video plays its 720p file).
 */
export const STATIC_SITE =
  // import.meta.env only exists under Vite; Node scripts (npx tsx scripts/…) see the normal build
  typeof import.meta.env !== 'undefined' && import.meta.env.VITE_STATIC_SITE === '1'

/**
 * Where the API lives when it isn't this site's own origin, with no trailing slash: the live
 * static site is built with `VITE_API_ORIGIN=https://api.stayonthetangent.ca`. Empty (the
 * default): API calls go to this origin, as in dev and self-hosting.
 */
export const API_ORIGIN: string =
  typeof import.meta.env !== 'undefined' && typeof import.meta.env.VITE_API_ORIGIN === 'string'
    ? import.meta.env.VITE_API_ORIGIN.trim().replace(/\/+$/, '')
    : ''

export const FEATURES = {
  /** optional username + password account for syncing progress (needs the server: this origin's, or API_ORIGIN) */
  accounts: !STATIC_SITE || API_ORIGIN !== '',
  /**
   * anonymous counts (lib/stats → POST /api/stats; needs the server, like accounts). A build with
   * VITE_STATS=0 sends nothing. The browser's GPC/DNT and the Settings switch are checked at send time.
   */
  stats: (!STATIC_SITE || API_ORIGIN !== '') && (typeof import.meta.env === 'undefined' || import.meta.env.VITE_STATS !== '0'),
  /** anonymous "Report a mistake" (needs the server) */
  reports: !STATIC_SITE,
  /** university courses are listed as "coming soon" until this flips */
  universityCourses: false,
  /** hide the mobile bottom tab bar on focus-mode routes (practice, unit tests, the exam) */
  focusModeRoutes: ['/practice/', '/test/', '/exam/'] as readonly string[],
} as const

/**
 * The homepage quote (the owner's, src/components/home/quoteRule.ts) shows in production only once
 * the owner has approved the exact words: he did on Nov 30 2026 ("yea thats good put it on the
 * website"). Set it back to false, or get a new yes, before changing the words.
 */
export const QUOTES_APPROVED: boolean = true

/** Every localStorage key the shell, video player and admin dashboard use, in one place. */
export const STORAGE_KEYS = {
  theme: 'tangent.theme',
  videoRate: 'tangent.video.rate',
  videoCaptions: 'tangent.video.captions',
  videoVolume: 'tangent.video.volume',
  videoMuted: 'tangent.video.muted',
  videoQuality: 'tangent.video.quality',
  /** the admin dashboard's sidebar at md and up: 'collapsed' or 'expanded' (src/admin/shell.ts) */
  adminSidebar: 'tangent.admin.sidebar',
} as const
