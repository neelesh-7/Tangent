/** Display helpers shared by the problem UI. */

/** 75 → "1:15"; 3725 → "1:02:05". */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m)
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}

/** 45 → "45 s"; 252 → "4 min 12 s"; 3720 → "1 h 2 min". */
export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  if (s < 60) return `${s} s`
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return m ? `${h} h ${m} min` : `${h} h`
  return sec ? `${m} min ${sec} s` : `${m} min`
}

/** Spoken form for screen readers: 125 → "2 minutes 5 seconds". */
export function formatDurationSpoken(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const m = Math.floor(s / 60)
  const sec = s % 60
  const parts: string[] = []
  if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`)
  if (sec || !m) parts.push(`${sec} second${sec === 1 ? '' : 's'}`)
  return parts.join(' ')
}

/** Rounded minutes for estimates: "about 12 min" (never "0 min"). */
export function formatMinutes(minutes: number): string {
  const m = Math.max(1, Math.round(minutes))
  return `${m} min`
}

/** 0 → "(a)", 1 → "(b)". */
export function partLetter(index: number): string {
  return `(${String.fromCharCode(97 + (index % 26))})`
}

export function percent(correct: number, total: number): number {
  return total > 0 ? Math.round((correct / total) * 100) : 0
}

export function pluralise(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** Rough spoken form of a short LaTeX snippet for aria labels: "f'(x) =" stays, "\frac{dy}{dx}" → "dy over dx". */
export function latexToSpeech(latex: string): string {
  let out = latex.replace(/\\left|\\right/g, '')
  for (let i = 0; i < 4; i++) out = out.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1 over $2')
  return out
    .replace(/\\(sin|cos|tan|ln|log|sqrt|pi|theta)/g, ' $1 ')
    .replace(/\\[a-zA-Z]+|[{}\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
