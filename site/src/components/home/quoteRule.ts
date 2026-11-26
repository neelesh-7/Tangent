/**
 * The home page quotes (docs/REDESIGN.md section 1): one from the owner and one from the teacher, signed
 * with a first name and a short role on Tangent (never the teacher's job). These words were drafted and
 * neither has approved them yet, so the live site shows nothing until QUOTES_APPROVED
 * (src/config.ts) is true; in development they show with a "Draft" label so they can be reviewed.
 */

export interface Quote {
  text: string
  name: string
  /** what they do on Tangent */
  role: string
}

/** Draft words, exactly as proposed to the owner and the teacher (not approved yet). */
export const QUOTES: readonly Quote[] = [
  {
    text: 'I built Tangent because I wanted one place where calculus finally made sense: watch it explained, try it yourself, and see exactly where you went wrong.',
    name: 'Neelesh',
    role: 'builds Tangent',
  },
  {
    text: 'Every lesson starts with why the idea works, not just the steps. Once you understand the why, applying it gets a lot easier.',
    name: 'the teacher',
    role: 'teaches the lessons',
  },
]

export const DRAFT_LABEL = 'Draft: hidden on the live site until approved'

/**
 * How the quotes show: 'live' once approved; 'draft' (with DRAFT_LABEL) in development before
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
