import type { StageSectionOptions } from './store'
import type { StageConfig } from './types'

/**
 * How the setting of a section right after the browse section blends in (useStageSection's
 * options): over 85% of the screen's height instead of 65%, since the browse section's cards turn
 * from facing the viewer back into the ring there (by up to half a turn) and should turn calmly, at
 * about 30 degrees per 100 px of scroll or less on a laptop screen (stageMath.test.ts).
 */
export const AFTER_BROWSE: StageSectionOptions = { span: 0.85 }

/**
 * How the units section's setting (the array) blends in: over 85% of the screen's height instead of
 * 65%. Every card turns from its place on the ring to its place in the array at the scroll's own
 * pace, and a card twisted upside down on the hero's ring turns by half a turn: spread over the
 * longer scroll, no card turns more than about 30 degrees per 100 px (stageMath.test.ts).
 */
export const UNITS_SECTION: StageSectionOptions = { span: 0.85 }

/**
 * How the browse section's own setting blends in: once its top is 60% down the screen, not at the
 * bottom. By then the last lesson row of the units list above it has passed the reading line, so
 * every row, the last one included, opens its card in the array before the ring leaves it.
 */
export const BROWSE_SECTION: StageSectionOptions = { from: 0.6 }

/**
 * Starting settings for the pages (docs/REDESIGN.md section 5). Spread one and change what a page
 * needs, for example a unit page's own group: `{ ...STAGE_PRESETS.unit, set: { unit: unit.id } }`.
 * - hero: the home page's first screen; a slow rolodex ring across the screen, covers clearly visible.
 * - array: the units list (home page and Units page): the covers as a long tilted array down the
 *   right half, grouped and named by unit; the lesson row in view opens its card.
 * - browse: the home page's empty section after the units, where the ring is the subject: every
 *   cover on a deep, slowly turning ring seen a little from above, in perspective (the nearest
 *   covers about twice the size of the furthest), grouped and named by unit, each card upright and
 *   turned part way between the ring's own turn and the viewer (`facing`, browseFacing), so all of
 *   them read as covers all the time and none is ever edge on; it opens a card on hover or tap. It
 *   is fitted to the screen (fitShape). Its twist, tilt and face only shape the way in and out of it
 *   (close to its neighbours', so cards turn little on the way).
 * - units: a bigger, leaning, livelier ring (the Units page's default, a unit page's lower half).
 * - unit: a unit's page (set its `set` to the unit: its group comes forward, the others recede).
 * - mono: large grey plates tilted across the lower half, for "Tests and exam".
 * - helix: grey plates fanned from slivers on the left to large plates on the right, for "How
 *   Tangent works".
 * - column: a column of grey plates facing out down the right edge, beside the quote (imdday's
 *   About).
 * - plates: grey plates hanging along the top of the screen, for the account strip just above the
 *   footer.
 * - quiet: a large dim ring around the camera, behind reading-heavy parts (404, Privacy, Keep going).
 *
 * Like imdday's later sections, every home section after the browse section has its own
 * arrangement, greyscale but for Keep going, and none shows labels or opens a card
 * (homePage.test.ts). Helix, column and plates dim like quiet (their sections are long reading).
 *
 * White page text sits over the ring and the covers are white whiteboards, so no preset dims less
 * than 0.5 (half brightness): white text then stays at 4.5:1 over every cover's brightest 1 percent,
 * bevelled edges and glass sides included (stageContrast.test.ts). Only a card that opens where no
 * text is (the browse section, the array beside the text) is drawn at full brightness.
 */
export const STAGE_PRESETS: Record<'hero' | 'array' | 'browse' | 'units' | 'unit' | 'mono' | 'helix' | 'column' | 'plates' | 'quiet', StageConfig> = {
  hero: {
    set: 'all',
    scale: 2,
    position: { x: 0.45, y: -0.12 },
    rotation: { x: -0.16, y: 0.3 },
    speed: 0.2,
    spin: 0.2,
    tilt: 0,
    dim: 0.5,
  },
  array: {
    set: 'all',
    layout: 'array',
    // (its ring is the hero's, so the ring does not change while the cards morph into the array
    // from it: only the morph turns them)
    scale: 2,
    position: { x: 0.45, y: -0.12 },
    rotation: { x: -0.16, y: 0.3 },
    speed: 0.2,
    spin: 0.2,
    tilt: 0,
    dim: 0.5,
    labels: true,
  },
  browse: {
    set: 'all',
    scale: 2,
    position: { x: 0, y: 0.3 },
    rotation: { x: 0, y: 0.55 },
    speed: 0.2,
    spin: 0,
    tilt: 0.3,
    dim: 0.5,
    facing: 1,
    labels: true,
    browse: true,
  },
  units: {
    set: 'all',
    scale: 2.5,
    position: { x: 0.85, y: 0.05 },
    rotation: { x: 0.5, y: 0.5 },
    speed: 0.4,
    spin: 0.45,
    tilt: 0.5,
    dim: 0.5,
  },
  unit: {
    set: 'all',
    scale: 2.3,
    position: { x: 0.65, y: -0.2 },
    rotation: { x: -0.55, y: 0.75 },
    speed: 0.35,
    spin: 0.4,
    tilt: -0.4,
    dim: 0.5,
  },
  mono: {
    set: 'mono',
    scale: 2.5,
    position: { x: -0.5, y: -0.45 },
    rotation: { x: 0.1, y: 0.35 },
    speed: 0.2,
    spin: 1,
    tilt: 0.5,
    dim: 0.5,
  },
  helix: {
    set: 'mono',
    scale: 2.3,
    position: { x: 0.3, y: -0.6 },
    rotation: { x: 0.2, y: 0.75 },
    speed: 0.2,
    spin: 0.8,
    tilt: -0.5,
    dim: 0.62,
  },
  column: {
    set: 'mono',
    scale: 2.1,
    position: { x: 1.6, y: 0.05 },
    rotation: { x: -1.4, y: 0.5 },
    speed: 0.2,
    spin: 0.4,
    tilt: 0.2,
    dim: 0.62,
    face: 1,
  },
  plates: {
    set: 'mono',
    scale: 2.2,
    position: { x: 0, y: 1.15 },
    rotation: { x: 0.04, y: 0.25 },
    speed: 0.2,
    spin: 0.4,
    tilt: 0.3,
    dim: 0.62,
    face: 1,
  },
  quiet: {
    set: 'all',
    scale: 3.9,
    position: { x: 1, y: -0.35 },
    rotation: { x: 0, y: 0.2 },
    speed: 0.25,
    spin: 0.25,
    tilt: 0,
    dim: 0.62,
  },
}
