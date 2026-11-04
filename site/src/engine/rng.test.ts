import { describe, expect, it } from 'vitest'
import { createRng, deriveSeed, hashString, randomSeed, toSeed } from './rng'

const draw = (seed: number, n = 20) => {
  const rng = createRng(seed)
  return Array.from({ length: n }, () => rng.next())
}

describe('createRng', () => {
  it('is deterministic per seed', () => {
    expect(draw(42)).toEqual(draw(42))
    expect(draw(0)).toEqual(draw(0))
    expect(draw(0xffff_ffff)).toEqual(draw(0xffff_ffff))
  })

  it('gives unrelated streams for nearby seeds', () => {
    expect(draw(1)).not.toEqual(draw(2))
    const firsts = new Set(Array.from({ length: 1000 }, (_, s) => createRng(s).int(0, 999)))
    expect(firsts.size).toBeGreaterThan(550) // ~632 expected for uniform draws
  })

  // Stored attempts are regenerated from their seeds, so the stream must never change.
  it('is stable across releases (golden values)', () => {
    const rng = createRng(12345)
    expect(Array.from({ length: 8 }, () => rng.int(1, 100))).toEqual([50, 72, 47, 73, 27, 27, 91, 2])
    const zero = createRng(0)
    expect(Array.from({ length: 3 }, () => zero.next())).toEqual([0.1276340070180595, 0.2554530606139451, 0.5167204516474158])
  })

  it('next() stays in [0, 1) and is roughly uniform', () => {
    const rng = createRng(99)
    const buckets = new Array(10).fill(0)
    for (let i = 0; i < 20000; i++) {
      const x = rng.next()
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
      buckets[Math.floor(x * 10)]++
    }
    for (const b of buckets) expect(Math.abs(b - 2000)).toBeLessThan(250)
  })

  it('int() is inclusive and covers the whole range', () => {
    const rng = createRng(5)
    const seen = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const n = rng.int(-3, 3)
      expect(Number.isInteger(n)).toBe(true)
      expect(n).toBeGreaterThanOrEqual(-3)
      expect(n).toBeLessThanOrEqual(3)
      seen.add(n)
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-3, -2, -1, 0, 1, 2, 3])
    expect(createRng(1).int(4, 4)).toBe(4)
  })

  it('nonZeroInt() never returns 0 and covers both signs', () => {
    const rng = createRng(6)
    const seen = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const n = rng.nonZeroInt(-2, 2)
      expect(n).not.toBe(0)
      seen.add(n)
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 1, 2])
    expect(createRng(1).nonZeroInt(3, 5)).toBeGreaterThanOrEqual(3)
    expect(createRng(1).nonZeroInt(-5, -3)).toBeLessThanOrEqual(-3)
    expect(createRng(1).nonZeroInt(0, 1)).toBe(1)
  })

  it('rejects invalid ranges loudly (author bugs)', () => {
    const rng = createRng(1)
    expect(() => rng.int(3, 1)).toThrow(RangeError)
    expect(() => rng.int(0.5, 2)).toThrow(RangeError)
    expect(() => rng.nonZeroInt(0, 0)).toThrow(RangeError)
    expect(() => rng.pick([])).toThrow(RangeError)
  })

  it('pick/shuffle/sign/bool behave', () => {
    const rng = createRng(8)
    const items = ['a', 'b', 'c', 'd', 'e'] as const
    const picks = new Set(Array.from({ length: 200 }, () => rng.pick(items)))
    expect(picks.size).toBe(5)
    const shuffled = rng.shuffle(items)
    expect([...shuffled].sort()).toEqual([...items])
    expect(items).toEqual(['a', 'b', 'c', 'd', 'e']) // input untouched
    const signs = new Set(Array.from({ length: 50 }, () => rng.sign()))
    expect([...signs].sort()).toEqual([-1, 1])
    const trues = Array.from({ length: 4000 }, () => rng.bool(0.25)).filter(Boolean).length
    expect(trues / 4000).toBeGreaterThan(0.2)
    expect(trues / 4000).toBeLessThan(0.3)
    expect(Array.from({ length: 50 }, () => rng.bool(0)).some(Boolean)).toBe(false)
    expect(Array.from({ length: 50 }, () => rng.bool(1)).every(Boolean)).toBe(true)
  })

  it('accepts any number as a seed', () => {
    expect(draw(-1)).toEqual(draw(-1))
    expect(draw(1.5)).not.toEqual(draw(2.5))
    expect(toSeed(Number.NaN)).toBe(0)
    expect(toSeed(7)).toBe(7)
  })
})

describe('seed utilities', () => {
  it('randomSeed returns distinct uint32 values', () => {
    const seeds = Array.from({ length: 100 }, randomSeed)
    for (const s of seeds) {
      expect(Number.isInteger(s)).toBe(true)
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThan(2 ** 32)
    }
    expect(new Set(seeds).size).toBeGreaterThan(95)
  })

  it('hashString and deriveSeed are stable uint32s', () => {
    expect(hashString('abc')).toBe(hashString('abc'))
    expect(hashString('abc')).not.toBe(hashString('abd'))
    expect(hashString('')).toBe(0x811c9dc5)
    expect(deriveSeed(1, 'a')).toBe(deriveSeed(1, 'a'))
    expect(deriveSeed(1, 'a')).not.toBe(deriveSeed(1, 'b'))
    expect(deriveSeed(1, 'a')).toBeLessThan(2 ** 32)
  })
})
