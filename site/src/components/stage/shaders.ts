/**
 * The ring's shader (our own). Unlit:
 * - faces show the lesson's cover from the atlas, and the open card its teaser (a video texture)
 *   once it plays, crossfading in;
 * - the thin sides show the cover's border, heavily blurred (a high mip level), and a little lighter
 *   and see-through, which reads as thick glass;
 * - a soft bevel lightens the faces near their edges and lets a little of what is behind through;
 * - cards are dimmed and slightly desaturated, and dimmer still outside the unit a page brings out
 *   (`shade`) or while another card is open (`spot`); a card opens to full brightness and colour
 *   only where no text is over it (`lit`: the browse section, the array beside the units text); the
 *   whole ring sheds the dim while no page text is on screen (`bright`, stageMath ringBright: the
 *   browse section's hold);
 * - the units array's open card carries its play overlay on its face (cardOverlay.ts: up to three
 *   at once, one texture each, so a card closing keeps its own as it fades), drawn over its cover or
 *   teaser after the dim, so its white text keeps its contrast on its own dark backing;
 * - the mono set is greyscale; film grain; a load reveal that fades cards in from the page
 *   colour, nearest first; and an overall fade (`uFade`) for reduced motion's crossfades.
 * An open card has its depth pulled towards the near plane so it draws over its neighbours.
 *
 * Page text sits over the ring, and the covers are white whiteboards: the bevel and the sides only
 * lighten a card towards its own dimmed white (`level`), never past it, so a card's brightest point
 * is its cover's brightest point times `level`. stageContrast.test.ts checks every preset's dim
 * against white text through shadeGrey, this shader's brightness in JS.
 */

/** The shader's brightness steps (GLSL below and shadeGrey use the same numbers). */
export const SHADE = {
  /** saturation of a card not open */
  restSaturation: 0.78,
  /** how far the bevel lightens a face's edge towards the card's own white */
  bevelLift: 0.1,
  /** how far the glass sides are lightened towards the card's own white */
  sideLift: 0.3,
  /** the rest of the ring darkens to this while a card is open */
  spotDim: 0.82,
  /** a card outside the unit a page brings out darkens to this */
  recede: 0.62,
  /**
   * on a phone (under 768 px) the whole ring darkens to this where text is over it: the text
   * covers most of the screen there and the cards are drawn large, so a whiteboard's white reaches
   * the text at full resolution (stageContrast.test.ts checks white text over a pure white cover)
   */
  phone: 0.8,
  /** the array behind the text on a phone (the units band) is this much darker still, all but its active card */
  band: 0.78,
  /** the film grain adds up to this much brightness (uGrain / 2) */
  grain: 0.025,
} as const

/** A number as a GLSL float literal. */
function f(n: number): string {
  return Number.isInteger(n) ? n.toFixed(1) : String(n)
}

/**
 * What the shader makes of a grey cover value `c` (0..1, as stored: sRGB), before grain and the load
 * reveal: dimmed by `dim` (less by `bright`, 0..1, where no page text is on screen; and more by
 * `shade` 0..1 and `spot`) unless lit, then lightened towards that level by the bevel (0..1 at a
 * face's edge) or on the glass sides.
 */
export function shadeGrey(c: number, o: { dim: number; lit?: number; spot?: number; shade?: number; bevel?: number; side?: boolean; bright?: number }): number {
  const lit = o.lit ?? 0
  const rest = (1 - o.dim * (1 - (o.bright ?? 0))) * (o.shade ?? 1) * (1 + (SHADE.spotDim - 1) * (o.spot ?? 0))
  const level = rest + (1 - rest) * lit
  let col = c * level
  if (o.side) col += (level - col) * SHADE.sideLift
  else col += (level - col) * SHADE.bevelLift * (o.bevel ?? 0)
  return col
}

export const VERTEX_SHADER = /* glsl */ `
attribute vec4 aCard;   // cover slot, lit 0..1, greyscale 0..1, opacity 0..1
attribute vec2 aShade;  // pull to the front 0..1, brightness 0..1 (receding cards)

uniform vec2 uCardSize;

varying vec2 vUv;
varying vec2 vLocal;
varying float vSide;
varying vec4 vCard;
varying float vShade;
varying float vDepth;

void main() {
  vUv = uv;
  vLocal = position.xy / uCardSize + 0.5;
  vSide = 1.0 - step(0.5, abs(normal.z));
  vCard = aCard;
  vShade = aShade.y;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  vec4 clip = projectionMatrix * mv;
  // an open card draws over its neighbours: move its depth towards the near plane
  clip.z = mix(clip.z, -0.985 * clip.w, aShade.x);
  gl_Position = clip;
}
`

export const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uAtlas;
uniform sampler2D uVideo;
uniform vec3 uGrid;      // columns, cell pitch u, cell pitch v
uniform vec4 uCell;      // gutter u, gutter v, cell size u, cell size v
uniform vec3 uBg;        // the page colour
uniform vec2 uCardSize;
uniform vec2 uDepthRange;
uniform float uDim;
uniform float uBright;   // 0..1: no page text on screen, the ring sheds its dim
uniform float uSpot;
uniform float uTime;
uniform float uGrain;
uniform float uReveal;
uniform float uFade;
uniform float uBevel;
uniform float uVideoSlot;
uniform float uVideoMix;
uniform sampler2D uOver0;
uniform sampler2D uOver1;
uniform sampler2D uOver2;
uniform vec3 uOverCard;  // the card each overlay is on (-10: none)
uniform vec3 uOverMix;   // how much of each shows, 0..1
uniform float uOverShare; // the share of the face's height, from its bottom, an overlay covers

varying vec2 vUv;
varying vec2 vLocal;
varying float vSide;
varying vec4 vCard;
varying float vShade;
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
  vec3 col = texture2D(uAtlas, atlasUv(vCard.x, uv), bias).rgb;
  // the open card's teaser, on its faces
  vec3 clip = texture2D(uVideo, vec2(uv.x, 1.0 - uv.y)).rgb;
  float playing = uVideoMix * (1.0 - step(0.5, abs(vCard.x - uVideoSlot))) * (1.0 - vSide);
  col = mix(col, clip, playing);

  float lit = vCard.y;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  // greyscale in the mono set, except as the card opens
  float sat = mix(${f(SHADE.restSaturation)}, 1.0, max(lit, uBright)) * (1.0 - vCard.z * (1.0 - lit));
  col = mix(vec3(lum), col, sat);
  // the card's own white: dimmed (less where no page text is on screen; more outside the unit
  // brought out, and while another card is open) unless lit
  float rest = (1.0 - uDim * (1.0 - uBright)) * vShade * mix(1.0, ${f(SHADE.spotDim)}, uSpot);
  float level = mix(rest, 1.0, lit);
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

  // the play overlay, on the face of the units array's open card (sampled everywhere, used on its card only)
  vec2 ouv = vec2(uv.x, clamp((uOverShare - uv.y) / uOverShare, 0.0, 1.0));
  float face = (1.0 - vSide) * step(uv.y, uOverShare);
  vec4 o0 = texture2D(uOver0, ouv);
  vec4 o1 = texture2D(uOver1, ouv);
  vec4 o2 = texture2D(uOver2, ouv);
  float w0 = uOverMix.x * (1.0 - step(0.5, abs(vCard.x - uOverCard.x))) * face;
  float w1 = uOverMix.y * (1.0 - step(0.5, abs(vCard.x - uOverCard.y))) * face;
  float w2 = uOverMix.z * (1.0 - step(0.5, abs(vCard.x - uOverCard.z))) * face;
  float oa = o0.a * w0 + o1.a * w1 + o2.a * w2;
  col = col * (1.0 - oa) + o0.rgb * o0.a * w0 + o1.rgb * o1.a * w1 + o2.rgb * o2.a * w2;
  alpha = mix(alpha, 1.0, oa);

  // film grain
  col += (hash(gl_FragCoord.xy + floor(uTime * 24.0) * 17.0) - 0.5) * uGrain;

  // load reveal: nearest first, fading in from the page colour
  float d = clamp((vDepth - uDepthRange.x) / max(uDepthRange.y - uDepthRange.x, 0.001), 0.0, 1.0);
  float vis = clamp((uReveal * 1.4 - d) / 0.4, 0.0, 1.0) * vCard.w * uFade;
  if (vis < 0.004) discard;
  gl_FragColor = vec4(mix(uBg, col, vis), alpha * vis);
}
`
