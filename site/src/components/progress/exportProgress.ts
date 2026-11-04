import { dayKey } from '../../lib/progress/dates'
import { flushProgress, getProgress } from '../../lib/progress/store'

/** Download this device's progress as a JSON file. */
export function downloadProgressJson(): void {
  flushProgress()
  const blob = new Blob([JSON.stringify(getProgress(), null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `tangent-progress-${dayKey(Date.now())}.json`
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
