/**
 * Seeded pseudo-random numbers for problem generators.
 *
 * `createRng(seed)` returns an sfc32 generator whose 128-bit state is expanded
 * from the 32-bit seed with splitmix32, so nearby seeds (1, 2, 3, ...) give
 * unrelated streams. The same seed always yields the same sequence on every
 * platform (only 32-bit integer maths is used).
 */
import type { Rng } from './types'

const UINT32 = 0x1_0000_0000

/** Normalise any number to a uint32 seed (non-integers and negatives are folded in deterministically). */
export function toSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0
  if (Number.isInteger(seed) && seed >= 0 && seed < UINT32) return seed
  // Fold the float's bits so 1.5 and 2.5 still differ.
  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, seed)
  return (view.getUint32(0) ^ Math.imul(view.getUint32(4), 0x9e3779b1)) >>> 0
}

function splitmix32(state: number): () => number {
  let s = state >>> 0
  return () => {
    s = (s + 0x9e3779b9) >>> 0
    let z = s
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad)
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97)
    return (z ^ (z >>> 15)) >>> 0
  }
}

function assertIntRange(fn: string, min: number, max: number): void {
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new RangeError(`rng.${fn}(${min}, ${max}): bounds must be integers`)
  }
  if (min > max) throw new RangeError(`rng.${fn}(${min}, ${max}): min must be <= max`)
}

class Sfc32 implements Rng {
  private a: number
  private b: number
  private c: number
  private d: number

  constructor(seed: number) {
    const mix = splitmix32(toSeed(seed))
    this.a = mix()
    this.b = mix()
    this.c = mix()
    this.d = mix()
    // Discard the first outputs so weak seeds are fully mixed.
    for (let i = 0; i < 12; i++) this.nextUint32()
  }

  private nextUint32(): number {
    const t = (((this.a + this.b) >>> 0) + this.d) >>> 0
    this.d = (this.d + 1) >>> 0
    this.a = this.b ^ (this.b >>> 9)
    this.b = (this.c + (this.c << 3)) >>> 0
    this.c = ((this.c << 21) | (this.c >>> 11)) >>> 0
    this.c = (this.c + t) >>> 0
    return t
  }

  next(): number {
    return this.nextUint32() / UINT32
  }

  int(min: number, max: number): number {
    assertIntRange('int', min, max)
    return min + Math.floor(this.next() * (max - min + 1))
  }

  nonZeroInt(min: number, max: number): number {
    assertIntRange('nonZeroInt', min, max)
    const span = max - min + 1
    const hasZero = min <= 0 && max >= 0
    const count = hasZero ? span - 1 : span
    if (count <= 0) throw new RangeError(`rng.nonZeroInt(${min}, ${max}): range contains only 0`)
    const k = min + Math.floor(this.next() * count)
    return hasZero && k >= 0 ? k + 1 : k
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('rng.pick: empty list')
    return items[Math.floor(this.next() * items.length)] as T
  }

  shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice()
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1))
      const tmp = out[i] as T
      out[i] = out[j] as T
      out[j] = tmp
    }
    return out
  }

  sign(): 1 | -1 {
    return this.next() < 0.5 ? 1 : -1
  }

  bool(pTrue = 0.5): boolean {
    return this.next() < pTrue
  }
}

/** Deterministic generator: `createRng(42).int(1, 6)` is the same on every device. */
export function createRng(seed: number): Rng {
  return new Sfc32(seed)
}

/** A fresh, unpredictable uint32 seed (crypto-backed in browsers and Node). */
export function randomSeed(): number {
  const c = globalThis.crypto
  if (c && typeof c.getRandomValues === 'function') {
    return c.getRandomValues(new Uint32Array(1))[0] as number
  }
  return Math.floor(Math.random() * UINT32) >>> 0
}

/** 32-bit FNV-1a hash of a string, e.g. to derive a stable seed from an id: `hashString('mcv4u.u1.l1')`. */
export function hashString(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Derive an independent child seed: `deriveSeed(seed, 'part-b')`. */
export function deriveSeed(seed: number, salt: string | number): number {
  return splitmix32((toSeed(seed) ^ hashString(String(salt))) >>> 0)()
}
