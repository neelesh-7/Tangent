import type { StageConfig } from './types'

/**
 * Starting settings for the pages (docs/REDESIGN.md section 5). Spread one and change what a page
 * needs, for example a unit page's own covers: `{ ...STAGE_PRESETS.unit, set: { unit: unit.id } }`.
 * - hero: the home page's first screen; a slow ring across the screen, covers clearly visible.
 * - units: behind the units list; bigger, leaning, livelier.
 * - unit: a unit's page or row (set its `set` to the unit).
 * - mono: greyscale, for "Tests and exam" and "How Tangent works".
 * - quiet: a large dim ring around the camera, behind reading-heavy parts (404, Privacy, quotes).
 *
 * White page text sits over the ring and the covers are white whiteboards, so no preset dims less
 * than 0.5 (half brightness): white text then stays at 4.5:1 over every cover's brightest 1 percent,
 * bevelled edges and glass sides included (stageContrast.test.ts).
 */
export const STAGE_PRESETS: Record<'hero' | 'units' | 'unit' | 'mono' | 'quiet', StageConfig> = {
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
