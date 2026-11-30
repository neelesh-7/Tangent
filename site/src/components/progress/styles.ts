/**
 * Class-string helpers shared by the progress, account, settings and privacy pages and the admin.
 * The button tones are the UI kit's (src/components/ui/buttonClasses.ts), so a <Button> and a
 * buttonClass() look the same; these differ only in letting long labels wrap on narrow screens.
 * Panels follow the kit's Card: flat, a 1 px line border, the card radius and no shadow.
 */
import { BUTTON_FEEL, BUTTON_PAD, BUTTON_VARIANTS, SMALL_TARGET } from '../ui/buttonClasses'
import { cx } from '../ui/cx'

export { cx }

export type ButtonTone = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-outline'
export type ButtonSize = 'sm' | 'md'

const base = cx('inline-flex max-w-full items-center justify-center gap-2 text-center', BUTTON_FEEL)

const tones: Record<ButtonTone, string> = {
  primary: BUTTON_VARIANTS.primary,
  secondary: BUTTON_VARIANTS.secondary,
  ghost: BUTTON_VARIANTS.ghost,
  // a pill in the danger mark with near-black text: readable in both themes (it was the pale danger
  // text tint with grey text, which read as one more white pill on the grey page)
  danger: BUTTON_VARIANTS.danger,
  'danger-outline': BUTTON_VARIANTS['danger-outline'],
}

// a pill on one line; a wrapped label gets corners of half the one-line height (see buttonClasses.ts)
const sizes: Record<ButtonSize, string> = {
  // the admin's small buttons: drawn 36 px tall for a mouse with the kit's 44 px target (SMALL_TARGET,
  // an invisible ::before on the relative button), 44 px themselves on touch screens (WCAG 2.5.5)
  sm: cx('relative min-h-9 min-w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-[1.375rem] py-1.5 text-sm', SMALL_TARGET),
  md: 'min-h-11 min-w-11 rounded-[1.375rem] py-2 text-base',
}

export function buttonClass(tone: ButtonTone = 'primary', size: ButtonSize = 'md', extra?: string): string {
  return cx(base, tones[tone], sizes[size], BUTTON_PAD[tone === 'ghost' ? 'ghost' : 'pill'][size], extra)
}

export const cardClass = 'rounded-card border border-line bg-surface'

/**
 * A tinted card. `cx` doesn't merge Tailwind classes, so adding a background
 * to `cardClass` loses to its bg-surface; use this instead.
 * Kept on purpose for the dev kit gallery (ui/__dev__/KitGallery.tsx) and ui/kit.test.ts: since the
 * redesign no page uses it.
 */
export function tintedCardClass(tone: 'brand' | 'accent'): string {
  return tone === 'brand' ? 'rounded-card border border-brand-200 bg-brand-50 dark:border-brand-100' : 'rounded-card border border-line-strong bg-accent-soft'
}

// an invalid field takes the danger mark (pink, 3:1 on the page): the danger text tint is too
// close to the white-ish field border in grey to tell apart. Focus draws the 2 px white outline
// (5:1 on the page and panels) around the border, so a focused field shows it in both themes even
// when invalid, where the pink border stays to keep the error in view. No focus:outline-none: in
// Tailwind v4 it sets the outline style to none, and the focus-visible width then draws nothing.
export const inputClass =
  'block min-h-11 w-full rounded-lg border border-field bg-surface px-3.5 text-base text-ink placeholder:text-faint ' +
  'transition-colors focus:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-brand-500 ' +
  'aria-invalid:border-danger-mark'

// The old section title. Kept on purpose for the dev kit gallery (ui/__dev__/KitGallery.tsx) and
// ui/kit.test.ts: since the redesign the pages title their sections with PageSection and SideSection
// (PageSections.tsx).
export const sectionTitleClass = 'font-display text-[clamp(1.375rem,1.1rem+0.8vw,1.75rem)] leading-[1.1] font-medium tracking-[-0.01em] text-ink'
