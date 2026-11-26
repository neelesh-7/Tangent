/**
 * The ring itself (three.js). Loaded lazily by StageProvider after the first paint, so three never
 * reaches the entry chunk. One InstancedMesh of RING.count thin 16:9 cards, one draw call, our own
 * shader (shaders.ts). Each frame the cards' poses come from stageMath (ringCardPose), are sorted
 * back to front (cards coming forward last) and written to the instance buffers.
 *
 * Hover (mouse): the card under the pointer leaves the ring, turns to face the screen and grows to
 * about 40 vw (MOTION.card.duration, the house ease) while the ring slows; once it faces the screen,
 * onOverlay hands its lesson and screen rectangle to the HTML overlay. Touch: a tap brings a card
 * forward, a tap anywhere but the overlay sends it back. focusLesson brings a lesson's card forward
 * from outside (a lesson link with focus), placed clear of that link.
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
  Raycaster,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type Intersection,
  type Object3D,
} from 'three'
import { cubicBezier, EASE_OUT_POINTS, MOTION } from '../../lib/motion/timing'
import { buildAtlas } from './atlas'
import { createPickTest } from './pick'
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders'
import {
  assignBands,
  CAMERA,
  centreAwayFrom,
  placeInRoom,
  CONFIG_FIELDS,
  configVector,
  easeInOutCubic,
  focusCardSize,
  focusMargins,
  IDLE,
  lerpPose,
  lessonIndicesForSet,
  newPose,
  parseCssRgb,
  pickPastHeld,
  placeRect,
  pointInRect,
  poseForRect,
  projectPoint,
  RING,
  ringCardPose,
  ringShape,
  sameSet,
  SPRING,
  stepSprings,
  tweenAt,
  tweenDone,
  tweenStep,
  tweenTo,
  viewportFit,
  type BottomChrome,
  type ConfigVector,
  type HeldBack,
  type Pose,
  type RingMotion,
  type Tween,
  type Viewport,
} from './stageMath'
import type { LessonRoom, OverlayState, Rect, StageConfig, StageLesson, StageSet } from './types'

export interface StageEngine {
  /** the active setting; null hides the ring (it sleeps once the layer has faded out) */
  setConfig(config: StageConfig | null): void
  setReducedMotion(reduced: boolean): void
  /**
   * bring a lesson's card forward from outside the ring, or let it go back (null); with `room`, the
   * card goes only into that space (placeInRoom), and stays in the ring while the space is too small
   */
  focusLesson(lessonId: string | null, room?: LessonRoom | null): void
  /** the pointer is over the overlay, or the overlay's link has keyboard focus: keep the card in front */
  holdOverlay(kind: 'pointer' | 'focus', on: boolean): void
  dispose(): void
}

export interface StageEngineOptions {
  /** the fixed layer the engine puts its canvas in */
  container: HTMLElement
  lessons: readonly StageLesson[]
  reducedMotion: boolean
  /** the card in front faces the screen (show the overlay), or it is going back (null: hide it) */
  onOverlay(state: OverlayState | null): void
  /** WebGL failed: show the static collage instead */
  onFail(): void
}

type Mode = 'hover' | 'touch' | 'external'

interface Focused {
  card: number
  mode: Mode
  rect: Rect
  shown: boolean
  scrollY: number
  anchor: Rect | null
  /** brought forward from a list: the space it must stay inside, measured at every placing */
  room: LessonRoom | null
  /** the focused link, measured again with the room so the card stays level with it */
  anchorEl: Element | null
}

const N = RING.count
/** how far in front of the camera the card in front sits (it draws over the ring whatever the depth) */
const FOCUS_DISTANCE = 2.6
/** the pointer rests on a card this long before it comes forward (sweeping across the ring does nothing) */
const DWELL_MS = 110
/** only a mouse that moved this recently picks a card (not one resting while the page scrolls or the ring turns under it) */
const INTENT_MS = 700
/** the pointer may leave the card in front this long before it goes back */
const LEAVE_GRACE_MS = 160
/** the overlay's fade out (stage.css) before the card flies back */
const OVERLAY_FADE_MS = 180
const SET_FADE_SEC = 0.25
const REVEAL_SEC = 2
const REVEAL_AGAIN_SEC = 1.2
/** after the ring is hidden, keep drawing while the layer fades out, then sleep */
const SLEEP_AFTER_HIDE_MS = 500
/** reduced motion: the ring holds this pose */
const STILL = { ringPhase: 0.55, twistPhase: 0.12 }
/** pointer parallax, radians at the screen's edge */
const PARALLAX = { yaw: 0.05, pitch: 0.035 }
/** the ring turns this much slower while a card is in front */
const SLOW_WHILE_FOCUSED = 0.15

const ease = cubicBezier(...EASE_OUT_POINTS)

function noopEngine(): StageEngine {
  return { setConfig() {}, setReducedMotion() {}, focusLesson() {}, holdOverlay() {}, dispose() {} }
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

function copyPose(from: Pose, to: Pose): Pose {
  to.p[0] = from.p[0]
  to.p[1] = from.p[1]
  to.p[2] = from.p[2]
  to.q[0] = from.q[0]
  to.q[1] = from.q[1]
  to.q[2] = from.q[2]
  to.q[3] = from.q[3]
  to.s = from.s
  return to
}

export function createStageEngine(opts: StageEngineOptions): StageEngine {
  const { container, lessons } = opts
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  let reduced = opts.reducedMotion

  const canvas = document.createElement('canvas')
  canvas.className = 'tg-stage-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  container.appendChild(canvas)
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

  // ---- cards ----
  const geometry = new BoxGeometry(RING.cardW, RING.cardH, RING.cardT)
  const slotData = new Float32Array(N * 3)
  const stateData = new Float32Array(N * 4)
  const slotAttr = new InstancedBufferAttribute(slotData, 3).setUsage(DynamicDrawUsage)
  const stateAttr = new InstancedBufferAttribute(stateData, 4).setUsage(DynamicDrawUsage)
  geometry.setAttribute('aSlot', slotAttr)
  geometry.setAttribute('aState', stateAttr)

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
    uAtlas: { value: texture },
    uGrid: { value: new Vector3(L.cols, (L.cellW + 2 * L.gutter) / L.width, (L.cellH + 2 * L.gutter) / L.height) },
    uCell: { value: new Vector4(L.gutter / L.width, L.gutter / L.height, L.cellW / L.width, L.cellH / L.height) },
    uBg: { value: new Vector3(0.43, 0.43, 0.43) },
    uCardSize: { value: new Vector2(RING.cardW, RING.cardH) },
    uDepthRange: { value: new Vector2(2, 8) },
    uDim: { value: 0.4 },
    uSpot: { value: 0 },
    uTime: { value: 0 },
    uGrain: { value: 0.05 },
    uReveal: { value: 0 },
    uBevel: { value: RING.cardH * 0.22 },
  }
  const material = new ShaderMaterial({ uniforms, vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, transparent: true })
  const mesh = new InstancedMesh(geometry, material, N)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)

  // ---- per-card state ----
  const slotFrom = new Float32Array(N)
  const slotTo = new Float32Array(N)
  const fade = new Float32Array(N).fill(1)
  const monoFrom = new Float32Array(N)
  const monoTo = new Float32Array(N)
  const setSlot = new Int32Array(N)
  const overridden = new Uint8Array(N)
  const focusTween: Tween[] = Array.from({ length: N }, () => tweenAt(0))
  const focusValue = new Float32Array(N)
  const targets: (Pose | null)[] = Array.from({ length: N }, () => null)
  const backAt = new Float64Array(N).fill(-1)
  const ringPoses: Pose[] = Array.from({ length: N }, newPose)
  const poses: Pose[] = Array.from({ length: N }, newPose)
  const order = Array.from({ length: N }, (_, i) => i)
  const drawn = new Int32Array(N).map((_, i) => i)
  const sortKey = new Float64Array(N)

  // ---- the setting, sprung ----
  const values = new Float64Array(CONFIG_FIELDS.length)
  const velocities = new Float64Array(CONFIG_FIELDS.length)
  let targetVec: ConfigVector | null = null
  let currentSet: StageSet | null = null
  const shape = ringShape(values)
  const motion: RingMotion = { ringPhase: STILL.ringPhase, twistPhase: STILL.twistPhase, yaw: 0, pitchOffset: 0 }
  let speedMul = 1
  let spot = 0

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
  let sizeDirty = true
  /** the visible viewport changed while a card is in front: place it again */
  let placeDirty = false
  let lastWindowWidth = window.innerWidth
  let bgDirty = true
  let failTimer = 0

  // ---- focus and pointer ----
  let focused: Focused | null = null
  const hold = { pointer: false, focus: false }
  let leaveSince = 0
  let candidate = -1
  let candidateSince = 0
  let held: HeldBack | null = null
  let externalWanted: string | null = null
  let externalRoom: LessonRoom | null = null
  let externalPending = false
  const pointer = { x: 0, y: 0, inside: false, type: '', eligible: false, stale: false, movedAt: -Infinity }
  let tap: { id: number; x: number; y: number; t: number } | null = null
  const pick = createPickTest()

  function running(): boolean {
    return !disposed && !contextLost && !document.hidden && targetVec !== null && (visible || performance.now() - hiddenAt < SLEEP_AFTER_HIDE_MS)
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
    if (focused) replaceFocus(focused)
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

  // ---- covers per card ----
  function fadeCard(i: number, slot: number, mono: number, animate: boolean) {
    if (!animate) {
      slotFrom[i] = slot
      slotTo[i] = slot
      monoFrom[i] = mono
      monoTo[i] = mono
      fade[i] = 1
      return
    }
    if (slotTo[i] === slot && monoTo[i] === mono) return
    slotFrom[i] = fade[i] < 0.5 ? slotFrom[i] : slotTo[i]
    monoFrom[i] = monoFrom[i] + (monoTo[i] - monoFrom[i]) * fade[i]
    slotTo[i] = slot
    monoTo[i] = mono
    fade[i] = 0
  }

  function applySet(set: StageSet, animate: boolean) {
    const bands = assignBands(N, lessonIndicesForSet(lessons, set))
    const mono = set === 'mono' ? 1 : 0
    for (let i = 0; i < N; i++) {
      setSlot[i] = bands[i]
      fadeCard(i, overridden[i] ? slotTo[i] : bands[i], mono, animate)
    }
    currentSet = set
  }

  // ---- the card in front ----
  /**
   * What hides the bottom of the canvas: the canvas is 100lvh tall, so while a phone's toolbar
   * shows, its bottom is below the visible viewport, and the tab bar is fixed to the visible bottom.
   */
  function bottomChrome(): BottomChrome {
    const visible = window.visualViewport?.height ?? window.innerHeight
    return { belowVisible: Math.max(0, vp.height - visible), bar: tabBarProbe.getBoundingClientRect().height }
  }

  function rectOf(el: Element | null): Rect | null {
    if (!el || !el.isConnected) return null
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  }

  /** Where a card brought forward into `room` goes now, or null when the room has no space for one. */
  function roomRect(room: LessonRoom, anchorEl: Element | null): Rect | null {
    const r = room()
    return r ? placeInRoom(r, rectOf(anchorEl), vp, focusMargins(vp, bottomChrome())) : null
  }

  /** Works out where the card in front goes; false when its room has no space left (it should go back). */
  function placeFocus(f: Focused): boolean {
    const m = focusMargins(vp, bottomChrome())
    const size = focusCardSize(vp, m)
    if (f.room) {
      const rect = roomRect(f.room, f.anchorEl)
      if (!rect) return false
      f.rect = rect
    } else {
      let centre: { x: number; y: number }
      if (f.mode === 'external') centre = centreAwayFrom(f.anchor, size, vp, m)
      else {
        const c = projectPoint(ringPoses[f.card].p, vp)
        centre = { x: c.x, y: c.y }
      }
      f.rect = placeRect(centre, size, vp, m)
    }
    targets[f.card] = poseForRect(f.rect, vp, FOCUS_DISTANCE, targets[f.card] ?? newPose())
    return true
  }

  /** Places the card in front again (resize, scroll, toolbar); sends it back when its room is gone. */
  function replaceFocus(f: Focused) {
    if (!placeFocus(f)) releaseFocus()
    else if (f.shown) emitOverlay()
  }

  function emitOverlay() {
    const f = focused
    if (!f) return
    const slot = slotTo[f.card]
    const lesson = lessons[slot]
    if (lesson) opts.onOverlay({ lesson, rect: { ...f.rect }, interactive: f.mode !== 'external', sprite: atlas.sprites[slot] ?? null })
  }

  function focusCard(card: number, mode: Mode, anchor: Rect | null, room: LessonRoom | null = null, anchorEl: Element | null = null) {
    if (focused && focused.card === card) {
      focused.mode = mode
      if (mode === 'external') {
        focused.room = room
        focused.anchorEl = anchorEl
        focused.anchor = anchor
        replaceFocus(focused)
      }
      return
    }
    if (focused) releaseFocus()
    if (held?.card === card) held = null
    backAt[card] = -1
    const f: Focused = { card, mode, rect: { left: 0, top: 0, width: 0, height: 0 }, shown: false, scrollY: window.scrollY, anchor, room, anchorEl }
    placeFocus(f)
    focused = f
    leaveSince = 0
    candidate = -1
    focusTween[card] = tweenTo(focusValue[card], 1, reduced ? 0 : MOTION.card.duration)
    wake()
  }

  function releaseFocus(immediate = false) {
    const f = focused
    if (!f) return
    focused = null
    hold.pointer = false
    hold.focus = false
    leaveSince = 0
    candidate = -1
    // kept back until it is home and the pointer has moved off it (stageMath pickPastHeld)
    if (f.mode === 'hover') held = { card: f.card, x: pointer.x, y: pointer.y, moved: !pointer.inside }
    if (f.shown) opts.onOverlay(null)
    backAt[f.card] = performance.now() + (f.shown && !reduced && !immediate ? OVERLAY_FADE_MS : 0)
    wake()
  }

  function focusLesson(lessonId: string | null, room: LessonRoom | null = null) {
    externalWanted = lessonId
    externalRoom = room
    externalPending = false
    if (lessonId === null) {
      if (focused?.mode === 'external') releaseFocus()
      return
    }
    if (!visible || !atlasReady) {
      externalPending = true
      return
    }
    const slot = lessons.findIndex((l) => l.id === lessonId)
    if (slot < 0) return
    const active = document.activeElement
    const anchorEl = active && active !== document.body && active !== document.documentElement ? active : null
    // a list with no space beside it for a card (a narrow screen): the card stays in the ring
    if (room && !roomRect(room, anchorEl)) {
      if (focused?.mode === 'external') releaseFocus()
      return
    }
    if (focused?.mode === 'external' && slotTo[focused.card] === slot) {
      if (room !== focused.room || anchorEl !== focused.anchorEl) focusCard(focused.card, 'external', rectOf(anchorEl), room, anchorEl)
      return
    }
    // the card already showing this lesson nearest the viewer, else the nearest card, showing it
    let best = -1
    let bestZ = -Infinity
    for (let i = 0; i < N; i++) {
      if (slotTo[i] === slot && focusValue[i] < 0.01 && ringPoses[i].p[2] > bestZ) {
        best = i
        bestZ = ringPoses[i].p[2]
      }
    }
    if (best < 0) {
      for (let i = 0; i < N; i++) {
        if (focusValue[i] < 0.01 && backAt[i] < 0 && ringPoses[i].p[2] > bestZ) {
          best = i
          bestZ = ringPoses[i].p[2]
        }
      }
      if (best < 0) return
      overridden[best] = 1
      fadeCard(best, slot, monoTo[best], !reduced)
    }
    focusCard(best, 'external', rectOf(anchorEl), room, anchorEl)
  }

  // ---- picking ----
  const raycaster = new Raycaster()
  const ndc = new Vector2()
  const hits: Intersection<Object3D>[] = []
  function cardAt(x: number, y: number): number {
    if (!atlasReady || !mesh.visible || uniforms.uReveal.value < 0.5) return -1
    ndc.set((x / vp.width) * 2 - 1, -(y / vp.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    mesh.computeBoundingSphere()
    hits.length = 0
    mesh.raycast(raycaster, hits)
    hits.sort((a, b) => a.distance - b.distance)
    for (const hit of hits) {
      if (hit.instanceId === undefined) continue
      const card = drawn[hit.instanceId]
      if (focusValue[card] > 0.01 || backAt[card] >= 0) continue
      return card
    }
    return -1
  }

  /** Hover: pick the card under a resting mouse; let the card in front go when the mouse leaves it. */
  function updatePointer(now: number): boolean {
    if (!visible || !atlasReady) return false
    if (pointer.stale && pointer.inside && pointer.type === 'mouse') {
      pointer.stale = false
      pointer.eligible = pick.allows(document.elementFromPoint(pointer.x, pointer.y))
    }
    if (focused && focused.mode === 'hover') {
      const inside = (pointer.inside && pointInRect(pointer.x, pointer.y, focused.rect, 8)) || hold.pointer || hold.focus
      if (inside) {
        leaveSince = 0
        return false
      }
      if (!leaveSince) leaveSince = now
      if (now - leaveSince >= LEAVE_GRACE_MS) {
        releaseFocus()
        return false
      }
      return true
    }
    if (focused) return false
    // a card that just went back: home yet, and has the pointer left the window since?
    const landed = held !== null && focusValue[held.card] === 0 && backAt[held.card] < 0
    if (held && !pointer.inside) {
      if (landed) held = null
      else if (!held.moved) held = { ...held, moved: true }
    }
    if (pointer.type !== 'mouse' || !pointer.inside || !pointer.eligible) {
      candidate = -1
      return false
    }
    const intent = now - pointer.movedAt <= INTENT_MS
    // once a held card is home, look under a moved pointer even at rest, to see it off that card
    let card = intent || (held !== null && held.moved && landed) ? cardAt(pointer.x, pointer.y) : -1
    if (held) {
      const past = pickPastHeld(held, pointer, card, landed)
      held = past.held
      card = past.card
    }
    if (!intent) {
      candidate = -1
      return false
    }
    if (card !== candidate) {
      candidate = card
      candidateSince = now
    }
    if (candidate < 0) return false
    if (now - candidateSince >= DWELL_MS) {
      focusCard(candidate, 'hover', null)
      return true
    }
    return true
  }

  // ---- each frame ----
  const m4 = new Matrix4()
  const v3 = new Vector3()
  const q4 = new Quaternion()
  const s3 = new Vector3()

  function computePoses() {
    let dMin = Infinity
    let dMax = -Infinity
    for (let i = 0; i < N; i++) {
      const ring = ringCardPose(i, N, shape, motion, ringPoses[i])
      const f = focusValue[i]
      const t = targets[i]
      if (f > 0 && t) lerpPose(ring, t, f, poses[i])
      else copyPose(ring, poses[i])
      const depth = CAMERA.z - ring.p[2]
      if (depth < dMin) dMin = depth
      if (depth > dMax) dMax = depth
      sortKey[i] = f > 0.001 ? 1e6 + f : -depth
    }
    const reach = (Math.hypot(RING.cardW, RING.cardH) / 2) * Math.abs(shape.scale)
    uniforms.uDepthRange.value.set(Math.max(0.1, dMin - reach), dMax + reach)
    order.sort((a, b) => sortKey[a] - sortKey[b])
  }

  function writeInstances() {
    for (let k = 0; k < N; k++) {
      const i = order[k]
      drawn[k] = i
      const p = poses[i]
      v3.set(p.p[0], p.p[1], p.p[2])
      q4.set(p.q[0], p.q[1], p.q[2], p.q[3])
      s3.setScalar(p.s)
      m4.compose(v3, q4, s3)
      mesh.setMatrixAt(k, m4)
      slotData[k * 3] = slotFrom[i]
      slotData[k * 3 + 1] = slotTo[i]
      slotData[k * 3 + 2] = fade[i]
      const f = focusValue[i]
      stateData[k * 4] = f
      stateData[k * 4 + 1] = f
      stateData[k * 4 + 2] = monoFrom[i] + (monoTo[i] - monoFrom[i]) * fade[i]
      stateData[k * 4 + 3] = 1
    }
    mesh.instanceMatrix.needsUpdate = true
    slotAttr.needsUpdate = true
    stateAttr.needsUpdate = true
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
    else if (placeDirty && focused) replaceFocus(focused)
    placeDirty = false
    if (bgDirty) readBackground()
    if (textureDirty) {
      textureDirty = false
      texture.needsUpdate = true
    }

    let busy = false
    if (targetVec) {
      if (reduced) {
        values.set(targetVec)
        velocities.fill(0)
      } else if (!stepSprings(values, velocities, targetVec, dt)) busy = true
    }
    ringShape(values, shape)
    const fit = viewportFit(vp)
    shape.scale *= fit
    shape.x *= fit

    const anyFocus = focused !== null
    const speedTarget = anyFocus ? SLOW_WHILE_FOCUSED : 1
    speedMul += (speedTarget - speedMul) * (1 - Math.exp(-4 * dt))
    const spotTarget = anyFocus ? 1 : 0
    spot += (spotTarget - spot) * (1 - Math.exp(-6 * dt))
    if (Math.abs(spot - spotTarget) < 0.002) spot = spotTarget
    else busy = true

    if (reduced) {
      motion.ringPhase = STILL.ringPhase
      motion.twistPhase = STILL.twistPhase
      motion.yaw = 0
      motion.pitchOffset = 0
    } else {
      motion.ringPhase = (motion.ringPhase + IDLE.turn * shape.speed * speedMul * dt) % (2 * Math.PI)
      motion.twistPhase = (motion.twistPhase + IDLE.twist * shape.spin * speedMul * dt) % 1
      const mouse = pointer.inside && pointer.type === 'mouse'
      const px = mouse ? (pointer.x / vp.width) * 2 - 1 : 0
      const py = mouse ? (pointer.y / vp.height) * 2 - 1 : 0
      const k = 1 - Math.exp(-3 * dt)
      motion.yaw += (px * PARALLAX.yaw - motion.yaw) * k
      motion.pitchOffset += (py * PARALLAX.pitch - motion.pitchOffset) * k
      busy = true // the idle turn and the grain never rest
    }

    for (let i = 0; i < N; i++) {
      if (fade[i] < 1) {
        fade[i] = Math.min(1, fade[i] + dt / SET_FADE_SEC)
        busy = true
      }
      if (backAt[i] >= 0) {
        if (now >= backAt[i]) {
          backAt[i] = -1
          focusTween[i] = tweenTo(focusValue[i], 0, reduced ? 0 : MOTION.card.duration)
        }
        busy = true
      }
      const before = focusValue[i]
      focusValue[i] = tweenStep(focusTween[i], dt, ease)
      if (!tweenDone(focusTween[i])) busy = true
      if (before > 0 && focusValue[i] === 0 && backAt[i] < 0 && focused?.card !== i) {
        targets[i] = null
        if (overridden[i]) {
          overridden[i] = 0
          fadeCard(i, setSlot[i], currentSet === 'mono' ? 1 : 0, !reduced)
          busy = true
        }
      }
    }

    if (atlasReady && visible && externalPending && externalWanted) focusLesson(externalWanted, externalRoom)
    if (updatePointer(now)) busy = true
    computePoses()

    if (focused && !focused.shown && tweenDone(focusTween[focused.card])) {
      focused.shown = true
      emitOverlay()
    }

    if (atlasReady) {
      mesh.visible = true
      if (reduced) revealT = revealDur
      if (revealT < revealDur) {
        revealT = Math.min(revealDur, revealT + dt)
        busy = true
      }
      uniforms.uReveal.value = easeInOutCubic(revealT / revealDur)
    }
    uniforms.uDim.value = shape.dim
    uniforms.uSpot.value = spot
    uniforms.uTime.value = reduced ? 0 : clock
    writeInstances()
    renderer.render(scene, camera)

    return busy
  }

  // ---- events ----
  function onPointerMove(e: PointerEvent) {
    pointer.x = e.clientX
    pointer.y = e.clientY
    pointer.type = e.pointerType
    pointer.inside = true
    if (e.pointerType !== 'mouse') return
    pointer.movedAt = performance.now()
    if (!visible || !atlasReady) {
      // no ring to pick from (a lesson, practice or test page): updatePointer works it out once it shows
      pointer.stale = true
      return
    }
    pointer.eligible = pick.allows(e.target)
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
    if (e.pointerType === 'mouse' || !e.isPrimary) return
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }
  }
  function onPointerUp(e: PointerEvent) {
    if (e.pointerType === 'mouse') return
    const t = tap
    tap = null
    if (!t || t.id !== e.pointerId) return
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10 || performance.now() - t.t > 600) return
    const target = e.target
    // a tap on the overlay is its link's
    if (target instanceof Element && target.closest('[data-stage-overlay]')) return
    if (focused) {
      releaseFocus()
      return
    }
    if (!visible || !atlasReady || !pick.allows(target)) return
    pointer.type = e.pointerType
    const card = cardAt(e.clientX, e.clientY)
    if (card >= 0) focusCard(card, 'touch', null)
  }
  function onPointerCancel() {
    tap = null
  }
  function onScroll() {
    pointer.stale = true
    if (focused && focused.mode !== 'external' && Math.abs(window.scrollY - focused.scrollY) > vp.height * 0.25) releaseFocus()
    // a card in a list's room moves with the list (and goes back once the room scrolls away)
    else if (focused?.room) placeDirty = true
    wake()
  }
  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && focused && focused.mode !== 'external') releaseFocus()
  }
  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
    } else wake()
  }
  function onThemeChange() {
    bgDirty = true
    wake()
  }
  function onResize() {
    sizeDirty = true
    // a new width lays the page out again: let a hovered or tapped card go; a new height (a phone's
    // toolbar or keyboard coming or going) only moves it clear of the tab bar (applySize)
    const width = window.innerWidth
    if (width !== lastWindowWidth) {
      lastWindowWidth = width
      if (focused && focused.mode !== 'external') releaseFocus(true)
    }
    wake()
  }
  function onVisualViewportResize() {
    if (!focused) return
    placeDirty = true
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
  window.addEventListener('scroll', onScroll, passive)
  window.addEventListener('resize', onResize, passive)
  window.visualViewport?.addEventListener('resize', onVisualViewportResize, passive)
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
    if (externalWanted) externalPending = true
    wake()
  }
  // start the reveal once every cover is in (or after a few seconds with what has arrived)
  const readyTimer = window.setTimeout(markReady, 3500)
  void atlas.settled.then(markReady)

  return {
    setConfig(config) {
      if (disposed) return
      if (!config) {
        if (visible) {
          visible = false
          hiddenAt = performance.now()
          releaseFocus(true)
        }
        wake()
        return
      }
      const vec = configVector(config)
      const first = targetVec === null
      const asleep = !visible && !first && performance.now() - hiddenAt > SLEEP_AFTER_HIDE_MS
      if (first || reduced || asleep) {
        values.set(vec)
        velocities.fill(0)
      }
      if (asleep) {
        // shown again after a page without the ring: reveal again, quicker
        revealT = 0
        revealDur = REVEAL_AGAIN_SEC
      }
      targetVec = vec
      visible = true
      if (!currentSet || !sameSet(currentSet, config.set)) {
        if (focused && focused.mode !== 'external') releaseFocus()
        applySet(config.set, !first && !asleep)
      }
      wake()
    },
    setReducedMotion(next) {
      reduced = next
      if (next && targetVec) {
        values.set(targetVec)
        velocities.fill(0)
      }
      wake()
    },
    focusLesson,
    holdOverlay(kind, on) {
      hold[kind] = on
      wake()
    },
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
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onVisualViewportResize)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      darkQuery?.removeEventListener('change', onThemeChange)
      themeObserver.disconnect()
      sizeObserver.disconnect()
      if (focused?.shown) opts.onOverlay(null)
      focused = null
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
