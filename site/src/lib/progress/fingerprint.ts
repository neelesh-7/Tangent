/**
 * Cheap content fingerprint of the parts of ProgressState that sync cares
 * about (attempt ids, session outcomes, video progress and the days videos
 * were played on). Two states with the same fingerprint need no upload. Skills
 * are derived, deviceId/updatedAt are per-copy metadata, so neither is
 * included. Nor is firstVisit: it goes up with the next upload of real
 * progress, never on its own (sync.ts).
 */
import type { ProgressState } from './types'

/** Two independent 32-bit FNV-1a lanes → 16 hex chars. */
class Hasher {
  private a = 0x811c9dc5
  private b = 0x01000193 ^ 0x9e3779b9

  add(text: string): this {
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i)
      this.a = Math.imul(this.a ^ c, 0x01000193)
      this.b = Math.imul(this.b ^ c, 0x01000193) ^ (this.b >>> 13)
    }
    // field separator so "ab"+"c" differs from "a"+"bc"
    this.a = Math.imul(this.a ^ 0x1f, 0x01000193)
    this.b = Math.imul(this.b ^ 0x1f, 0x01000193)
    return this
  }

  digest(): string {
    return (this.a >>> 0).toString(16).padStart(8, '0') + (this.b >>> 0).toString(16).padStart(8, '0')
  }
}

export function progressFingerprint(s: ProgressState): string {
  const h = new Hasher()
  h.add(`a${s.attempts.length}`)
  for (const a of s.attempts) h.add(a.id)
  h.add(`s${s.sessions.length}`)
  for (const x of s.sessions) {
    h.add(`${x.id}|${x.finishedAt ?? '-'}|${x.attemptIds.length}|${x.correct}|${x.total}|${x.timedOut === true ? 1 : 0}`)
  }
  if (s.baseline) h.add(`b${s.baseline.at}|${Object.keys(s.baseline.skills).length}|${s.baseline.ups.length}`)
  const lessons = Object.keys(s.videos).sort()
  h.add(`v${lessons.length}`)
  for (const id of lessons) {
    const v = s.videos[id]
    // the days it was played on: a merge can add a day without changing the totals
    const played = v.days ?? {}
    const days = Object.keys(played)
      .sort()
      .map((k) => `${k}:${played[k].at}:${played[k].sec}${played[k].total ? 't' : ''}`)
      .join(',')
    h.add(`${id}|${v.maxWatchedSec}|${v.watchedSec}|${v.lastPositionSec}|${v.durationSec}|${v.completed ? 1 : 0}|${days}`)
  }
  return h.digest()
}
