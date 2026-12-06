/** Tiny toast queue (confirmation messages after sign-in, reset, ...). Render <Toaster /> once. */
import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  message: string
  tone: 'success' | 'info'
}

const DEFAULT_MS = 4_500
/** Long enough to read a two-sentence message, like "you've been signed out, and why". */
export const LONG_TOAST_MS = 10_000
const MAX_VISIBLE = 3

let toasts: readonly Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()
const timers = new Map<number, ReturnType<typeof setTimeout>>()

function emit(next: readonly Toast[]) {
  toasts = next
  for (const l of [...listeners]) l()
}

export function showToast(message: string, tone: Toast['tone'] = 'success', durationMs = DEFAULT_MS): number {
  const id = nextId++
  emit([...toasts, { id, message, tone }].slice(-MAX_VISIBLE))
  timers.set(
    id,
    setTimeout(() => dismissToast(id), durationMs),
  )
  return id
}

export function dismissToast(id: number): void {
  const t = timers.get(id)
  if (t !== undefined) clearTimeout(t)
  timers.delete(id)
  if (toasts.some((x) => x.id === id)) emit(toasts.filter((x) => x.id !== id))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => toasts

export function useToasts(): readonly Toast[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
