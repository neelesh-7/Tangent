/**
 * Site-wide constants. The product name is a working name — change it here and
 * every page, title and footer follows.
 */

export const SITE_NAME = 'Tangent'

export const TAGLINE = 'Grade 12 Calculus, explained step by step'

/** Used as the full document title on the home page. */
export const DEFAULT_TITLE = `${SITE_NAME} — ${TAGLINE}`

/** Contact details for the footer ("Contact us" opens an email to this address; null hides the link). */
export const CONTACT: { email: string | null; label: string } = {
  email: '[removed]',
  label: 'Contact us',
}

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
} as const

/** Every localStorage key the shell and video player use, in one place. */
export const STORAGE_KEYS = {
  theme: 'tangent.theme',
  videoRate: 'tangent.video.rate',
  videoCaptions: 'tangent.video.captions',
  videoVolume: 'tangent.video.volume',
  videoQuality: 'tangent.video.quality',
} as const
