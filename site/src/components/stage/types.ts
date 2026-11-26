/**
 * Types of the 3D ring of lesson covers behind the page (docs/REDESIGN.md section 5).
 * Nothing here imports three: pages and the provider use these, only the lazy engine chunk loads three.
 */

/** Which covers the ring shows: every published lesson, one unit's lessons (unit id or slug), or every lesson in greyscale. */
export type StageSet = 'all' | { unit: string } | 'mono'

/**
 * One scene setting. A page sets a default (useStagePage) and its sections may set their own
 * (useStageSection); every number springs to the new value when the active setting changes.
 *
 * Units are the scene's: the camera sits 5 units from the ring's centre with a 35 degree field of
 * view, so the screen is about 3.15 units tall at the centre; the ring has radius 1 before `scale`.
 */
export interface StageConfig {
  set: StageSet
  /** size of the whole ring (2 fills most of the screen's width; about 4 wraps around the camera) */
  scale: number
  /** where the ring's centre sits, in scene units (x to the right, y up) */
  position: { x: number; y: number }
  /** radians: x rolls the ring in the screen's plane, y pitches it towards or away from the viewer */
  rotation: { x: number; y: number }
  /** how fast the ring turns (0.1 x speed radians a second; 0.2 is a slow idle turn) */
  speed: number
  /** how fast the twist travels around the ring (0.05 x spin turns a second) */
  spin: number
  /** radians each card leans about its own long axis, like a turbine blade */
  tilt: number
  /** how much the cards not in focus are darkened: 0 full brightness, 0.4 about 60 percent */
  dim: number
}

/** A published lesson as a card on the ring and in its overlay. Built by stageLessons(). */
export interface StageLesson {
  id: string
  unitId: string
  unitSlug: string
  title: string
  /** "Lesson 1.5 · 9 min" */
  meta: string
  /** the lesson page, built with paths.lesson */
  href: string
  /** the 640x360 cover (or the poster when the lesson has none) */
  cover: string
  /** the 1280x720 poster: the cover's fallback */
  poster: string
  /** the 5 s muted teaser, or null */
  teaser: string | null
}

/** A rectangle in CSS pixels from the viewport's top left. */
export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Where a card brought forward from a list may go: measures the list's empty space beside its
 * items, in viewport pixels, each time the card is placed (on focus, scroll and resize). Null: none.
 */
export type LessonRoom = () => Rect | null

/**
 * A lesson's cover as a cell of the prebuilt atlas image (media/covers/atlas.webp), in the
 * image's own pixels: the overlay shows that cell, so the cover is on screen at once without a
 * request of its own.
 */
export interface CoverSprite {
  /** the atlas image's address */
  image: string
  imageWidth: number
  imageHeight: number
  /** the cell */
  x: number
  y: number
  width: number
  height: number
}

/**
 * The card in front of the ring, as the HTML overlay draws it: its lesson, its rectangle on screen
 * and whether the overlay is a link to use (hover and tap) or a picture only (a lesson link
 * elsewhere on the page has focus and brought the card forward).
 */
export interface OverlayState {
  lesson: StageLesson
  rect: Rect
  interactive: boolean
  /** the lesson's cover in the atlas the ring loaded (null or absent: the cover file itself) */
  sprite?: CoverSprite | null
}
