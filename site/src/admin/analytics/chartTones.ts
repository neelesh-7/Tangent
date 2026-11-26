/**
 * The analytics charts' series marks (charts.tsx), in a file of their own so admin/contrast.test.ts
 * can check them (docs/REDESIGN.md section 6: chart colours rechecked at 3:1 on the redesign's
 * surfaces).
 *
 * One look per series: `stroke` and `bg` (legend, point, bars) carry its colour, `dash` its line
 * pattern (none: solid), `point` the shape of its point under the crosshair. The first series is
 * white (brand-600), solid, with a round point; the second is accent-500 (near black on grey, a
 * light grey on graphite), dashed, with a diamond, so the two differ by line and shape as well as
 * by colour. Each mark keeps 3:1 or more against the panel, a bar's track (surface-2) and the page
 * in both themes.
 */
export const TONES = [
  { stroke: 'stroke-brand-600', fill: 'fill-brand-600/10', bg: 'bg-brand-600', dash: undefined, point: 'rounded-full' },
  { stroke: 'stroke-accent-500', fill: 'fill-accent-500/10', bg: 'bg-accent-500', dash: '7 5', point: 'rotate-45 rounded-[1px]' },
] as const
