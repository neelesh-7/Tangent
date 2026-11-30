/**
 * The home page quote (docs/REDESIGN.md section 1): one from the owner, who makes Tangent on his own,
 * signed with his first name and a short role. These words were drafted and he approved them on
 * Nov 30 2026 (QUOTES_APPROVED in src/config.ts is true). While a quote is not approved the live site
 * shows nothing, and development and a review preview build show it with a "Draft" label.
 */

export interface Quote {
  text: string
  name: string
  /** what they do on Tangent */
  role: string
}

/** The owner's approved words (Nov 30 2026: the goal, not "I made Tangent", then shorter, then "yea thats good"). */
export const QUOTE: Quote = {
  text: 'Every student should understand the idea first and see why an answer went wrong. Free, in the order school teaches it.',
  name: 'Neelesh',
  role: 'who makes Tangent',
}

export const DRAFT_LABEL = 'Draft: hidden on the live site until approved'

/**
 * How the quote shows: 'live' once approved; 'draft' (with DRAFT_LABEL) in development before
 * that; 'hidden' (nothing at all) on a production build before that.
 */
export function quotesMode(approved: boolean, dev: boolean): 'live' | 'draft' | 'hidden' {
  if (approved) return 'live'
  return dev ? 'draft' : 'hidden'
}

/**
 * True under Vite's dev server and in a review preview build (VITE_PREVIEW=1, made by
 * scripts/publish-preview.sh for a separate address, never the live site); false in the live
 * site's build and outside Vite.
 */
export const SHOW_DRAFTS: boolean =
  typeof import.meta.env !== 'undefined' && (import.meta.env.DEV === true || import.meta.env.VITE_PREVIEW === '1')
