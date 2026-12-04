/**
 * The ring itself (three.js). Loaded lazily by StageProvider after the first paint, so three never
 * reaches the entry chunk. One InstancedMesh with one card per published lesson (in unit groups,
 * stageMath cardSlots), one draw call, our own shader (shaders.ts). Each frame:
 * - the section settings ease towards the scroll's blend (the store's StageFrame), so the ring
 *   morphs continuously from one section's setting to the next, ring to array and back;
 * - every card's pose comes from stageMath's CardPoser: its place on the ring and in the array
 *   (with its neighbours making room for an open card), blended by the layout, then grown in place
 *   by how open it is, its orientation never jumping from one frame to the next;
 * - the cards are sorted back to front (open cards last) and written to the instance buffers;
 *   while no page text is on screen (the browse section's hold) the ring sheds its dim (ringBright);
 * - the unit labels and the open card's caption are placed beside their cards (HTML, aria-hidden
 *   labels kept off the page's text, off each other and off every open card; the caption is a link,
 *   kept off the other cards, shown only while it has keyboard focus).
 *
 * Opening a card: in the browse section (hoverAllowed), a resting mouse over a card, or a tap,
 * opens it in place: it grows, comes a little forward and turns towards the viewer, its neighbours
 * ease apart, the ring slows, its play overlay (the lesson, its title and "Watch lesson") fades in on
 * the card itself and its teaser plays on it (a video texture, one at a time; not with reduced motion
 * or Save-Data). Hover follows stageMath stepHover.
 * In the units array beside the text (from 768 px, a mouse, while the units section holds the
 * ring) a mouse resting on a card opens it the same way, where it is: the array keeps still under
 * the mouse, the card stays right of the text column (kept inside that part of the screen), and the
 * units list marks its row (onPoint), which makes it the active lesson. Everywhere else cards open
 * only from a lesson row (focusLesson), and only while one section's setting holds the ring (no
 * transition under way): in the array, which slides the card to the middle, or in place on a ring,
 * which turns it into view.
 *
 * The array's open card (from a row or the mouse) carries the same play overlay on its face
 * (cardOverlay.ts, drawn by the shader, so it moves, turns and fades with the card, as in the browse
 * section); a click on it (any button that opens links, ctrl, cmd or shift for a new tab) or a tap on
 * it on a wide touch screen opens its lesson. On a phone the array is a dimmed band behind the text:
 * no overlay and no taps there (the rows are the links). In the browse section the caption beside
 * the open card stays the link for the keyboard: it shows only while it has keyboard focus
 * (stage.css), since the card already carries the title.
 */
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  VideoTexture,
  WebGLRenderer,
  type Texture,
} from 'three'
import { buildAtlas } from './atlas'
import { CARD_OVERLAY, drawCardOverlay, overlayShown, type OverlayFonts } from './cardOverlay'
import { HOVER_INTENT, newPointerTrail, pushPointer, travels } from './hoverIntent'
import { stageGroups } from './lessons'
import { createTextObstacles } from './obstacles'
import { createPickTest } from './pick'
import { FRAGMENT_SHADER, SHADE, VERTEX_SHADER } from './shaders'
import {
  ARRAY_HOVER,
  arrayFrame,
  arrayKeepZone,
  blendConfigs,
  BROWSE_FACE,
  BROWSE_MIN,
  boxQuadGap,
  browseZone,
  CAMERA,
  CARD_SPRING,
  CardPoser,
  cardQuad,
  cardSlots,
  CONFIG_FIELDS,
  configKey,
  configVector,
  easeInOutCubic,
  fadeToward,
  fitShape,
  focusMargins,
  holdBack,
  HOVER,
  hoverAllowed,
  keepsOpen,
  IDLE,
  LABEL_TEXT_CLEAR,
  labelOn,
  lessonIndicesForSet,
  mix,
  newHoverState,
  newPose,
  parseCssRgb,
  placeCaption,
  projectPoint,
  quadArea,
  quadBounds,
  quadContains,
  quadDistance,
  quatRotate,
  RING,
  ringBright,
  ringCardPose,
  ringShape,
  RING_BRIGHT,
  facingEnds,
  SETTLED_MIN,
  SHIFT_SPRING,
  smoothstep,
  SPRING,
  stepHover,
  stepSpring,
  textClearance,
  wrapCentred,
  type ArrayFrame,
  type BottomChrome,
  type CaptionAvoid,
  type CaptionPlace,
  type HoverInput,
  type Margins,
  type RingMotion,
  type RingShape,
  type ScreenPoint,
  type Vec3,
  type Viewport,
} from './stageMath'
import type { StageFrame } from './store'
import type { CaptionState, Rect, StageLesson, StageSet } from './types'

export interface StageEngine {
  /** the scroll's blend of the page's settings; null hides the ring (it sleeps once the layer has faded out) */
  setFrame(frame: StageFrame | null): void
  setReducedMotion(reduced: boolean): void
  /** open a lesson's card in place from a lesson row, or let it go back (null); `open` false: the array only centres on it */
  focusLesson(lessonId: string | null, open?: boolean): void
  /** the pointer is over the caption, or its link has keyboard focus: keep the card open */
  holdCaption(kind: 'pointer' | 'focus', on: boolean): void
  /**
   * the units array's open card on screen (px, viewport: its box as drawn and where it is growing
   * to), written to `out`; false when the array has none (hover intent: a mouse heading for it
   * keeps it and its row active, hoverIntent.ts)
   */
  openCardBox(out: Rect): boolean
  dispose(): void
}

export interface StageEngineOptions {
  /** the fixed layer the engine puts its canvas in */
  container: HTMLElement
  lessons: readonly StageLesson[]
  reducedMotion: boolean
  /** the caption beside the open card, and one label per unit group (stageGroups order): the engine places them each frame */
  dom: { caption(): HTMLElement | null; labels(): readonly (HTMLElement | null)[] }
  /** the caption's lesson, and whether it shows (null: none) */
  onCaption(state: CaptionState | null): void
  /** the lesson whose card the mouse has opened in the units array, or null (the units list marks its row) */
  onPoint?(lessonId: string | null): void
  /** a click on an open card (or a second tap on it): go to its lesson, in a new tab when asked (ctrl, cmd or shift) */
  onOpen(lesson: StageLesson, newTab: boolean): void
  /** WebGL failed: show the static collage instead */
  onFail(): void
}

type Mode = 'hover' | 'touch'

/** only a mouse that moved this recently opens a card (not one resting while the page scrolls or the ring turns under it) */
const INTENT_MS = 700
/** the caption fades out (stage.css) before it takes the next card */
const CAPTION_SWAP_MS = 170
/** the caption fades in once its card is this far open */
const CAPTION_AT = 0.5
/** a card seen this edge on (less than this many px squared on screen) is not picked */
const MIN_PICK_AREA = 900
/** a tap this near a card (px) opens it: the nearest card, when the tap is on none */
const TAP_SLOP = 20
/** a touch that moves further than this (px) before it lifts is not a tap */
const TAP_MOVE = 10
/** an open card in the browse section stays this far inside it (px, top and bottom) */
const KEEP_IN_PAD = 8
const REVEAL_SEC = 2
const REVEAL_AGAIN_SEC = 1.2
/** after the ring is hidden, keep drawing while the layer fades out, then sleep */
const SLEEP_AFTER_HIDE_MS = 500
/** reduced motion: the ring holds this pose, and a new setting comes in as a quick crossfade */
const STILL = { ringPhase: 0.55, twistPhase: 0.12 }
const REDUCED_FADE_SEC = 0.16
/** pointer parallax, radians at the screen's edge */
const PARALLAX = { yaw: 0.05, pitch: 0.035 }
/** the ring turns this much slower while a card is open */
const SLOW_WHILE_OPEN = 0.15
/** a ring turning an open card into view (rate per second) */
const STEER_RATE = 1.4
/** px between a unit's label and the top of its group's cards on the ring, or the corner of its first card in the array */
const LABEL_GAP = 6
/** tan of half the camera's vertical field of view */
const TAN_HALF_FOV = Math.tan(((CAMERA.fovY / 2) * Math.PI) / 180)
/** px over which a label turns off as it reaches the header or the tab bar */
const LABEL_EDGE = 12
/** px kept between two labels, and between a label and an open card that is not its own */
const LABEL_PAD = 8
/** a label fades out at once within this many px of an open card's edge as drawn (it has already begun to fade as the card began to grow towards it) */
const LABEL_OPEN_FADE = 4
/** the teaser starts once its card has been open this long, and fades in over this */
const VIDEO_DWELL_MS = 300
const VIDEO_FADE_SEC = 0.35
/**
 * play overlays at once (one texture each): the open card's, and the ones closing as the active
 * lesson moves on, so each fades with its own card and none swaps text while it shows
 */
const OVER_SLOTS = 3
/** an overlay is drawn again when its card's width on screen changes by more than this share */
const OVER_REDRAW = 1 / 6
/** an open card in the array this open (or more) takes the pointer over its neighbours' places, and a click or tap on it opens its lesson */
const ARRAY_OPEN_AT = 0.5

interface NetworkInformationLike {
  saveData?: boolean
}

function saveDataOn(): boolean {
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection?.saveData === true
}

function noopEngine(): StageEngine {
  return { setFrame() {}, setReducedMotion() {}, focusLesson() {}, holdCaption() {}, openCardBox: () => false, dispose() {} }
}

function colourViaCanvas(value: string): [number, number, number] | null {
  const c = document.createElement('canvas')
  c.width = 1
  c.height = 1
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.fillStyle = '#000'
  ctx.fillStyle = value
  ctx.fillRect(0, 0, 1, 1)
  const d = ctx.getImageData(0, 0, 1, 1).data
  return [d[0] / 255, d[1] / 255, d[2] / 255]
}

/** The page colour (--color-canvas), so the ring sits on the page in either theme. */
function readCanvasColour(): [number, number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim()
  const fromToken = raw ? (parseCssRgb(raw) ?? colourViaCanvas(raw)) : null
  return fromToken ?? parseCssRgb(getComputedStyle(document.body).backgroundColor) ?? [0.43, 0.43, 0.43]
}

export function createStageEngine(opts: StageEngineOptions): StageEngine {
  const { container, lessons } = opts
  const N = lessons.length
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  let reduced = opts.reducedMotion

  const canvas = document.createElement('canvas')
  canvas.className = 'tg-stage-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  container.prepend(canvas)
  // the phone tab bar's height as the page states it (--app-tabbar-h: 0 when hidden, safe area included)
  const tabBarProbe = document.createElement('div')
  tabBarProbe.className = 'tg-stage-probe'
  container.appendChild(tabBarProbe)

  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'default' })
  } catch {
    canvas.remove()
    tabBarProbe.remove()
    setTimeout(opts.onFail, 0)
    return noopEngine()
  }
  renderer.debug.onShaderError = () => opts.onFail()
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2)

  const scene = new Scene()
  const camera = new PerspectiveCamera(CAMERA.fovY, 1, 0.1, 100)
  camera.position.set(0, 0, CAMERA.z)
  camera.updateMatrixWorld()

  // ---- the cards' places: one per lesson, in unit groups ----
  const slots = cardSlots(lessons.map((l) => l.unitId))
  const groups = stageGroups(lessons)
  const G = groups.length
  // each set's cards, worked out once
  const setMembers = new Map<string, Uint8Array>()
  function membersOf(set: StageSet): Uint8Array {
    const key = typeof set === 'object' ? `unit:${set.unit}` : set
    let m = setMembers.get(key)
    if (!m) {
      m = new Uint8Array(N)
      for (const i of lessonIndicesForSet(lessons, set)) m[i] = 1
      setMembers.set(key, m)
    }
    return m
  }

  // ---- cards ----
  const geometry = new BoxGeometry(RING.cardW, RING.cardH, RING.cardT)
  const cardData = new Float32Array(N * 4)
  const shadeData = new Float32Array(N * 2)
  const cardAttr = new InstancedBufferAttribute(cardData, 4).setUsage(DynamicDrawUsage)
  const shadeAttr = new InstancedBufferAttribute(shadeData, 2).setUsage(DynamicDrawUsage)
  geometry.setAttribute('aCard', cardAttr)
  geometry.setAttribute('aShade', shadeAttr)

  let textureDirty = false
  let atlasReady = false
  const atlas = buildAtlas(lessons, { maxSize: renderer.capabilities.maxTextureSize, small: coarse }, () => {
    textureDirty = true
    wake()
  })
  const texture = new CanvasTexture(atlas.canvas)
  // the shader indexes the atlas from its top left and works in the covers' own sRGB values
  texture.flipY = false
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())

  const L = atlas.layout
  const uniforms = {
    uAtlas: { value: texture as Texture },
    uVideo: { value: texture as Texture },
    uGrid: { value: new Vector3(L.cols, (L.cellW + 2 * L.gutter) / L.width, (L.cellH + 2 * L.gutter) / L.height) },
    uCell: { value: new Vector4(L.gutter / L.width, L.gutter / L.height, L.cellW / L.width, L.cellH / L.height) },
    uBg: { value: new Vector3(0.43, 0.43, 0.43) },
    uCardSize: { value: new Vector2(RING.cardW, RING.cardH) },
    uDepthRange: { value: new Vector2(2, 8) },
    uDim: { value: 0.5 },
    uBright: { value: 0 },
    uSpot: { value: 0 },
    uTime: { value: 0 },
    uGrain: { value: SHADE.grain * 2 },
    uReveal: { value: 0 },
    uFade: { value: 1 },
    uBevel: { value: RING.cardH * 0.22 },
    uVideoSlot: { value: -10 },
    uVideoMix: { value: 0 },
    uOver0: { value: texture as Texture },
    uOver1: { value: texture as Texture },
    uOver2: { value: texture as Texture },
    uOverCard: { value: new Vector3(-10, -10, -10) },
    uOverMix: { value: new Vector3(0, 0, 0) },
    uOverShare: { value: CARD_OVERLAY.share },
  }
  const material = new ShaderMaterial({ uniforms, vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, transparent: true })
  const mesh = new InstancedMesh(geometry, material, Math.max(1, N))
  mesh.count = N
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)

  // ---- per-card state ----
  const open = new Float64Array(N)
  const openV = new Float64Array(N)
  const emph = new Float64Array(N).fill(1)
  const emphV = new Float64Array(N)
  const emphT = new Float64Array(N).fill(1)
  const lit = new Float64Array(N)
  const poser = new CardPoser(slots)
  const poses = poser.poses
  const quads = new Float64Array(N * 8)
  const quadOk = new Uint8Array(N)
  /** each open card's quad once fully open (poser.full): the labels keep off it as it grows */
  const fullQuads = new Float64Array(N * 8)
  const fullOk = new Uint8Array(N)
  /** each card's quad where it rests (before it opens): what hover picks, so the pointer resting on a card's place opens it */
  const restQuads = new Float64Array(N * 8)
  const restOk = new Uint8Array(N)
  /** the resting cards, back to front */
  const restOrder = Array.from({ length: N }, (_, i) => i)
  const restKey = new Float64Array(N)
  const byRestDepth = (a: number, b: number) => restKey[a] - restKey[b]
  /** each card's box on screen (left, top, right, bottom), for the caption to keep off */
  const boxes = new Float64Array(N * 4)
  const order = Array.from({ length: N }, (_, i) => i)
  const sortKey = new Float64Array(N)
  /** back to front, open cards last */
  const byDepth = (a: number, b: number) => sortKey[a] - sortKey[b]
  const ringPose = newPose()
  /** where an open card in the browse section must stay (keepInside) */
  const keepZone: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const keep = { vp: { width: 1, height: 1 } as Viewport, zone: keepZone }
  /** whether cards opened in the browse section are kept inside it: while one is open there, and until every card has closed */
  let keeping = false
  /** where an open card in the units array must stay: right of the text column, below the header (keepInside) */
  const arrayZone: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const keepArray = { vp: { width: 1, height: 1 } as Viewport, zone: arrayZone }

  // ---- the setting, sprung ----
  const F = CONFIG_FIELDS.length
  const BROWSE_K = CONFIG_FIELDS.indexOf('browse')
  const LAYOUT_K = CONFIG_FIELDS.indexOf('layout')
  /** whether the array's slide has a target yet (it keeps it while the cards morph to or from the array) */
  let shiftSet = false
  const values = new Float64Array(F)
  const velocities = new Float64Array(F)
  const target = new Float64Array(F)
  /** the blend of the settings whose cards do not face the viewer (StageBlend.rest), sprung alike: what the cards turn from */
  const restValues = new Float64Array(F)
  const restVelocities = new Float64Array(F)
  const restTarget = new Float64Array(F)
  let hasTarget = false
  let lastFrame: StageFrame | null = null
  /** the dominant setting's share of the scroll's blend: lesson rows open cards only at 1 (SETTLED_MIN) */
  let settled = 1
  /** scalars: 0 greyscale, 1 the array's slide */
  const sc = new Float64Array(2)
  const scV = new Float64Array(2)
  const scT = new Float64Array(2)
  let dominantKey = ''
  let dominantUnit: number[] | null = null
  const shape = ringShape(values)
  const restShapeOut = ringShape(values)
  const facedShapeOut = ringShape(values)
  const motion: RingMotion = { ringPhase: STILL.ringPhase, twistPhase: STILL.twistPhase, yaw: 0, pitchOffset: 0 }
  let speedMul = 1
  let browseEl: HTMLElement | null = null
  /** the units section (its setting the array), where a mouse over a card opens it */
  let arrayEl: HTMLElement | null = null
  /**
   * whether the units array holds the ring (ARRAY_HOVER.layout, by the scroll and as sprung) on a
   * wide screen: a click on its open card opens the lesson
   */
  let arrayFormed = false
  /** whether the mouse may open a card in the array now: arrayFormed, with a mouse (each card once it is near its place, mayOpen) */
  let arrayNow = false
  /**
   * the browse section's share of the blend where the page is scrolled now (not sprung): cards open
   * by the scroll position, so a tap works as soon as the section holds the ring, and nothing opens
   * once the page has scrolled on to text
   */
  let browseNow = 0
  let zone: Rect | null = null
  let frameA: ArrayFrame = arrayFrame({ width: 1, height: 1 })

  // reduced motion: a new setting fades the ring out, jumps, and fades it in
  let fadeDir = 0
  let fade = 1

  // ---- lifecycle ----
  let visible = false
  let hiddenAt = -Infinity
  let disposed = false
  let contextLost = false
  let raf = 0
  let lastNow = performance.now()
  let clock = 0
  let revealT = 0
  let revealDur = REVEAL_SEC
  let vp: Viewport = { width: 1, height: 1 }
  const margins: Margins = focusMargins(vp)
  const chrome: BottomChrome = { belowVisible: 0, bar: 0 }
  let sizeDirty = true
  let lastWindowWidth = window.innerWidth
  let bgDirty = true
  let failTimer = 0

  // ---- open cards and the pointer ----
  /** the card opened by hover or tap (browse section), and how */
  let presented = -1
  let presentedMode: Mode = 'hover'
  let presentedScrollY = 0
  /** the open card was opened in the units array (not the browse section) */
  let presentedInArray = false
  /** the lesson last told to the units list as opened in the array (onPoint) */
  let pointedCard = -1
  /** the array keeps its slide where it is after a card opened in it closes, until a lesson row asks for another card */
  let holdShift = false
  /** the card a lesson row asks for: the array centres on it, and it opens if `externalOpen` */
  let external = -1
  let externalOpen = true
  const hold = { pointer: false, focus: false }
  const hover = newHoverState()
  const pointer = { x: 0, y: 0, inside: false, type: '', eligible: false, stale: false, movedAt: -Infinity }
  /** the section where the pointer may open a card, as last seen (hoverSection) */
  let pointerSection: HTMLElement | null = null
  /**
   * the card whose resting place the mouse last moved onto (-1 none): it counts as rested on while
   * it stays under the resting mouse, so it opens once it may (the units array formed as the page
   * scrolled on), while a card the ring or the array carries under a resting mouse does not
   */
  let aimed = -1
  /** the mouse's last moves, for hover intent in the units array (hoverIntent.ts) */
  const trail = newPointerTrail()
  /** the array's open card's box this frame, what a travelling mouse heads for (openCardBox) */
  const intentBox: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const intentFull: Rect = { left: 0, top: 0, width: 0, height: 0 }
  /** a touch on its way to being a tap: where it went down, the card drawn under it then (-1 none) and whether that card could open there */
  let tap: { id: number; x: number; y: number; t: number; card: number; ok: boolean } | null = null
  /** the kind of pointer that last went down (a click after a touch is the tap's, handled on pointerup) */
  let downType = ''
  /** the browse section shows a pointer cursor over a card a click opens */
  let cursorEl: HTMLElement | null = null
  const pick = createPickTest()

  // ---- the caption ----
  let capCard = -1
  let capShown = false
  let capSwapAt = 0
  const capSize = { width: 0, height: 0 }
  const capBox: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const capAt: CaptionPlace = { left: 0, top: 0, side: 'right', slot: -1 }
  const capAvoid: CaptionAvoid = { boxes, count: N, skip: -1, prev: -1 }
  const scratchBox: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const browseBox: Rect = { left: 0, top: 0, width: 0, height: 0 }
  const zoneBox: Rect = { left: 0, top: 0, width: 0, height: 0 }
  let capLeft = NaN
  let capTop = NaN
  let capSide = ''

  // ---- the labels ----
  const labelW = new Float64Array(G)
  const labelH = new Float64Array(G)
  /** where each label goes this frame, how much it wants to show, its depth, and what it shows now */
  const labelNX = new Float64Array(G)
  const labelNY = new Float64Array(G)
  const labelWant = new Float64Array(G)
  const labelDepth = new Float64Array(G)
  const labelX = new Float64Array(G).fill(NaN)
  const labelY = new Float64Array(G).fill(NaN)
  const labelO = new Float64Array(G)
  /** whether each label is on (stageMath labelOn: shown or hidden, with hysteresis, never left part way) */
  const labelShown = new Uint8Array(G)
  /** how far each label is from page text this frame (px, up to the clearance it needs) */
  const labelClear = new Float64Array(G)
  /** how far each label is from the nearest open card as drawn this frame (px) */
  const labelCardGap = new Float64Array(G).fill(Infinity)
  const labelWritten = new Float64Array(G).fill(-1)
  const labelOrder = Array.from({ length: G }, (_, g) => g)
  const labelRank = new Float64Array(G)
  const byLabelRank = (a: number, b: number) => labelRank[a] - labelRank[b]
  const placedBoxes = new Float64Array(G * 4)
  let labelsMeasured = false
  const obstacles = createTextObstacles()
  const anchorArray: Vec3 = [0, 0, 0]
  const onScreen: ScreenPoint = { x: 0, y: 0, depth: 0 }
  const side: Vec3 = [0, 0, 0]

  // ---- the teaser ----
  let video: HTMLVideoElement | null = null
  let videoTexture: VideoTexture | null = null
  let videoCard = -1
  let videoReady = false
  let videoMix = 0
  let videoWantSince = 0
  let videoWant = -1

  // ---- the play overlay on an open card (the array's, the browse section's) ----
  /** the card each overlay texture is drawn for (-1: none), and the card's width on screen it was drawn at (px) */
  const overCard = new Int32Array(OVER_SLOTS).fill(-1)
  const overPx = new Float64Array(OVER_SLOTS)
  const overTex: (CanvasTexture | null)[] = Array.from({ length: OVER_SLOTS }, () => null)
  const overUniform = [uniforms.uOver0, uniforms.uOver1, uniforms.uOver2]
  /** this frame's card and share shown for each overlay (the shader's uOverCard, uOverMix) */
  const overAt = new Float64Array(OVER_SLOTS)
  const overShow = new Float64Array(OVER_SLOTS)
  let overFonts: OverlayFonts | null = null

  function running(): boolean {
    return !disposed && !contextLost && !document.hidden && hasTarget && (visible || performance.now() - hiddenAt < SLEEP_AFTER_HIDE_MS)
  }

  let inFrame = false
  let wokenInFrame = false

  function wake() {
    if (inFrame) {
      wokenInFrame = true
      return
    }
    if (raf || !running()) return
    lastNow = performance.now()
    raf = requestAnimationFrame(frame)
  }

  function applySize() {
    sizeDirty = false
    vp = { width: canvas.clientWidth || window.innerWidth, height: canvas.clientHeight || window.innerHeight }
    renderer.setPixelRatio(pixelRatio())
    renderer.setSize(vp.width, vp.height, false)
    camera.aspect = vp.width / vp.height
    camera.updateProjectionMatrix()
    frameA = arrayFrame(vp)
    labelsMeasured = false
  }

  const clearColour = new Color()
  function readBackground() {
    bgDirty = false
    const [r, g, b] = readCanvasColour()
    clearColour.setRGB(r, g, b, SRGBColorSpace)
    renderer.setClearColor(clearColour, 1)
    uniforms.uBg.value.set(r, g, b)
    pick.clear()
  }

  /**
   * What hides the bottom of the canvas: the canvas is 100lvh tall, so while a phone's toolbar
   * shows, its bottom is below the visible viewport, and the tab bar is fixed to the visible bottom.
   */
  function bottomChrome(): BottomChrome {
    const seen = window.visualViewport?.height ?? window.innerHeight
    chrome.belowVisible = Math.max(0, vp.height - seen)
    chrome.bar = tabBarProbe.offsetHeight
    return chrome
  }

  // ---- the setting from the store ----
  function applyTargets(frameIn: StageFrame) {
    const blend = frameIn.blend
    const dom = blend.dominant
    const vec = reduced ? configVector(dom) : blend.vector
    for (let k = 0; k < F; k++) target[k] = vec[k]
    const restVec = reduced ? blendConfigs([], 1, dom)?.rest ?? vec : blend.rest
    for (let k = 0; k < F; k++) restTarget[k] = restVec[k]
    settled = blend.settled
    emphT.fill(0)
    let mono = 0
    const sets = reduced ? [{ set: dom.set, weight: 1 }] : blend.sets
    for (const s of sets) {
      const m = membersOf(s.set)
      for (let i = 0; i < N; i++) if (m[i]) emphT[i] += s.weight
      if (s.set === 'mono') mono += s.weight
    }
    scT[0] = mono
    dominantUnit = typeof dom.set === 'object' ? lessonIndicesForSet(lessons, dom.set) : null
  }

  function snapAll() {
    values.set(target)
    velocities.fill(0)
    restValues.set(restTarget)
    restVelocities.fill(0)
    emph.set(emphT)
    emphV.fill(0)
    sc[0] = scT[0]
    scV[0] = 0
    // a jump: the cards take the short way to their new places
    poser.reset()
  }

  // ---- opening cards ----
  function present(card: number, mode: Mode) {
    hover.open = mode === 'hover' ? card : -1
    if (hover.held?.card === card) hover.held = null
    if (presented === card) {
      presentedMode = mode
      return
    }
    presented = card
    presentedMode = mode
    presentedScrollY = window.scrollY
    presentedInArray = arrayNow && mode === 'hover'
    hover.leaveSince = 0
    hover.candidate = -1
    syncPointed()
    wake()
  }

  /** Tells the units list which card the mouse has opened in the array (none once it goes back). */
  function syncPointed() {
    const card = presented >= 0 && presentedInArray ? presented : -1
    if (card === pointedCard) return
    // the array stays where it is while the mouse is over it, and until a row asks for another card
    if (pointedCard >= 0 && card < 0) holdShift = true
    pointedCard = card
    opts.onPoint?.(card >= 0 ? lessons[card].id : null)
  }

  /** Lets the hovered or tapped card go back; `holdIt`: Escape or a scroll, so it does not open again straight under a resting pointer (stageMath pickPastHeld). */
  function release(holdIt: boolean) {
    if (presented < 0) return
    hover.open = presentedMode === 'hover' ? presented : -1
    if (holdIt) holdBack(hover, pointer.x, pointer.y, pointer.inside)
    else {
      hover.open = -1
      hover.candidate = -1
      hover.leaveSince = 0
    }
    presented = -1
    hold.pointer = false
    hold.focus = false
    syncPointed()
    wake()
  }

  function focusLesson(lessonId: string | null, openIt = true) {
    const card = lessonId === null ? -1 : lessons.findIndex((l) => l.id === lessonId)
    // a row asking for another card than the one the mouse had open in the array: the array slides to it
    if (card !== external && card !== pointedCard) holdShift = false
    external = card
    externalOpen = openIt
    wake()
  }

  // ---- picking ----
  /** The topmost card drawn under (x, y) on screen, -1 for none (cards seen nearly edge on are skipped). */
  function cardAt(x: number, y: number): number {
    if (!atlasReady || !mesh.visible || uniforms.uReveal.value < 0.5) return -1
    for (let k = N - 1; k >= 0; k--) {
      const i = order[k]
      if (!quadOk[i] || quadArea(quads, i * 8) < MIN_PICK_AREA) continue
      if (quadContains(quads, x, y, i * 8)) return i
    }
    return -1
  }

  /** The card a tap at (x, y) is on: the topmost one drawn there, else the nearest within TAP_SLOP px; -1 for none. */
  function cardNear(x: number, y: number): number {
    const on = cardAt(x, y)
    if (on >= 0 || !atlasReady || !mesh.visible || uniforms.uReveal.value < 0.5) return on
    let best = -1
    let bestD = TAP_SLOP
    for (let i = 0; i < N; i++) {
      if (!quadOk[i] || quadArea(quads, i * 8) < MIN_PICK_AREA) continue
      const d = quadDistance(quads, x, y, i * 8)
      if (d <= bestD) {
        best = i
        bestD = d
      }
    }
    return best
  }

  /** The topmost card whose resting place (before it opens) is under (x, y), -1 for none: what a resting mouse opens. */
  function restingAt(x: number, y: number): number {
    if (!atlasReady || !mesh.visible || uniforms.uReveal.value < 0.5) return -1
    for (let k = N - 1; k >= 0; k--) {
      const i = restOrder[k]
      if (!restOk[i] || quadArea(restQuads, i * 8) < MIN_PICK_AREA) continue
      if (quadContains(restQuads, x, y, i * 8)) return i
    }
    return -1
  }

  /** The topmost card at least ARRAY_OPEN_AT open whose drawn place is under (x, y), -1 for none. */
  function openCardAt(x: number, y: number): number {
    if (!atlasReady || !mesh.visible || uniforms.uReveal.value < 0.5) return -1
    // (open cards are drawn last, the most open on top)
    for (let k = N - 1; k >= 0; k--) {
      const i = order[k]
      if (!(open[i] >= ARRAY_OPEN_AT)) break
      if (quadOk[i] && quadContains(quads, x, y, i * 8)) return i
    }
    return -1
  }

  /**
   * The units array's open card under (x, y), when a click or tap there opens its lesson: a wide
   * screen, the units section holding the ring with its cards in place, the card well open (its play
   * overlay showing) and the ring showing through the page there; -1 for none.
   */
  function arrayCardAt(el: EventTarget | null, x: number, y: number): number {
    if (!arrayFormed || !arrayEl?.isConnected) return -1
    if (!(el instanceof Node) || !arrayEl.contains(el) || !pick.allows(el)) return -1
    return openCardAt(x, y)
  }

  /**
   * May this card open here: in the browse section, or (a mouse, not a tap) in the units array once
   * it is near its place there (ARRAY_HOVER), showing in that part of the screen where it rests (it
   * is kept inside it as it grows).
   */
  function mayOpen(card: number, touch = false): boolean {
    if (card < 0 || !restOk[card]) return false
    const rest = quadBounds(restQuads, scratchBox, card * 8)
    if (hoverAllowed(browseNow, zone, rest)) return true
    return !touch && arrayNow && poser.offSlot[card] <= ARRAY_HOVER.slot && hoverAllowed(1, arrayZone, rest)
  }

  /** The section where the pointer may open a card now: the browse section, the units section (its array), or none. */
  function hoverSection(): HTMLElement | null {
    if (browseNow >= BROWSE_MIN && zone !== null) return browseEl
    return arrayNow ? arrayEl : null
  }

  /**
   * The units array's open card on screen: the one the mouse opened there, else a lesson row's; its
   * box as drawn and where it is growing to (px, viewport), written to `out`. False when the array
   * does not hold the ring or none is open.
   */
  function openCardBox(out: Rect): boolean {
    if (!arrayNow) return false
    const card = presented >= 0 ? (presentedInArray ? presented : -1) : settled >= SETTLED_MIN && externalOpen ? external : -1
    if (card < 0 || !(open[card] > 0.02) || !quadOk[card]) return false
    quadBounds(quads, out, card * 8)
    if (fullOk[card]) {
      const f = quadBounds(fullQuads, intentFull, card * 8)
      const right = Math.max(out.left + out.width, f.left + f.width)
      const bottom = Math.max(out.top + out.height, f.top + f.height)
      out.left = Math.min(out.left, f.left)
      out.top = Math.min(out.top, f.top)
      out.width = right - out.left
      out.height = bottom - out.top
    }
    return true
  }

  function insideOpen(card: number, x: number, y: number): boolean {
    if (!quadOk[card]) return false
    const b = quadBounds(quads, scratchBox, card * 8)
    return x >= b.left - 10 && x <= b.left + b.width + 10 && y >= b.top - 10 && y <= b.top + b.height + 10
  }

  const hoverIn: HoverInput = {
    now: 0,
    active: false,
    inside: false,
    intent: false,
    x: 0,
    y: 0,
    under: -1,
    overOpen: false,
    holding: false,
    canOpen: mayOpen,
  }

  /** Hover in the browse section (stageMath stepHover). True while it waits for something. */
  function updatePointer(now: number): boolean {
    if (!visible || !atlasReady) {
      // (another page: what the mouse last moved onto no longer counts)
      aimed = -1
      return false
    }
    const section = hoverSection()
    const allowed = section !== null
    // where the mouse may open a card has changed (the units array formed, or the browse section came
    // in): what the resting mouse is over is worked out again, without waiting for it to move
    if (section !== pointerSection) {
      pointerSection = section
      pointer.stale = true
    }
    if (pointer.stale && pointer.inside && pointer.type === 'mouse') {
      pointer.stale = false
      pointer.eligible = eligibleTarget(document.elementFromPoint(pointer.x, pointer.y))
    }
    if (presented >= 0 && (!allowed || presentedInArray !== (section === arrayEl && section !== browseEl))) {
      // scrolled out of the section it opened in: the card goes back, and stays back under a resting pointer
      release(true)
      return false
    }
    const mouse = pointer.type === 'mouse' && pointer.inside
    hover.open = presented >= 0 && presentedMode === 'hover' ? presented : -1
    const before = hover.open
    hoverIn.now = now
    hoverIn.active = allowed && mouse && pointer.eligible
    hoverIn.inside = pointer.inside
    const resting = mouse ? restingAt(pointer.x, pointer.y) : -1
    const moved = now - pointer.movedAt <= INTENT_MS
    if (moved) aimed = resting
    else if (resting !== aimed) aimed = -1
    hoverIn.intent = moved || (aimed >= 0 && resting === aimed)
    hoverIn.x = pointer.x
    hoverIn.y = pointer.y
    // a resting mouse opens the card whose place it rests on, also where the open card has grown over
    // it; but in the units array the open card as drawn comes first (its play button may lie over a
    // neighbour's place), so the mouse on it makes it the one hovered
    const inArray = section === arrayEl && section !== browseEl
    hoverIn.under = hoverIn.active ? resting : -1
    if (hoverIn.active && inArray) {
      const drawn = openCardAt(pointer.x, pointer.y)
      if (drawn >= 0) hoverIn.under = drawn
    }
    hoverIn.overOpen = mouse && keepsOpen(before, hoverIn.under, before >= 0 && insideOpen(before, pointer.x, pointer.y))
    hoverIn.holding = hold.pointer || hold.focus
    // hover intent in the units array: the open card stays while the mouse travels (heading for it,
    // as from its row to its play button, or moving fast across the array), and another card opens
    // only once the mouse has rested on it, or moved slowly within it, for HOVER_INTENT.switchMs
    hoverIn.dwellMs = inArray ? HOVER_INTENT.switchMs : HOVER.dwellMs
    hoverIn.travelling = inArray && hoverIn.active && travels(trail, now, openCardBox(intentBox) ? intentBox : null, true)
    const waiting = stepHover(hover, hoverIn)
    if (hover.open !== before) {
      if (hover.open >= 0) present(hover.open, 'hover')
      else if (presented >= 0 && presentedMode === 'hover') {
        // the pointer left it: it closes, with no hold, so coming back opens it again
        presented = -1
        hold.pointer = false
        hold.focus = false
        syncPointed()
      }
    }
    return waiting
  }

  /** The card a click at (x, y) opens: the open card, else a card that may open there; -1 for none. */
  function cardToOpen(x: number, y: number): number {
    if (presented >= 0 && quadOk[presented] && quadContains(quads, x, y, presented * 8)) return presented
    const card = cardAt(x, y)
    return card >= 0 && mayOpen(card) ? card : -1
  }

  /** A pointer cursor exactly where a click opens a lesson (in the browse section only). */
  function updateCursor() {
    const mouse = pointer.inside && pointer.type === 'mouse' && pointer.eligible
    const section = hoverSection()
    const el = mouse && section !== null && cardToOpen(pointer.x, pointer.y) >= 0 ? section : null
    if (el === cursorEl) return
    if (cursorEl) cursorEl.style.cursor = ''
    if (el) el.style.cursor = 'pointer'
    cursorEl = el
  }

  // ---- each frame ----
  const m4 = new Matrix4()
  const v3 = new Vector3()
  const q4 = new Quaternion()
  const s3 = new Vector3()
  const poseInput = { shape, motion, frame: frameA, open, emph, shift: 0, rest: null as RingShape | null, faced: null as RingShape | null, keep: null as typeof keep | null, keepArray: null as typeof keepArray | null }
  /** the nearest and furthest resting card this frame (distance from the camera), for the browse ring's depth shading */
  let restNear = 0
  let restFar = 1

  function computePoses(dt: number) {
    poseInput.frame = frameA
    poseInput.shift = sc[1]
    // a card opened in the browse section grows only as far as the section's part of the screen
    // allows, moved in from an edge; so does a card closing there (as another opens, or after it),
    // in the last part known, so it never jumps back
    if (presented >= 0 && zone) {
      keep.vp = vp
      keepZone.left = margins.side
      keepZone.width = Math.max(1, vp.width - 2 * margins.side)
      keepZone.top = zone.top + KEEP_IN_PAD
      keepZone.height = Math.max(1, zone.height - 2 * KEEP_IN_PAD)
      keeping = true
    } else if (keeping) {
      let anyOpen = false
      for (let i = 0; i < N; i++) if (open[i] > 0.001) anyOpen = true
      keeping = anyOpen
    }
    poseInput.keep = keeping ? keep : null
    // and one open in the units array stays right of the text column, below the header (wide screens)
    poseInput.keepArray = frameA.narrow ? null : keepArray
    poser.compute(poseInput, reduced ? Infinity : dt)
    let dMin = Infinity
    let dMax = -Infinity
    restNear = Infinity
    restFar = -Infinity
    for (let i = 0; i < N; i++) {
      const p = poses[i]
      const depth = CAMERA.z - p.p[2]
      if (depth < dMin) dMin = depth
      if (depth > dMax) dMax = depth
      const restDepth = CAMERA.z - poser.bases[i].p[2]
      if (restDepth < restNear) restNear = restDepth
      if (restDepth > restFar) restFar = restDepth
      sortKey[i] = open[i] > 0.001 ? 1e6 + open[i] : -depth
      quadOk[i] = cardQuad(p, vp, quads, i * 8) ? 1 : 0
      const rest = poser.bases[i]
      restKey[i] = rest.p[2]
      restOk[i] = cardQuad(rest, vp, restQuads, i * 8) ? 1 : 0
      fullOk[i] = poser.fullOk[i] && cardQuad(poser.full[i], vp, fullQuads, i * 8) ? 1 : 0
    }
    restOrder.sort(byRestDepth)
    const reach = (Math.hypot(RING.cardW, RING.cardH) / 2) * Math.max(1, shape.scale * 1.6, frameA.s)
    uniforms.uDepthRange.value.set(Math.max(0.1, dMin - reach), dMax + reach)
    order.sort(byDepth)
  }

  function writeInstances(litAllowed: number) {
    const mono = sc[0]
    const band = frameA.narrow ? 1 : 0
    // on a phone the page's text covers most of the screen and the cards are drawn large: the whole
    // ring is a step darker there (not the browse section, where no text is)
    const phone = frameA.narrow ? mix(SHADE.phone, 1, shape.browse) : 1
    // the browse section's ring: the further a card, the dimmer (BROWSE_FACE.shade at the back), for depth
    const depthSpan = Math.max(1e-3, restFar - restNear)
    let spot = 0
    for (let i = 0; i < N; i++) {
      lit[i] = open[i] * litAllowed
      if (lit[i] > spot) spot = lit[i]
    }
    for (let k = 0; k < N; k++) {
      const i = order[k]
      const p = poses[i]
      v3.set(p.p[0], p.p[1], p.p[2])
      q4.set(p.q[0], p.q[1], p.q[2], p.q[3])
      s3.setScalar(p.s)
      m4.compose(v3, q4, s3)
      mesh.setMatrixAt(k, m4)
      cardData[k * 4] = i
      cardData[k * 4 + 1] = lit[i]
      cardData[k * 4 + 2] = mono
      cardData[k * 4 + 3] = 1
      shadeData[k * 2] = Math.min(1, open[i] * 3)
      // on a phone the band behind the text is darker still, all but its active card (stageContrast.test.ts checks both)
      const far = (CAMERA.z - poser.bases[i].p[2] - restNear) / depthSpan
      const depthShade = mix(1, BROWSE_FACE.shade, Math.min(1, Math.max(0, far)) * shape.browse * (1 - poser.morph[i]))
      shadeData[k * 2 + 1] = mix(SHADE.recede, 1, Math.min(1, emph[i])) * mix(1, SHADE.band, poser.morph[i] * band * (1 - open[i])) * phone * depthShade
    }
    uniforms.uSpot.value = spot
    mesh.instanceMatrix.needsUpdate = true
    cardAttr.needsUpdate = true
    shadeAttr.needsUpdate = true
  }

  // ---- labels ----
  /**
   * The unit labels: above each group on a ring, a tab on its first card in the array. Each one is
   * on or off (stageMath labelOn, with hysteresis, so a label at rest is shown or hidden, never left
   * faint) and its opacity eases there (fadeToward, about 0.2 s): off while the cards morph between
   * the ring and the array, near an open card (also where it is growing to, so the label fades as
   * the card starts to grow; a card of the label's own group on the ring has the label above it as
   * drawn, and in the array the tab rides on its first card), under the header or the tab bar, near
   * page text, or over a label nearer the viewer (the open card's group and the nearest group go
   * first). Near page text, a link or a control (obstacles.ts) it also fades with its distance from
   * it, at once, gone before it touches (textClearance): never over text, however fast the page
   * scrolls; and so it does at an open card's edge as drawn. True while a label is still fading.
   */
  function placeLabels(dt: number, now: number): boolean {
    const els = opts.dom.labels()
    // the labels come in late in a section's blend, once its setting has taken over
    const show = smoothstep((shape.labels - 0.65) / 0.35) * uniforms.uReveal.value * fade
    // and rest while the cards morph between the ring and the array (they would sweep across the page)
    const morphing = Math.min(shape.layout, 1 - shape.layout)
    // on a narrow screen the array is behind the text: no labels there
    const base = show * (1 - smoothstep(morphing / 0.12)) * (frameA.narrow ? 1 - shape.layout : 1)
    let anyShown = false
    for (let g = 0; g < G; g++) if (labelO[g] > 0) anyShown = true
    if (base <= 0.001 && !anyShown) {
      labelShown.fill(0)
      return false
    }

    // the most open card: its group's label goes first
    let openCard = -1
    for (let i = 0; i < N; i++) if (open[i] > 0.02 && (openCard < 0 || open[i] > open[openCard])) openCard = i
    if (!labelsMeasured && base > 0.001) {
      labelsMeasured = true
      for (let g = 0; g < G; g++) {
        labelW[g] = els[g]?.offsetWidth ?? 0
        labelH[g] = els[g]?.offsetHeight ?? 0
      }
    }
    obstacles.refresh(now)

    const layoutT = shape.layout
    for (let g = 0; g < G; g++) {
      labelWant[g] = 0
      labelCardGap[g] = Infinity
      if (base <= 0.001) continue
      const grp = slots.groups[g]
      // the ring: centred on the middle of the group, just above its topmost card on screen (a
      // group on the ring's side stands as a column of cards facing the viewer)
      const u = grp.mid + poser.pushAt(grp.mid, -1, true, open, frameA.narrow)
      ringCardPose(u, slots.ringLength, shape, motion, ringPose)
      const mid = projectPoint(ringPose.p, vp, onScreen)
      const ringX = mid.x
      const ringDepth = mid.depth
      let ringY = mid.y - (RING.cardH * ringPose.s * vp.height) / (2 * Math.max(0.2, mid.depth) * TAN_HALF_FOV * 2)
      for (let i = grp.first; i <= grp.last; i++) {
        if (restOk[i]) for (let k = 0; k < 4; k++) ringY = Math.min(ringY, restQuads[i * 8 + 2 * k + 1])
        // and above its open card as drawn, so it is never over it (it rises as the card grows)
        if (open[i] > 0.001 && quadOk[i]) for (let k = 0; k < 4; k++) ringY = Math.min(ringY, quads[i * 8 + 2 * k + 1])
      }
      // the array: a tab on the top left corner of the group's first card, as it is pushed and grown
      const first = poses[grp.first]
      side[0] = (-RING.cardW * first.s) / 2
      side[1] = (RING.cardH * first.s) / 2
      side[2] = 0
      quatRotate(first.q, side, side)
      anchorArray[0] = first.p[0] + side[0]
      anchorArray[1] = first.p[1] + side[1]
      anchorArray[2] = first.p[2] + side[2]
      const c = projectPoint(anchorArray, vp, onScreen)
      // centred above the group on the ring, left-aligned on the card's corner in the array
      const cx = mix(ringX - labelW[g] / 2, c.x, layoutT)
      const cy = mix(ringY, c.y, layoutT)
      // kept on screen sideways; faded out under the header and the tab bar
      const x = Math.round(Math.min(Math.max(cx, margins.side), vp.width - margins.side - labelW[g]))
      const y = Math.round(cy - labelH[g] - LABEL_GAP)
      labelNX[g] = x
      labelNY[g] = y
      const depth = mix(ringDepth, c.depth, layoutT)
      labelDepth[g] = depth
      // (off once it reaches the header or the tab bar: labels are on or off, so a narrow band will do)
      const edge = smoothstep((y - margins.top) / LABEL_EDGE) * smoothstep((vp.height - margins.bottom - labelH[g] - y) / LABEL_EDGE)
      const inView = depth > 0.2 ? edge : 0
      // never over an open card (growing or closing too): its own group's on the ring is below it
      // (above), and in the array the tab rides on its first card's corner; it keeps LABEL_PAD clear
      // of any other open card, as drawn and fully open, so it fades out as soon as the card starts
      // to grow towards it
      let overOpen = false
      let nearest = Infinity
      for (let j = 0; j < N; j++) {
        if (!(open[j] > 0.001)) continue
        const now = quadOk[j] ? boxQuadGap(x, y, labelW[g], labelH[g], quads, j * 8) : Infinity
        nearest = Math.min(nearest, now)
        const own = j >= grp.first && j <= grp.last && (layoutT < 0.5 || j === grp.first)
        if (own) {
          if (now < 1) overOpen = true
          continue
        }
        // the box round where it is and where it is growing to: its whole way there
        let l = Infinity
        let t = Infinity
        let r = -Infinity
        let bt = -Infinity
        for (let k = 0; k < 4; k++) {
          const o = j * 8 + 2 * k
          if (quadOk[j]) {
            l = Math.min(l, quads[o])
            r = Math.max(r, quads[o])
            t = Math.min(t, quads[o + 1])
            bt = Math.max(bt, quads[o + 1])
          }
          if (fullOk[j]) {
            l = Math.min(l, fullQuads[o])
            r = Math.max(r, fullQuads[o])
            t = Math.min(t, fullQuads[o + 1])
            bt = Math.max(bt, fullQuads[o + 1])
          }
        }
        if (now < LABEL_PAD || (x - LABEL_PAD < r && x + labelW[g] + LABEL_PAD > l && y - LABEL_PAD < bt && y + labelH[g] + LABEL_PAD > t)) overOpen = true
      }
      labelCardGap[g] = nearest
      // nor under the open card's caption (it is drawn over the labels; it shows only while it has
      // keyboard focus, the card carrying its title on its face)
      const underCaption =
        capShown &&
        hold.focus &&
        capSize.width > 0 &&
        x - LABEL_PAD < capLeft + capSize.width &&
        x + labelW[g] + LABEL_PAD > capLeft &&
        y - LABEL_PAD < capTop + capSize.height &&
        y + labelH[g] + LABEL_PAD > capTop
      labelWant[g] = underCaption || overOpen ? 0 : base * inView
      // who goes first where two would overlap: the open card's group, then the nearest; a label
      // already showing keeps its place a little longer, so two never swap back and forth
      const mine = openCard >= grp.first && openCard <= grp.last
      labelRank[g] = (mine ? -1e3 : 0) + depth - (labelO[g] > 0.5 ? 0.35 : 0)
    }
    labelOrder.sort(byLabelRank)
    let placed = 0
    let fading = false
    for (let r = 0; r < G; r++) {
      const g = labelOrder[r]
      const el = els[g]
      if (!el) continue
      const x = labelNX[g]
      const y = labelNY[g]
      const reach = LABEL_TEXT_CLEAR.touch + LABEL_TEXT_CLEAR.fade + 16
      labelClear[g] = labelWant[g] > 0.001 || labelO[g] > 0 || labelShown[g] ? obstacles.distance(x, y, labelW[g], labelH[g], reach) : reach
      // on or off, with hysteresis: a label at rest is shown or hidden, never left part way
      let on = labelOn(labelWant[g], labelClear[g], labelShown[g] === 1)
      if (on) {
        // over a label already placed (nearer, or the open card's group): this one gives way
        for (let k = 0; k < placed; k++) {
          const o = k * 4
          if (x - LABEL_PAD < placedBoxes[o + 2] && x + labelW[g] + LABEL_PAD > placedBoxes[o] && y - LABEL_PAD < placedBoxes[o + 3] && y + labelH[g] + LABEL_PAD > placedBoxes[o + 1]) {
            on = false
            break
          }
        }
        if (on) {
          const o = placed * 4
          placedBoxes[o] = x
          placedBoxes[o + 1] = y
          placedBoxes[o + 2] = x + labelW[g]
          placedBoxes[o + 3] = y + labelH[g]
          placed++
        }
      }
      labelShown[g] = on ? 1 : 0
      const want = on ? 1 : 0
      const next = fadeToward(labelO[g], want, dt)
      if (next !== want) fading = true
      labelO[g] = next < 0.005 && want === 0 ? 0 : next
      // near text it fades with the distance, straight away (not over time): only while it moves
      // past text, since a label that stays near text turns off; and at an open card's edge, should
      // the card outgrow the fade
      const shown = Math.min(labelO[g], textClearance(labelClear[g]), smoothstep(labelCardGap[g] / LABEL_OPEN_FADE))
      const opacity = shown < 0.005 ? 0 : shown
      // it moves with its group while it shows or fades
      const moved = opacity > 0 && (x !== labelX[g] || y !== labelY[g])
      if (Math.abs(opacity - labelWritten[g]) > 0.002 || moved) {
        el.style.opacity = opacity.toFixed(3)
        if (opacity > 0) {
          el.style.transform = `translate3d(${x}px, ${y}px, 0)`
          labelX[g] = x
          labelY[g] = y
        }
        labelWritten[g] = opacity
      }
    }
    return fading
  }

  // ---- the caption ----
  function emitCaption(card: number, shown: boolean) {
    const lesson = lessons[card]
    if (lesson) opts.onCaption({ lesson, shown })
  }

  function updateCaption(now: number) {
    // (the browse section's open card: its caption is the keyboard's link, its title is on the card;
    // the array's open card has only its play overlay, the rows being the links there)
    const want = presentedInArray ? -1 : presented
    if (want !== capCard) {
      if (capShown) {
        capShown = false
        emitCaption(capCard, false)
        capSwapAt = now + CAPTION_SWAP_MS
      } else if (now >= capSwapAt) {
        capCard = want
        capLeft = NaN
        capAt.slot = -1
        if (want >= 0) emitCaption(want, false)
        else opts.onCaption(null)
      }
    } else if (capCard >= 0 && !capShown && open[capCard] >= CAPTION_AT) {
      capShown = true
      emitCaption(capCard, true)
    }
  }

  function placeCaptionEl() {
    const el = opts.dom.caption()
    if (!el || capCard < 0 || !quadOk[capCard]) return
    capSize.width = el.offsetWidth
    capSize.height = el.offsetHeight
    if (!capSize.width) return
    // the other cards on screen, so the caption covers as little of them as it can
    for (let i = 0; i < N; i++) {
      const o = i * 4
      if (quadOk[i]) {
        quadBounds(quads, scratchBox, i * 8)
        boxes[o] = scratchBox.left
        boxes[o + 1] = scratchBox.top
        boxes[o + 2] = scratchBox.left + scratchBox.width
        boxes[o + 3] = scratchBox.top + scratchBox.height
      } else boxes[o] = boxes[o + 1] = boxes[o + 2] = boxes[o + 3] = 0
    }
    capAvoid.skip = capCard
    capAvoid.prev = capAt.slot
    quadBounds(quads, capBox, capCard * 8)
    const at = placeCaption(capBox, capSize, vp, margins, capAt, capAvoid)
    const left = Math.round(at.left)
    const top = Math.round(at.top)
    if (left !== capLeft || top !== capTop) {
      el.style.transform = `translate3d(${left}px, ${top}px, 0)`
      capLeft = left
      capTop = top
    }
    if (at.side !== capSide) {
      el.dataset.side = at.side
      capSide = at.side
    }
  }

  // ---- the teaser on the open card ----
  function ensureVideo(): HTMLVideoElement {
    if (video) return video
    const v = document.createElement('video')
    v.muted = true
    v.defaultMuted = true
    v.playsInline = true
    v.loop = true
    v.preload = 'none'
    v.setAttribute('aria-hidden', 'true')
    v.addEventListener('playing', () => {
      videoReady = true
      wake()
    })
    v.addEventListener('error', () => {
      videoReady = false
    })
    video = v
    const tex = new VideoTexture(v)
    tex.flipY = false
    tex.generateMipmaps = false
    tex.minFilter = LinearFilter
    tex.magFilter = LinearFilter
    videoTexture = tex
    return v
  }

  function updateVideo(now: number, dt: number): boolean {
    let want = -1
    let best = 0.92
    for (let i = 0; i < N; i++) {
      if (lit[i] >= best && lessons[i].teaser) {
        best = lit[i]
        want = i
      }
    }
    if (reduced || saveDataOn()) want = -1
    if (want !== videoWant) {
      videoWant = want
      videoWantSince = now
    }
    let busy = false
    if (videoCard >= 0 && videoCard !== want) {
      // fade out, then stop
      videoMix = Math.max(0, videoMix - dt / (VIDEO_FADE_SEC * 0.6))
      busy = true
      if (videoMix <= 0) {
        video?.pause()
        videoCard = -1
        videoReady = false
      }
    } else if (videoCard < 0 && want >= 0 && now - videoWantSince >= VIDEO_DWELL_MS) {
      const v = ensureVideo()
      const src = lessons[want].teaser ?? ''
      if (v.getAttribute('src') !== src) v.src = src
      videoReady = false
      v.currentTime = 0
      void v.play().catch(() => {
        videoReady = false
      })
      videoCard = want
      busy = true
    } else if (videoCard >= 0 && videoReady && videoMix < 1) {
      videoMix = Math.min(1, videoMix + dt / VIDEO_FADE_SEC)
      busy = true
    } else if (want >= 0 && videoCard < 0) busy = true
    uniforms.uVideo.value = videoReady && videoTexture ? videoTexture : texture
    uniforms.uVideoSlot.value = videoCard >= 0 && videoReady ? videoCard : -10
    uniforms.uVideoMix.value = videoReady ? videoMix : 0
    return busy
  }

  // ---- the play overlay on an open card (the array's, the browse section's) ----
  /** The page's fonts for the overlay; once they have loaded (they may still be on their way), every overlay is drawn again. */
  function overlayFonts(): OverlayFonts {
    if (overFonts) return overFonts
    const style = getComputedStyle(document.documentElement)
    const sans = style.getPropertyValue('--font-sans').trim() || 'system-ui, sans-serif'
    const display = style.getPropertyValue('--font-display').trim() || sans
    const fonts: OverlayFonts = { sans, display }
    overFonts = fonts
    const set = document.fonts
    if (set && !(set.check(`500 32px ${display}`) && set.check(`400 16px ${sans}`))) {
      Promise.all([set.load(`500 32px ${display}`), set.load(`400 16px ${sans}`)]).then(
        () => {
          if (disposed) return
          overPx.fill(0)
          wake()
        },
        () => {},
      )
    }
    return fonts
  }

  /** The card's width on screen fully open (px; its quad's top and bottom edges, averaged), 0 when not on screen. */
  function openWidth(card: number): number {
    const q = fullOk[card] ? fullQuads : quadOk[card] ? quads : null
    if (!q) return 0
    const o = card * 8
    return (Math.hypot(q[o + 2] - q[o], q[o + 3] - q[o + 1]) + Math.hypot(q[o + 4] - q[o + 6], q[o + 5] - q[o + 7])) / 2
  }

  /** Draws `card`'s overlay into `slot` for a card `px` wide on screen, at the screen's resolution. */
  function drawOverlay(slot: number, card: number, px: number) {
    const w = Math.min(1536, Math.max(512, Math.ceil((px * pixelRatio()) / 64) * 64))
    const h = Math.round(((w * RING.cardH) / RING.cardW) * CARD_OVERLAY.share)
    let tex = overTex[slot]
    if (tex) {
      const old = tex.image as HTMLCanvasElement
      if (old.width !== w || old.height !== h) {
        // a new size: a new texture (an uploaded texture keeps its size)
        tex.dispose()
        tex = null
      }
    }
    const canvas = tex ? (tex.image as HTMLCanvasElement) : document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawCardOverlay(ctx, lessons[card], px, overlayFonts())
    if (!tex) {
      tex = new CanvasTexture(canvas)
      tex.flipY = false
      tex.generateMipmaps = true
      tex.minFilter = LinearMipmapLinearFilter
      tex.magFilter = LinearFilter
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      overTex[slot] = tex
      overUniform[slot].value = tex
    }
    tex.needsUpdate = true
    overCard[slot] = card
    overPx[slot] = px
  }

  /**
   * The play overlays: one for each card open where no text is over it (`shown`: how far the units
   * array has formed beside the text, or how much the browse section holds the ring; 0 on a phone's
   * band and on any other ring), drawn once for its card and again only if its size on screen
   * changes a lot; each shows as its card opens and fades as it closes, with its own card. A card
   * that opens while three are still closing takes the least open one's.
   */
  function updateOverlays(shown: number) {
    const allowed = shown > 0.001 && atlasReady
    for (let s = 0; s < OVER_SLOTS; s++) {
      const c = overCard[s]
      if (c >= 0 && !(allowed && open[c] > 0.001)) overCard[s] = -1
    }
    if (allowed) {
      for (let i = 0; i < N; i++) {
        if (!(open[i] > 0.001)) continue
        const px = openWidth(i)
        if (px < 1) continue
        let slot = -1
        for (let s = 0; s < OVER_SLOTS; s++) if (overCard[s] === i) slot = s
        if (slot >= 0) {
          if (Math.abs(px - overPx[slot]) > overPx[slot] * OVER_REDRAW) drawOverlay(slot, i, px)
          continue
        }
        // a free slot, else the least open card's, if it is less open than this one
        for (let s = 0; s < OVER_SLOTS && slot < 0; s++) if (overCard[s] < 0) slot = s
        if (slot < 0) {
          let least = open[i]
          for (let s = 0; s < OVER_SLOTS; s++) {
            if (open[overCard[s]] < least) {
              least = open[overCard[s]]
              slot = s
            }
          }
        }
        if (slot >= 0) drawOverlay(slot, i, px)
      }
    }
    for (let s = 0; s < OVER_SLOTS; s++) {
      const c = overCard[s]
      overShow[s] = c >= 0 ? overlayShown(open[c]) * shown : 0
      overAt[s] = c >= 0 ? c : -10
    }
    uniforms.uOverCard.value.set(overAt[0], overAt[1], overAt[2])
    uniforms.uOverMix.value.set(overShow[0], overShow[1], overShow[2])
  }

  function frame(now: number) {
    raf = 0
    if (!running()) return
    inFrame = true
    wokenInFrame = false
    try {
      if (draw(now) || wokenInFrame || !visible) raf = requestAnimationFrame(frame)
    } finally {
      inFrame = false
    }
  }

  /** One frame; true when another is needed. */
  function draw(now: number): boolean {
    const dt = Math.min(Math.max((now - lastNow) / 1000, 0), SPRING.maxDt)
    lastNow = now
    clock += dt
    if (sizeDirty) applySize()
    if (bgDirty) readBackground()
    if (textureDirty) {
      textureDirty = false
      texture.needsUpdate = true
    }
    focusMargins(vp, bottomChrome(), margins)

    let busy = false
    // the setting: eased towards the scroll's blend, or (reduced motion) a quick crossfade to the new one
    if (hasTarget) {
      if (reduced) {
        if (fadeDir < 0) {
          fade = Math.max(0, fade - dt / REDUCED_FADE_SEC)
          if (fade <= 0) {
            snapAll()
            fadeDir = 1
          }
          busy = true
        } else if (fadeDir > 0) {
          fade = Math.min(1, fade + dt / REDUCED_FADE_SEC)
          if (fade >= 1) fadeDir = 0
          busy = true
        } else snapAll()
      } else {
        fade = 1
        fadeDir = 0
        for (let k = 0; k < F; k++) if (!stepSpring(values, velocities, k, target[k], dt, SPRING)) busy = true
        for (let k = 0; k < F; k++) if (!stepSpring(restValues, restVelocities, k, restTarget[k], dt, SPRING)) busy = true
        for (let i = 0; i < N; i++) if (!stepSpring(emph, emphV, i, emphT[i], dt, SPRING)) busy = true
        if (!stepSpring(sc, scV, 0, scT[0], dt, SPRING)) busy = true
      }
    }
    ringShape(values, shape)
    // smaller on a narrow screen; the browse ring fitted to the screen
    fitShape(shape, vp)
    // what the cards turn from and towards as they face the viewer (the browse section's neighbours alone, and its own setting)
    const ends = facingEnds(restValues, values, restShapeOut, facedShapeOut)
    if (ends.rest) fitShape(ends.rest, vp)
    if (ends.faced) fitShape(ends.faced, vp)
    poseInput.rest = ends.rest
    poseInput.faced = ends.faced

    // where cards may open: the browse section's part of the screen, by the scroll position (the
    // sprung setting lags it: a tap just after the section has scrolled in works, and nothing
    // opens once the page has scrolled on)
    browseNow = Math.min(1, Math.max(0, target[BROWSE_K]))
    zone = browseNow > 0.01 && browseEl?.isConnected ? browseZone(rectOf(browseEl, browseBox), vp, margins, zoneBox) : null
    if (presented >= 0 && presentedMode === 'touch' && (browseNow < BROWSE_MIN || !zone)) release(false)
    // the units array: a mouse opens a card there once the array has formed (by the scroll position
    // and as sprung, ARRAY_HOVER; a card once it is near its place, mayOpen), on a wide screen,
    // also while the last of the blend has still to scroll by; the open card stays right of the text
    // column and below the header
    arrayFormed = !frameA.narrow && !!arrayEl?.isConnected && target[LAYOUT_K] >= ARRAY_HOVER.layout && shape.layout >= ARRAY_HOVER.layout
    arrayNow = !coarse && arrayFormed
    arrayKeepZone(vp, margins, KEEP_IN_PAD, arrayZone)
    keepArray.vp = vp

    if (updatePointer(now)) busy = true

    // how open each card is: the hovered or tapped one, and the one a lesson row opened while one
    // section's setting holds the ring (it closes as soon as the next section starts to blend in)
    const rowCard = settled >= SETTLED_MIN && externalOpen ? external : -1
    for (let i = 0; i < N; i++) {
      const want = i === presented || i === rowCard ? 1 : 0
      if (reduced) {
        open[i] = want
        openV[i] = 0
      } else if (!stepSpring(open, openV, i, want, dt, CARD_SPRING)) busy = true
    }
    // the array slides the row's card to the middle; with none, the unit brought out, else the
    // first unit a little below the middle (so its label shows above it). Only while the scroll's
    // blend holds the array: while the cards morph between it and a ring its place stays put, so a
    // slide does not throw their turn about (the list's reading line runs off its last row just as
    // the browse section blends in)
    if ((target[LAYOUT_K] >= 1 - 1e-6 && !(presented >= 0 && presentedInArray) && !holdShift) || !shiftSet) {
      const unitMid =
        dominantUnit && dominantUnit.length > 0 ? (slots.pos[dominantUnit[0]] + slots.pos[dominantUnit[dominantUnit.length - 1]]) / 2 : (slots.groups[0]?.mid ?? 0) - 1
      scT[1] = external >= 0 ? slots.pos[external] : unitMid
      shiftSet = true
    }
    if (reduced) {
      sc[1] = scT[1]
      scV[1] = 0
    } else if (!stepSpring(sc, scV, 1, scT[1], dt, SHIFT_SPRING)) busy = true

    let anyOpen = 0
    for (let i = 0; i < N; i++) if (open[i] > anyOpen) anyOpen = open[i]
    speedMul += (mix(1, SLOW_WHILE_OPEN, anyOpen) - speedMul) * (1 - Math.exp(-4 * dt))

    if (reduced) {
      motion.ringPhase = STILL.ringPhase
      motion.twistPhase = STILL.twistPhase
      motion.yaw = 0
      motion.pitchOffset = 0
    } else {
      motion.ringPhase += IDLE.turn * shape.speed * speedMul * dt
      // a card opened from a lesson row on a ring turns into view: the left of a rolodex, the front of a carousel
      if (rowCard >= 0 && presented < 0) {
        const at = shape.face < 0.5 ? Math.PI : -Math.PI / 2
        const want = at - (2 * Math.PI * slots.pos[rowCard]) / slots.ringLength
        motion.ringPhase += wrapCentred(want - motion.ringPhase, 2 * Math.PI) * (1 - Math.exp(-STEER_RATE * dt)) * (1 - shape.layout)
      }
      motion.ringPhase = wrapCentred(motion.ringPhase, 2 * Math.PI)
      // the twist travels (slowly, with the setting's spin; in the browse section the cards face the
      // viewer instead, whatever their twist, so nothing there turns them in their own planes)
      motion.twistPhase += IDLE.twist * shape.spin * speedMul * dt
      motion.twistPhase -= Math.floor(motion.twistPhase)
      const mouse = pointer.inside && pointer.type === 'mouse'
      const px = mouse ? (pointer.x / vp.width) * 2 - 1 : 0
      const py = mouse ? (pointer.y / vp.height) * 2 - 1 : 0
      const k = 1 - Math.exp(-3 * dt)
      motion.yaw += (px * PARALLAX.yaw - motion.yaw) * k
      motion.pitchOffset += (py * PARALLAX.pitch - motion.pitchOffset) * k
      busy = true // the idle turn and the grain never rest
    }

    // the caption's size, read before anything on the page is written this frame
    computePoses(dt)
    updateCaption(now)
    placeCaptionEl()

    if (atlasReady) {
      mesh.visible = true
      if (reduced) revealT = revealDur
      if (revealT < revealDur) {
        revealT = Math.min(revealDur, revealT + dt)
        busy = true
      }
      uniforms.uReveal.value = easeInOutCubic(revealT / revealDur)
    }
    // an open card is lit (full brightness and colour) only where no text is over it: the browse
    // section, and the desktop array once it has fully formed beside the text
    const arrayLit = frameA.narrow ? 0 : smoothstep((shape.layout - 0.9) / 0.1)
    writeInstances(Math.max(shape.browse, arrayLit))
    // and there it carries its play overlay, the lesson's title on the card: in the array beside the
    // text, and in the browse section (on a phone too, but never on the band behind the text)
    updateOverlays(Math.max(arrayLit * (1 - shape.browse), shape.browse * (frameA.narrow ? 1 - shape.layout : 1)))
    if (placeLabels(dt, now)) busy = true
    updateCursor()
    if (updateVideo(now, dt)) busy = true
    uniforms.uDim.value = shape.dim
    uniforms.uBright.value = brightness(now)
    uniforms.uFade.value = fade
    uniforms.uTime.value = reduced ? 0 : clock
    renderer.render(scene, camera)

    return busy || presented >= 0 || capCard >= 0
  }

  /**
   * How much of the dim the ring sheds this frame (stageMath ringBright): only while no page text
   * is on screen or near it (obstacles.ts, in page coordinates, so the scroll is always current)
   * and the browse section holds most of the ring.
   */
  function brightness(now: number): number {
    if (shape.browse <= RING_BRIGHT.from) return 0
    obstacles.refresh(now)
    const away = obstacles.distance(0, 0, vp.width, vp.height, RING_BRIGHT.margin + RING_BRIGHT.ramp)
    return ringBright(away, shape.browse)
  }

  function rectOf(el: Element, out: Rect): Rect {
    const r = el.getBoundingClientRect()
    out.left = r.left
    out.top = r.top
    out.width = r.width
    out.height = r.height
    return out
  }

  // ---- events ----
  function eligibleTarget(target: EventTarget | null): boolean {
    const section = hoverSection() ?? browseEl
    return pick.allows(target) && !!section && target instanceof Node && section.contains(target)
  }
  function onPointerMove(e: PointerEvent) {
    // a move the browser makes up after a scroll, at the same place, is not the mouse moving
    const still = e.clientX === pointer.x && e.clientY === pointer.y && pointer.inside
    pointer.x = e.clientX
    pointer.y = e.clientY
    pointer.type = e.pointerType
    pointer.inside = true
    if (e.pointerType !== 'mouse') return
    if (!still) {
      pointer.movedAt = performance.now()
      pushPointer(trail, e.clientX, e.clientY, pointer.movedAt)
    }
    if (!visible || !atlasReady) {
      // no ring to pick from (a lesson, practice or test page): updatePointer works it out once it shows
      pointer.stale = true
      return
    }
    pointer.eligible = eligibleTarget(e.target)
    pointer.stale = false
    wake()
  }
  function onPointerOut(e: PointerEvent) {
    if (e.relatedTarget === null) {
      pointer.inside = false
      wake()
    }
  }
  function onPointerDown(e: PointerEvent) {
    downType = e.pointerType
    if (e.pointerType === 'mouse' || !e.isPrimary) return
    // the card is picked where the finger lands, from the cards as drawn then (the ring may still be
    // moving into place when the finger lifts: a tap never opens a card it did not land on)
    const card = visible && atlasReady && eligibleTarget(e.target) ? cardNear(e.clientX, e.clientY) : -1
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), card, ok: mayOpen(card, true) }
  }
  /**
   * A mouse click on a card in the browse section opens its lesson (the caption's link does too), and
   * so does one on the units array's open card or its play overlay; a middle click opens it in a new
   * tab, as on a link.
   */
  function onClick(e: MouseEvent) {
    if (downType !== 'mouse' || e.defaultPrevented || (e.button !== 0 && e.button !== 1)) return
    if (!visible || !atlasReady) return
    const inArray = arrayCardAt(e.target, e.clientX, e.clientY)
    const card = inArray >= 0 ? inArray : eligibleTarget(e.target) ? cardToOpen(e.clientX, e.clientY) : -1
    if (card < 0) return
    e.preventDefault()
    opts.onOpen(lessons[card], e.button === 1 || e.ctrlKey || e.metaKey || e.shiftKey)
  }
  function onPointerUp(e: PointerEvent) {
    if (e.pointerType === 'mouse') return
    const t = tap
    tap = null
    if (!t || t.id !== e.pointerId) return
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > TAP_MOVE || performance.now() - t.t > 600) return
    const tgt = e.target
    // a tap on the caption is its link's
    if (tgt instanceof Element && tgt.closest('[data-stage-overlay]')) return
    pointer.type = e.pointerType
    // a tap on the units array's open card (a wide touch screen: on a phone the array is a band
    // behind the text, and the rows are the links) opens its lesson, like a click on its overlay
    const inArray = visible && atlasReady ? arrayCardAt(tgt, e.clientX, e.clientY) : -1
    if (inArray >= 0 && inArray === arrayCardAt(tgt, t.x, t.y)) {
      opts.onOpen(lessons[inArray], false)
      return
    }
    // the card the finger landed on, or the nearest within a finger's width, as drawn then
    const card = visible && atlasReady && eligibleTarget(tgt) ? t.card : -1
    // a second tap on the open card goes to its lesson, like its caption's link
    if (card >= 0 && card === presented && open[card] > 0.5) {
      opts.onOpen(lessons[card], false)
      return
    }
    // (allowed where the finger landed, or where it lifted: the ring may have carried it a little
    // way since; grown, it is kept inside the section, and it goes back at once if the page has
    // scrolled on to text)
    if (card >= 0 && card !== presented && (t.ok || mayOpen(card, true))) {
      present(card, 'touch')
      return
    }
    // a tap anywhere else sends the open card back
    if (presented >= 0) release(false)
  }
  function onPointerCancel() {
    tap = null
  }
  function onScroll() {
    pointer.stale = true
    if (presented >= 0 && Math.abs(window.scrollY - presentedScrollY) > vp.height * 0.25) release(true)
    wake()
  }
  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && presented >= 0) release(true)
  }
  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
      video?.pause()
    } else wake()
  }
  function onThemeChange() {
    bgDirty = true
    wake()
  }
  function onResize() {
    sizeDirty = true
    // a new width lays the page out again: let a hovered or tapped card go
    const width = window.innerWidth
    if (width !== lastWindowWidth) {
      lastWindowWidth = width
      release(false)
    }
    wake()
  }
  function onContextLost(e: Event) {
    e.preventDefault()
    contextLost = true
    cancelAnimationFrame(raf)
    raf = 0
    window.clearTimeout(failTimer)
    failTimer = window.setTimeout(() => opts.onFail(), 5000)
  }
  function onContextRestored() {
    contextLost = false
    window.clearTimeout(failTimer)
    // three starts over with a fresh context: set the clear colour and size again, upload the covers again
    bgDirty = true
    sizeDirty = true
    texture.needsUpdate = true
    wake()
  }

  const passive = { passive: true } as const
  window.addEventListener('pointermove', onPointerMove, passive)
  window.addEventListener('pointerout', onPointerOut, passive)
  window.addEventListener('pointerdown', onPointerDown, passive)
  window.addEventListener('pointerup', onPointerUp, passive)
  window.addEventListener('pointercancel', onPointerCancel, passive)
  window.addEventListener('click', onClick)
  window.addEventListener('auxclick', onClick)
  window.addEventListener('scroll', onScroll, passive)
  window.addEventListener('resize', onResize, passive)
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('visibilitychange', onVisibility)
  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('webglcontextrestored', onContextRestored)
  const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)')
  darkQuery?.addEventListener('change', onThemeChange)
  const themeObserver = new MutationObserver(onThemeChange)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'class', 'style'] })
  const sizeObserver = new ResizeObserver(() => {
    sizeDirty = true
    wake()
  })
  sizeObserver.observe(canvas)

  function markReady() {
    if (atlasReady || disposed) return
    atlasReady = true
    textureDirty = true
    wake()
  }
  // start the reveal once every cover is in (or after a few seconds with what has arrived)
  const readyTimer = window.setTimeout(markReady, 3500)
  void atlas.settled.then(markReady)

  // dev only: what the browser checks read (each card's quad and pose on screen, how open it is, the setting, the labels)
  if (import.meta.env.DEV) {
    ;(window as unknown as { __tgStage?: unknown }).__tgStage = {
      quads,
      quadOk,
      open,
      values,
      fields: CONFIG_FIELDS,
      lessons: lessons.map((l) => l.id),
      poses,
      restQuads,
      alpha: poser.alpha,
      labels: labelO,
      lit,
      fullQuads,
      fullOk,
      offSlot: poser.offSlot,
      openBox: () => {
        const r: Rect = { left: 0, top: 0, width: 0, height: 0 }
        return openCardBox(r) ? r : null
      },
      state: () => ({ presented, external, externalOpen, rowCard: settled >= SETTLED_MIN && externalOpen ? external : -1, settled, capCard, capShown, videoCard, videoReady, videoMix, zone, reduced, held: hover.held, bright: uniforms.uBright.value, tap: tap?.card ?? null, inArray: presentedInArray, arrayNow, arrayFormed, aimed, holdShift, over: [...overCard], overShow: [...overShow], overPx: [...overPx] }),
    }
  }

  return {
    setFrame(frameIn) {
      if (disposed) return
      if (!frameIn) {
        if (visible) {
          visible = false
          hiddenAt = performance.now()
          release(false)
        }
        wake()
        return
      }
      const first = !hasTarget
      const asleep = !visible && !first && performance.now() - hiddenAt > SLEEP_AFTER_HIDE_MS
      browseEl = frameIn.browse
      arrayEl = frameIn.array
      lastFrame = frameIn
      applyTargets(frameIn)
      hasTarget = true
      const key = configKey(frameIn.blend.dominant)
      if (first || asleep) {
        snapAll()
        fade = 1
        fadeDir = 0
      } else if (reduced && key !== dominantKey) {
        // reduced motion: fade out, jump to the new setting, fade in
        fadeDir = -1
      }
      dominantKey = key
      if (asleep) {
        // shown again after a page without the ring: reveal again, quicker
        revealT = 0
        revealDur = REVEAL_AGAIN_SEC
      }
      visible = true
      wake()
    },
    setReducedMotion(next) {
      if (next === reduced) return
      reduced = next
      // the targets depend on it (the dominant setting, or the scroll's blend): work them out again
      // now, so the ring never stays half way between two sections until the next scroll
      if (lastFrame) applyTargets(lastFrame)
      if (next) {
        fadeDir = 0
        fade = 1
        snapAll()
      }
      wake()
    },
    focusLesson,
    holdCaption(kind, on) {
      hold[kind] = on
      wake()
    },
    openCardBox,
    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(raf)
      raf = 0
      window.clearTimeout(readyTimer)
      window.clearTimeout(failTimer)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerout', onPointerOut)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      window.removeEventListener('click', onClick)
      window.removeEventListener('auxclick', onClick)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      darkQuery?.removeEventListener('change', onThemeChange)
      themeObserver.disconnect()
      sizeObserver.disconnect()
      obstacles.dispose()
      if (capCard >= 0) opts.onCaption(null)
      if (cursorEl) cursorEl.style.cursor = ''
      cursorEl = null
      presented = -1
      if (pointedCard >= 0) opts.onPoint?.(null)
      if (video) {
        video.pause()
        video.removeAttribute('src')
        video.load()
      }
      videoTexture?.dispose()
      for (const tex of overTex) tex?.dispose()
      geometry.dispose()
      material.dispose()
      texture.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
      tabBarProbe.remove()
    },
  }
}
