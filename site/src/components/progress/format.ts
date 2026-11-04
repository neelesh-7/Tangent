/** Display formatting for the progress dashboard (en-CA). */

const dateFmt = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })
const shortDateFmt = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' })
const longDayFmt = new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('en-CA', { hour: 'numeric', minute: '2-digit' })

/** "Nov 4, 2026" (or "Nov 4" within the current year). */
export function formatDate(ts: number, now: number = Date.now()): string {
  const sameYear = new Date(ts).getFullYear() === new Date(now).getFullYear()
  return (sameYear ? shortDateFmt : dateFmt).format(ts)
}

export function formatFullDate(ts: number): string {
  return dateFmt.format(ts)
}

export function formatDay(ts: number): string {
  return longDayFmt.format(ts)
}

export function formatTime(ts: number): string {
  return timeFmt.format(ts)
}

/** 75 → "1:15", 3600 → "60:00". */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 42 → "42 s", 600 → "10 min", 4000 → "1 h 7 min". */
export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  if (s < 60) return `${s} s`
  const min = Math.round(s / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const rest = min % 60
  return rest ? `${h} h ${rest} min` : `${h} h`
}

/** "just now", "5 min ago", "3 h ago", else a date. */
export function formatRelative(ts: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - ts)
  if (diff < 45_000) return 'just now'
  const min = Math.round(diff / 60_000)
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  return formatDate(ts, now)
}

export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n.toLocaleString('en-CA')} ${n === 1 ? one : many}`
}
