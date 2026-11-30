import { cx } from './cx'

/**
 * The button looks (docs/REDESIGN.md section 3), shared with progress/styles.ts:
 *   primary         a white pill with the page grey on it (imdday's pill); hover a step dimmer
 *   secondary       an outline pill: a white 1 px border (3:1 or more on the page and both panels)
 *   ghost           an underlined text button (icon-only ghosts show a tint on hover instead)
 *   danger          a pill in the danger mark with near-black text (never white on white)
 *   danger-outline  a danger-mark border with danger text, for a quieter destructive action
 *   accent          a dark pill in grey (accent-500), a mid-grey one in graphite: apart from the
 *                   white primary and the outline secondary
 * Every text and fill pair here is checked against the tokens in ui/kit.test.ts.
 */
export const BUTTON_VARIANTS = {
  primary: 'bg-brand-600 text-on-brand hover:bg-brand-700',
  secondary: 'border border-ink bg-transparent text-ink hover:bg-brand-50',
  ghost: 'text-ink underline decoration-1 underline-offset-[0.22em] hover:bg-brand-50 hover:decoration-2',
  danger: 'bg-danger-mark text-on-mark hover:brightness-90',
  'danger-outline': 'border border-danger-mark bg-transparent text-danger hover:bg-danger-soft',
  accent: 'bg-accent-500 text-ink hover:bg-accent-400 dark:bg-accent-400 dark:text-canvas dark:hover:bg-accent-500',
} as const

export type ButtonVariant = keyof typeof BUTTON_VARIANTS
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm'

/**
 * What every button shares: the press, the disabled state and a focus ring that shows on any
 * background. The white outline (brand-500) sits 2 px out, and the gap between it and the button
 * is filled with the page colour, so the ring reads on the grey and graphite pages, on the panels,
 * around a white pill and on the white footer alike.
 */
export const BUTTON_FEEL =
  'select-none font-medium transition-[background-color,border-color,color,text-decoration-color,filter,transform] duration-150 ease-out ' +
  'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 focus-visible:ring-2 focus-visible:ring-canvas'

const base = cx('relative inline-flex items-center justify-center gap-2', BUTTON_FEEL)

/**
 * The 44 px target of the small sizes with a mouse (owner: 44 px targets with a mouse too): an
 * invisible ::before centred on the button, as tall and as wide as the button or 44 px, whichever is
 * more (each inset is min(0, half the size less 22 px)). A 36 px button looks the same and takes
 * clicks 4 px past each edge, so small buttons set side by side or in wrapping rows keep a gap of
 * 8 px (gap-2) or more and their targets never overlap. On a touch screen the button itself is
 * 44 px and the box adds nothing.
 */
export const SMALL_TARGET =
  "before:absolute before:inset-x-[min(0px,calc(50%_-_1.375rem))] before:inset-y-[min(0px,calc(50%_-_1.375rem))] before:content-['']"

// "sm" is drawn 36 px tall for a mouse (its target is 44, SMALL_TARGET) and grows to 44 px on touch
// screens (WCAG 2.5.5); the minimum widths keep a short ghost label, or one with only an icon, a full
// target too
const sizes: Record<ButtonSize, string> = {
  sm: cx('h-9 min-w-9 pointer-coarse:h-11 pointer-coarse:min-w-11 rounded-full text-sm', SMALL_TARGET),
  md: 'h-11 min-w-11 rounded-full text-base',
  lg: 'h-13 min-w-13 rounded-full text-[1.0625rem]',
  icon: 'size-11 rounded-full',
  'icon-sm': cx('size-9 pointer-coarse:size-11 rounded-full', SMALL_TARGET),
}

/**
 * Same sizes for a label that may wrap onto two lines: a minimum height instead of a fixed one, and
 * a corner radius of half the one-line height, so one line is still a pill and two lines are a
 * rounded box whose text stays clear of the corners.
 */
const wrapSizes: Record<ButtonSize, string> = {
  sm: cx('min-h-9 min-w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-[1.375rem] py-1.5 text-sm', SMALL_TARGET),
  md: 'min-h-11 min-w-11 rounded-[1.375rem] py-2 text-base',
  lg: 'min-h-13 min-w-13 rounded-[1.625rem] py-2.5 text-[1.0625rem]',
  icon: 'size-11 rounded-full',
  'icon-sm': cx('size-9 pointer-coarse:size-11 rounded-full', SMALL_TARGET),
}

/**
 * Side padding: pills get room around the label; an underlined ghost keeps only a little, so it
 * lines up with the text around it like a link while its tap area stays 44 px tall.
 */
export const BUTTON_PAD = {
  pill: { sm: 'px-4', md: 'px-5', lg: 'px-7', icon: '', 'icon-sm': '' },
  ghost: { sm: 'px-2', md: 'px-2.5', lg: 'px-3', icon: '', 'icon-sm': '' },
} as const satisfies Record<string, Record<ButtonSize, string>>

/** Ghost buttons with only an icon: no underline to show, so the hover tint does the work. */
const ICON_GHOST = 'text-ink hover:bg-brand-50'

/**
 * Class string for a button look, for elements that can't use <Button>.
 * `wrap`: the label is long (e.g. "Up next: Practice · The Derivative from First Principles") and
 * may wrap instead of running out of the button on a phone. (Without it the label stays on one line.)
 */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  block,
  wrap,
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; wrap?: boolean; className?: string } = {}): string {
  const iconOnly = size === 'icon' || size === 'icon-sm'
  return cx(
    base,
    // wrap: the size's min-w-* (not auto) also lets the button shrink below its label's width in a flex row
    wrap ? 'max-w-full whitespace-normal text-left [overflow-wrap:anywhere]' : 'whitespace-nowrap',
    variant === 'ghost' && iconOnly ? ICON_GHOST : BUTTON_VARIANTS[variant],
    wrap ? wrapSizes[size] : sizes[size],
    BUTTON_PAD[variant === 'ghost' ? 'ghost' : 'pill'][size],
    block && 'w-full',
    className,
  )
}
