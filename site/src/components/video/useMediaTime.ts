import { useEffect, useState } from 'react'

/**
 * Current playback position of a media element. "frame" mode updates every
 * animation frame while playing (smooth progress bars); "tick" mode only on
 * timeupdate/seek events (about 4 Hz, enough for text). Keeping this in a
 * hook means only the components that show the time re-render.
 */
export function useMediaTime(video: HTMLVideoElement | null, mode: 'frame' | 'tick' = 'tick'): number {
  const [time, setTime] = useState(0)

  useEffect(() => {
    if (!video) return
    let raf = 0
    const read = () => setTime(video.currentTime)
    const loop = () => {
      read()
      raf = requestAnimationFrame(loop)
    }
    const startLoop = () => {
      if (mode === 'frame' && !raf) raf = requestAnimationFrame(loop)
    }
    const stopLoop = () => {
      cancelAnimationFrame(raf)
      raf = 0
      read()
    }
    const events = ['timeupdate', 'seeking', 'seeked', 'loadedmetadata', 'emptied'] as const
    events.forEach((e) => video.addEventListener(e, read))
    video.addEventListener('playing', startLoop)
    video.addEventListener('pause', stopLoop)
    video.addEventListener('waiting', stopLoop)
    video.addEventListener('ended', stopLoop)
    read()
    if (!video.paused) startLoop()
    return () => {
      cancelAnimationFrame(raf)
      events.forEach((e) => video.removeEventListener(e, read))
      video.removeEventListener('playing', startLoop)
      video.removeEventListener('pause', stopLoop)
      video.removeEventListener('waiting', stopLoop)
      video.removeEventListener('ended', stopLoop)
    }
  }, [video, mode])

  return time
}

/** Index of the chapter containing `time` (chapters sorted by start time); -1 before the first. */
export function chapterIndexAt(chapters: readonly { t: number }[], time: number): number {
  let idx = -1
  for (let i = 0; i < chapters.length; i++) {
    if (chapters[i].t <= time + 0.25) idx = i
    else break
  }
  return idx
}
