import { useEffect } from 'react'
import { recordVideoProgress } from '../../lib/progress/store'

const REPORT_EVERY_MS = 5000
/**
 * At most this much playing time is taken to have passed since the last 'timeupdate' when a seek
 * starts. Browsers send one about every 250 ms while playing, so a stretch ends where playback
 * really was before the seek rather than up to half a second (a second at 2x) short of it, and a
 * guess never runs on far when playback stalled without telling.
 */
export const SEEK_GUESS_MAX_SEC = 0.5

type ReportFn = typeof recordVideoProgress

/**
 * Reports viewing progress to the progress store, one stretch of playback at a time: every ~5 s
 * while playing, on pause, on end, when a skip or seek starts (where playback was just before it,
 * with the time played so far) and when it lands (the new position, nothing played), when the
 * file is swapped (a quality switch), on tab hide, page hide and when it stops reporting. A seek's
 * events already carry the new position, so where playback was is the last 'timeupdate' while
 * playing, plus the time played since at the speed (at most SEEK_GUESS_MAX_SEC). So every report
 * covers what played from the previous report's position to its own, and the store
 * (lib/progress/videoRule.ts reportPart) never has to guess where a skip between two reports was.
 * `playedDeltaSec` is real (wall-clock) playback time since the last report, excluding time spent
 * paused, buffering or seeking. Nothing is recorded until the video has actually played (opening a
 * lesson page is not a view). Returns the function that stops it (with a last report).
 */
export function attachProgressReporter(video: HTMLVideoElement, lessonId: string, fallbackDurationSec: number, record: ReportFn = recordVideoProgress): () => void {
  let playingSince: number | null = null
  let pending = 0
  let lastPos = -1
  let hasPlayed = false
  // where playback was last seen (a 'timeupdate' while playing, a report, where a seek landed) and `pending` then
  let seenPos = 0
  let seenPending = 0

  const accumulate = () => {
    if (playingSince !== null) {
      const now = performance.now()
      pending += (now - playingSince) / 1000
      playingSince = now
    }
  }
  const lengthSec = () => (Number.isFinite(video.duration) && video.duration > 0 ? video.duration : fallbackDurationSec)
  const see = (positionSec: number) => {
    accumulate()
    seenPos = positionSec
    seenPending = pending
  }
  /** Where playback was when the seek under way started: `currentTime` is already where it goes. */
  const beforeSeek = () => {
    accumulate()
    const rate = Number.isFinite(video.playbackRate) && video.playbackRate > 0 ? video.playbackRate : 1
    const at = seenPos + Math.min(SEEK_GUESS_MAX_SEC, Math.max(0, pending - seenPending)) * rate
    const length = lengthSec()
    return length > 0 ? Math.min(at, length) : at
  }
  const report = (positionSec = video.seeking ? beforeSeek() : video.currentTime) => {
    if (!hasPlayed) return
    accumulate()
    if (pending < 0.05 && Math.abs(positionSec - lastPos) < 0.5) return
    const playedDeltaSec = Math.round(pending * 10) / 10
    pending = 0
    lastPos = positionSec
    seenPos = positionSec
    seenPending = 0
    record(lessonId, { positionSec, durationSec: lengthSec(), playedDeltaSec })
  }

  const onPlaying = () => {
    hasPlayed = true
    playingSince = performance.now()
    if (!video.seeking) see(video.currentTime)
  }
  const onStall = () => {
    accumulate()
    playingSince = null
  }
  const onTime = () => {
    if (playingSince !== null && !video.seeking) see(video.currentTime)
  }
  const onPause = () => {
    onStall()
    report()
  }
  // a skip, a seek or a new file (a quality switch): the stretch played so far ends where playback was
  const onJump = () => {
    const at = beforeSeek()
    onStall()
    report(at)
  }
  // and the next one starts where the seek landed
  const onSeeked = () => {
    see(video.currentTime)
    report(video.currentTime)
  }
  const onPageHide = () => report()
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') report()
  }

  video.addEventListener('playing', onPlaying)
  video.addEventListener('timeupdate', onTime)
  video.addEventListener('waiting', onStall)
  video.addEventListener('seeking', onJump)
  video.addEventListener('emptied', onJump)
  video.addEventListener('pause', onPause)
  video.addEventListener('ended', onPause)
  video.addEventListener('seeked', onSeeked)
  window.addEventListener('pagehide', onPageHide)
  document.addEventListener('visibilitychange', onVisibility)
  if (!video.paused && !video.seeking) onPlaying()

  const interval = window.setInterval(() => {
    if (playingSince !== null) report()
  }, REPORT_EVERY_MS)

  return () => {
    window.clearInterval(interval)
    video.removeEventListener('playing', onPlaying)
    video.removeEventListener('timeupdate', onTime)
    video.removeEventListener('waiting', onStall)
    video.removeEventListener('seeking', onJump)
    video.removeEventListener('emptied', onJump)
    video.removeEventListener('pause', onPause)
    video.removeEventListener('ended', onPause)
    video.removeEventListener('seeked', onSeeked)
    window.removeEventListener('pagehide', onPageHide)
    document.removeEventListener('visibilitychange', onVisibility)
    report()
  }
}

/** The lesson player's progress reports (attachProgressReporter), while `video` is on the page. */
export function useProgressReporter(video: HTMLVideoElement | null, lessonId: string, fallbackDurationSec: number): void {
  useEffect(() => (video ? attachProgressReporter(video, lessonId, fallbackDurationSec) : undefined), [video, lessonId, fallbackDurationSec])
}
