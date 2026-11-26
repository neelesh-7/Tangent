/**
 * The Days active calendar's five shades, empty to busiest (ActivityCalendar.tsx). Monochrome like
 * the rest of the site: brand-200, -300, -400 and -600 in the grey theme. In graphite brand-300 is
 * white (the same as brand-600), so the dark theme steps through brand-200, -400, -700 and -600
 * instead. Every step is lighter than the one before it in both themes (activityLevels.test.ts),
 * and the legend under the calendar shows all five.
 *
 * The shade says how much; whether a day was active at all also shows at 3:1 (WCAG 1.4.11): an
 * active shade whose fill is under 3:1 against the page or an empty day carries a 1 px ring in the
 * form-field colour (3.5:1 on the grey page, 4.1:1 on graphite). That is the lightest two in grey
 * (brand-200 and -300 are 1.5 and 2.4:1 on it) and the lightest in graphite (brand-200, 1.9:1 on an
 * empty day); graphite's second shade, brand-400, passes on its own, so its ring is off there.
 */
export const ACTIVITY_LEVELS = [
  'bg-surface-2 ring-1 ring-line ring-inset',
  'bg-brand-200 ring-1 ring-field ring-inset',
  'bg-brand-300 dark:bg-brand-400 ring-1 ring-field ring-inset dark:ring-0',
  'bg-brand-400 dark:bg-brand-700',
  'bg-brand-600',
] as const

/** Which shade a day gets: 0 nothing, 1 a video or a few questions, then 5, 15 and 30 questions. */
export function activityLevel(a: { questions: number; videos: number } | undefined): number {
  if (!a) return 0
  const q = a.questions
  if (q >= 30) return 4
  if (q >= 15) return 3
  if (q >= 5) return 2
  return q > 0 || a.videos > 0 ? 1 : 0
}
