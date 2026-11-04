/** In-memory Storage double for tests (Node has no localStorage). */
export class MemoryStorage implements Storage {
  private data = new Map<string, string>()
  /** keys passed to setItem, in order (including failed writes) */
  writes: string[] = []
  /** when set, every setItem throws (simulates quota / private mode) */
  failWrites = false

  get length(): number {
    return this.data.size
  }

  clear(): void {
    this.data.clear()
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }

  /** how many times the key was written */
  writeCount(key: string): number {
    return this.writes.filter((k) => k === key).length
  }

  setItem(key: string, value: string): void {
    this.writes.push(key)
    if (this.failWrites) throw new DOMException('quota', 'QuotaExceededError')
    this.data.set(key, String(value))
  }
}

/** A 'storage' event as another tab would produce it. */
export function storageEvent(key: string | null, newValue: string | null): Event {
  return Object.assign(new Event('storage'), { key, newValue })
}
