import { useEffect } from 'react'
import { recordVideoProgress } from '../../lib/progress/store'

const REPORT_EVERY_MS = 5000

/**
 * Reports viewing progress to the progress store: every ~5 s while playing,
 * and on pause, end, seek-while-paused, tab hide, page hide and unmount.
 * `playedDeltaSec` is real (wall-clock) playback time since the last report,
 * excluding time spent paused, buffering or seeking. Nothing is recorded
 * until the video has actually played (opening a lesson page is not a view).
 */
export function useProgressReporter(video: HTMLVideoElement | null, lessonId: string, fallbackDurationSec: number): void {
  useEffect(() => {
    if (!video) return
    let playingSince: number | null = null
    let pending = 0
    let lastPos = -1
    let hasPlayed = false

    const accumulate = () => {
      if (playingSince !== null) {
        const now = performance.now()
        pending += (now - playingSince) / 1000
        playingSince = now
      }
    }
    const report = () => {
      if (!hasPlayed) return
      accumulate()
      const positionSec = video.currentTime
      if (pending < 0.05 && Math.abs(positionSec - lastPos) < 0.5) return
      const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : fallbackDurationSec
      const playedDeltaSec = Math.round(pending * 10) / 10
      pending = 0
      lastPos = positionSec
      recordVideoProgress(lessonId, { positionSec, durationSec, playedDeltaSec })
    }

    const onPlaying = () => {
      hasPlayed = true
      playingSince = performance.now()
    }
    const onStall = () => {
      accumulate()
      playingSince = null
    }
    const onPause = () => {
      onStall()
      report()
    }
    const onSeeked = () => {
      if (video.paused) report()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') report()
    }

    video.addEventListener('playing', onPlaying)
    video.addEventListener('waiting', onStall)
    video.addEventListener('seeking', onStall)
    video.addEventListener('pause', onPause)
    video.addEventListener('ended', onPause)
    video.addEventListener('seeked', onSeeked)
    window.addEventListener('pagehide', report)
    document.addEventListener('visibilitychange', onVisibility)
    if (!video.paused && !video.seeking) onPlaying()

    const interval = window.setInterval(() => {
      if (playingSince !== null) report()
    }, REPORT_EVERY_MS)

    return () => {
      window.clearInterval(interval)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('waiting', onStall)
      video.removeEventListener('seeking', onStall)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onPause)
      video.removeEventListener('seeked', onSeeked)
      window.removeEventListener('pagehide', report)
      document.removeEventListener('visibilitychange', onVisibility)
      report()
    }
  }, [video, lessonId, fallbackDurationSec])
}
