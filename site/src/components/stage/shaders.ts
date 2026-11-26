/**
 * The ring's shader (our own). Unlit:
 * - faces show the lesson's cover from the atlas, crossfading between two covers when the set changes;
 * - the thin sides show the cover's border, heavily blurred (a high mip level), and a little lighter
 *   and see-through, which reads as thick glass;
 * - a soft bevel lightens the faces near their edges and lets a little of what is behind through;
 * - cards not in focus are dimmed and slightly desaturated; the mono set is greyscale, and the card
 *   coming forward gets its colour back (the overlay over it shows the colour cover and teaser);
 * - film grain; and a load reveal that fades cards in from the page colour, nearest first.
 * Cards coming forward have their depth pulled towards the near plane so they draw over the ring.
 *
 * Page text sits over the ring, and the covers are white whiteboards: the bevel and the sides only
 * lighten a card towards its own dimmed white (`level`), never past it, so a card's brightest point
 * is its cover's brightest point times `level`. stageContrast.test.ts checks every preset's dim
 * against white text through shadeGrey, this shader's brightness in JS.
 */

/** The shader's brightness steps (GLSL below and shadeGrey use the same numbers). */
export const SHADE = {
  /** saturation of a card not in focus */
  restSaturation: 0.78,
  /** how far the bevel lightens a face's edge towards the card's own white */
  bevelLift: 0.1,
  /** how far the glass sides are lightened towards the card's own white */
  sideLift: 0.3,
  /** the rest of the ring darkens to this while a card is in front */
  spotDim: 0.82,
} as const

/** A number as a GLSL float literal. */
function f(n: number): string {
  return Number.isInteger(n) ? n.toFixed(1) : String(n)
}

/**
 * What the shader makes of a grey cover value `c` (0..1, as stored: sRGB), before grain and the load
 * reveal: dimmed by `dim` unless in focus, then lightened towards that level by the bevel (0..1 at
 * a face's edge) or on the glass sides.
 */
export function shadeGrey(c: number, o: { dim: number; focus?: number; spot?: number; bevel?: number; side?: boolean }): number {
  const focus = o.focus ?? 0
  const level = (1 - o.dim + o.dim * focus) * (1 + (SHADE.spotDim - 1) * (o.spot ?? 0) * (1 - focus))
  let col = c * level
  if (o.side) col += (level - col) * SHADE.sideLift
  else col += (level - col) * SHADE.bevelLift * (o.bevel ?? 0)
  return col
}

export const VERTEX_SHADER = /* glsl */ `
attribute vec3 aSlot;   // cover before, cover after, crossfade 0..1
attribute vec4 aState;  // focus 0..1, pull to front 0..1, greyscale 0..1, opacity

uniform vec2 uCardSize;

varying vec2 vUv;
varying vec2 vLocal;
varying float vSide;
varying vec3 vSlot;
varying vec4 vState;
varying float vDepth;

void main() {
  vUv = uv;
  vLocal = position.xy / uCardSize + 0.5;
  vSide = 1.0 - step(0.5, abs(normal.z));
  vSlot = aSlot;
  vState = aState;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  vec4 clip = projectionMatrix * mv;
  // a card on its way to the front draws over the ring: move its depth towards the near plane
  clip.z = mix(clip.z, -0.985 * clip.w, aState.y);
  gl_Position = clip;
}
`

export const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uGrid;      // columns, cell pitch u, cell pitch v
uniform vec4 uCell;      // gutter u, gutter v, cell size u, cell size v
uniform vec3 uBg;        // the page colour
uniform vec2 uCardSize;
uniform vec2 uDepthRange;
uniform float uDim;
uniform float uSpot;
uniform float uTime;
uniform float uGrain;
uniform float uReveal;
uniform float uBevel;

varying vec2 vUv;
varying vec2 vLocal;
varying float vSide;
varying vec3 vSlot;
varying vec4 vState;
varying float vDepth;

vec2 atlasUv(float slot, vec2 uv) {
  float col = mod(slot, uGrid.x);
  float row = floor((slot + 0.5) / uGrid.x);
  return vec2(col * uGrid.y, row * uGrid.z) + uCell.xy + vec2(uv.x, 1.0 - uv.y) * uCell.zw;
}

float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

void main() {
  // the sides sample the cover's border, blurred
  vec2 uv = mix(vUv, clamp(vLocal, 0.04, 0.96), vSide);
  float bias = vSide * 5.0;
  vec3 a = texture2D(uAtlas, atlasUv(vSlot.x, uv), bias).rgb;
  vec3 b = texture2D(uAtlas, atlasUv(vSlot.y, uv), bias).rgb;
  vec3 col = mix(a, b, vSlot.z);

  float focus = vState.x;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  // greyscale in the mono set, except as the card comes forward
  float sat = mix(${f(SHADE.restSaturation)}, 1.0, focus) * (1.0 - vState.z * (1.0 - focus));
  col = mix(vec3(lum), col, sat);
  // the card's own white: dimmed unless in focus, darker still while another card is in front
  float level = mix(1.0 - uDim, 1.0, focus) * mix(1.0, ${f(SHADE.spotDim)}, uSpot * (1.0 - focus));
  col *= level;

  // bevel: lighter (towards the card's own white, never past it) and a little see-through towards each edge of the face
  vec2 toEdge = (0.5 - abs(vLocal - 0.5)) * uCardSize;
  float bevel = 1.0 - smoothstep(0.0, uBevel, min(toEdge.x, toEdge.y));
  bevel *= bevel;
  col = mix(col, vec3(level), ${f(SHADE.bevelLift)} * bevel * (1.0 - vSide));
  float alpha = 1.0 - 0.2 * bevel;

  // glass sides: lighter in the same way, and see-through
  col = mix(col, vec3(level), ${f(SHADE.sideLift)} * vSide);
  alpha = mix(alpha, 0.8, vSide);

  // film grain
  col += (hash(gl_FragCoord.xy + floor(uTime * 24.0) * 17.0) - 0.5) * uGrain;

  // load reveal: nearest first, fading in from the page colour
  float d = clamp((vDepth - uDepthRange.x) / max(uDepthRange.y - uDepthRange.x, 0.001), 0.0, 1.0);
  float vis = clamp((uReveal * 1.4 - d) / 0.4, 0.0, 1.0) * vState.w;
  if (vis < 0.004) discard;
  gl_FragColor = vec4(mix(uBg, col, vis), alpha * vis);
}
`
