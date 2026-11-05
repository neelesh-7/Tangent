/**
 * Tiny in-memory fixed-window counter. Good enough for a single Node process;
 * swap for a shared store if the API ever runs on more than one instance.
 */

interface Window {
  count: number
  resetAt: number
}

export interface RateLimiterOptions {
  /** max hits per window before `isLimited` returns true */
  limit: number
  windowMs: number
  /** hard cap on tracked keys so a flood of unique keys can't exhaust memory */
  maxKeys?: number
  now?: () => number
}

export class RateLimiter {
  readonly limit: number
  readonly windowMs: number
  private readonly maxKeys: number
  private readonly now: () => number
  private readonly windows = new Map<string, Window>()
  private readonly timer: NodeJS.Timeout

  constructor(opts: RateLimiterOptions) {
    this.limit = opts.limit
    this.windowMs = opts.windowMs
    this.maxKeys = opts.maxKeys ?? 50_000
    this.now = opts.now ?? Date.now
    this.timer = setInterval(() => this.sweep(), Math.min(opts.windowMs, 60_000))
    this.timer.unref()
  }

  /** True once `limit` hits have been recorded for `key` in the current window. */
  isLimited(key: string): boolean {
    const w = this.current(key)
    return w !== undefined && w.count >= this.limit
  }

  hit(key: string): void {
    const now = this.now()
    const w = this.current(key)
    if (w) {
      w.count += 1
      return
    }
    if (this.windows.size >= this.maxKeys) this.evict()
    this.windows.set(key, { count: 1, resetAt: now + this.windowMs })
  }

  /** Hits recorded for `key` in its current window (0 when none). */
  count(key: string): number {
    return this.current(key)?.count ?? 0
  }

  /** Milliseconds until `key`'s current window ends (0 when it has none). */
  resetIn(key: string): number {
    const w = this.current(key)
    return w ? Math.max(0, w.resetAt - this.now()) : 0
  }

  reset(key: string): void {
    this.windows.delete(key)
  }

  dispose(): void {
    clearInterval(this.timer)
    this.windows.clear()
  }

  private current(key: string): Window | undefined {
    const w = this.windows.get(key)
    if (!w) return undefined
    if (w.resetAt <= this.now()) {
      this.windows.delete(key)
      return undefined
    }
    return w
  }

  private sweep(): void {
    const now = this.now()
    for (const [key, w] of this.windows) if (w.resetAt <= now) this.windows.delete(key)
  }

  private evict(): void {
    this.sweep()
    // Still full: drop the oldest entries (Map iterates in insertion order).
    const excess = this.windows.size - this.maxKeys + 1
    if (excess <= 0) return
    let dropped = 0
    for (const key of this.windows.keys()) {
      if (dropped >= excess) break
      this.windows.delete(key)
      dropped += 1
    }
  }
}
