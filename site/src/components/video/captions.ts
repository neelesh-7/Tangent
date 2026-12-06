/**
 * The caption the player draws (Html5Player keeps the track "hidden" and draws the cue itself, in
 * CalloutOverlay's lower stack).
 */

/** The part of a VTTCue the player reads. */
export interface DrawnCue {
  startTime: number
  text: string
}

/**
 * The active cue to draw: the newest one (the latest start; of two that start together, the later in
 * the track). One caption at a time: the caption files once let most cues run 0.15 s into the next,
 * and drawing every active cue stacked the old and the new caption for that moment, the box jumping
 * from two lines to four and back. The lesson files are clamped now and render.py ends a cue where the
 * next begins, but a file made elsewhere may still overlap.
 */
export function newestCue<T extends DrawnCue>(cues: ArrayLike<T> | null | undefined): T | null {
  let newest: T | null = null
  for (let i = 0; i < (cues?.length ?? 0); i++) {
    const c = cues![i]
    if (newest === null || c.startTime >= newest.startTime) newest = c
  }
  return newest
}

/**
 * A cue's text as drawn: tags (<v Name>, <i>, <c.x>, timestamps) removed, its own line breaks kept.
 * CalloutOverlay keeps those breaks on a player wide enough for each line, and on a smaller one flows
 * the words into one paragraph (playerLayout.test.ts).
 */
export function cueDisplayText(text: string): string {
  return text.replace(/<[^>]+>/g, '')
}

/**
 * The width (px, its padding in) that draws the caption's box around its lines: the widest line,
 * rounded up with a pixel to spare (a line set exactly as wide as its box could push its last word to a
 * new line), and the box's side padding. Null when that is no narrower than the box already is: a cue
 * that fits on one line, or keeps its own lines, already has its box around it.
 */
export function huggingWidth(lineWidths: readonly number[], padding: number, boxWidth: number): number | null {
  if (lineWidths.length === 0) return null
  const width = Math.ceil(Math.max(...lineWidths)) + 1 + padding
  return width < boxWidth ? width : null
}
