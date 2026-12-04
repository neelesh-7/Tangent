/**
 * Types of the 3D ring of lesson covers behind the page (docs/REDESIGN.md section 5).
 * Nothing here imports three: pages and the provider use these, only the lazy engine chunk loads three.
 */

/** Which unit the ring brings out: every lesson alike, one unit's group (unit id or slug), or every lesson in greyscale. */
export type StageSet = 'all' | { unit: string } | 'mono'

/** How the cards are laid out: a ring, or the units section's long tilted array down the right half. */
export type StageLayout = 'ring' | 'array'

/**
 * One scene setting. A page sets a default (useStagePage) and its sections may set their own
 * (useStageSection); the ring blends from one setting to the next as a section scrolls in, and
 * every number eases there.
 *
 * Units are the scene's: the camera sits 5 units from the ring's centre with a 35 degree field of
 * view, so the screen is about 3.15 units tall at the centre; the ring has radius 1 before `scale`.
 */
export interface StageConfig {
  set: StageSet
  /** 'ring' (the default) or 'array' (the units section: a tilted column of covers down the right half) */
  layout?: StageLayout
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
  /**
   * how far each card is twisted within its own plane around the ring: 1 (the default) is a full
   * turn, -180 to +180 degrees; lower keeps most cards near upright
   */
  twist?: number
  /** 0 (the default): every card in a plane through the ring's axis, like a rolodex; 1: facing outwards, like a carousel */
  face?: number
  /**
   * how far every card turns to its pose on the browse section's ring: upright, part way between
   * the ring's own turn and the viewer, 0 (the default) to 1 (the browse section: no card is ever
   * seen edge on there)
   */
  facing?: number
  /** the unit names show beside their groups of cards */
  labels?: boolean
  /** the ring is the subject here (no text on screen): hovering or tapping a card opens it */
  browse?: boolean
}

/** A published lesson as a card on the ring and in its caption. Built by stageLessons(). */
export interface StageLesson {
  id: string
  unitId: string
  unitSlug: string
  /** "Unit 1" */
  unitLabel: string
  /** the unit's title, shortened for the label beside its group ("Exponential & Logarithmic") */
  unitShort: string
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

/** A group of neighbouring cards of one unit (stageGroups). */
export interface StageGroup {
  unitId: string
  /** "Unit 1 · Derivatives" */
  label: string
  /** "Unit 1": the label on a phone, where the whole one would crowd the small ring */
  unit: string
  /** "Derivatives": the rest of the label */
  name: string
  /** the first and last card (indices into the lessons) */
  first: number
  last: number
}

/** A rectangle in CSS pixels from the viewport's top left. */
export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * A lesson's cover as a cell of the prebuilt atlas image (media/covers/atlas.webp), in the
 * image's own pixels.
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
 * The caption beside the card that is open on the ring (hovered or tapped in the browse section):
 * its lesson, and whether it is on (its card open far enough; it is the keyboard's link, and shows
 * only while it has keyboard focus, the card carrying its title on its face). The engine places it
 * beside the card each frame.
 */
export interface CaptionState {
  lesson: StageLesson
  shown: boolean
}
