/**
 * localStorage access that never throws. Private mode, disabled storage and
 * quota errors all fall back to an in-memory copy so the app keeps working
 * for the rest of the page's life (it just won't survive a reload).
 */
export interface SafeStorage {
  get(key: string): string | null
  /** Returns false when the value could only be kept in memory. */
  set(key: string, value: string): boolean
  remove(key: string): void
  /** False once the browser has refused a write (or never offered storage). */
  readonly persistent: boolean
}

function probeLocalStorage(): Storage | null {
  try {
    const ls = globalThis.localStorage
    if (!ls) return null
    const probe = '__tangent_probe__'
    ls.setItem(probe, probe)
    ls.removeItem(probe)
    return ls
  } catch {
    return null
  }
}

export function createSafeStorage(backend: Storage | null = probeLocalStorage()): SafeStorage {
  // Values the browser refused to store; they shadow the backend until a later write succeeds.
  const memory = new Map<string, string>()
  let persistent = backend !== null

  return {
    get(key) {
      const shadow = memory.get(key)
      if (shadow !== undefined) return shadow
      if (!backend) return null
      try {
        return backend.getItem(key)
      } catch {
        return null
      }
    },
    set(key, value) {
      if (backend) {
        try {
          backend.setItem(key, value)
          memory.delete(key)
          return true
        } catch {
          persistent = false
        }
      }
      memory.set(key, value)
      return false
    },
    remove(key) {
      memory.delete(key)
      if (!backend) return
      try {
        backend.removeItem(key)
      } catch {
        // nothing useful to do; the memory copy is already gone
      }
    },
    get persistent() {
      return persistent
    },
  }
}

let shared: SafeStorage | null = null

/** Process-wide storage instance, created on first use. */
export function safeStorage(): SafeStorage {
  shared ??= createSafeStorage()
  return shared
}

/** JSON.parse that returns undefined instead of throwing. */
export function parseJson(raw: string | null): unknown {
  if (raw === null || raw === '') return undefined
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}
