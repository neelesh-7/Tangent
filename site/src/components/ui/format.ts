/** Seconds → "4:32" or "1:02:03". Non-finite or negative input reads as 0:00. */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** Seconds → spoken form for screen readers: "4 minutes 32 seconds". */
export function spokenDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const parts: string[] = []
  if (h) parts.push(`${h} hour${h === 1 ? '' : 's'}`)
  if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`)
  if (sec || parts.length === 0) parts.push(`${sec} second${sec === 1 ? '' : 's'}`)
  return parts.join(' ')
}

/** Seconds → "12 min" (rounded, minimum 1). */
export function formatMinutes(totalSec: number): string {
  return `${Math.max(1, Math.round(totalSec / 60))} min`
}
