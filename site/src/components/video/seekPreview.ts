/**
 * The seek bar's time preview, `x` px along a track `w` px wide: its `translate`, which centres it over
 * the pointer but never lets it past either end of the track (the track's ends are 14 to 18 px inside
 * the player, which clips). The preview is up to about 212 px wide (a long chapter line), so the old
 * clamp, its centre at least 44 px from either end, left up to 35 px of it cut off by the player's edge
 * near the ends of the bar (checks of Dec 6). A percentage of `translate` is of the preview's own width,
 * so the browser fits it as it lays it out, with nothing measured: the shift is -50% (centred) unless
 * that puts the left edge before the track's start (-x) or the right edge after its end (w - x - 100%).
 */
export function previewShift(x: number, w: number): string {
  return `clamp(${-x}px, -50%, calc(${w - x}px - 100%))`
}
