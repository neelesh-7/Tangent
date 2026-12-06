import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { VideoChapter } from '../../content/types'
import { caretToSpeech } from '../lesson/caret'
import { CaretText } from '../lesson/CaretText'
import { cx } from '../ui/cx'
import { formatClock, spokenDuration } from '../ui/format'
import { previewShift } from './seekPreview'
import { chapterIndexAt, useMediaTime } from './useMediaTime'

export interface SeekBarProps {
  video: HTMLVideoElement | null
  duration: number
  chapters: VideoChapter[]
  onSeek: (t: number) => void
}

function bufferedEndAt(video: HTMLVideoElement): number {
  const t = video.currentTime
  const ranges = video.buffered
  for (let i = 0; i < ranges.length; i++) {
    if (ranges.start(i) <= t + 0.5 && ranges.end(i) >= t) return ranges.end(i)
  }
  return 0
}

/**
 * Seek slider drawn over a native range input (so it stays keyboard and
 * screen-reader friendly): played + buffered ranges, chapter gaps, and a
 * hover preview with the time and chapter name. A chapter title's typed powers ("y = e^(8x)") show
 * raised in the preview and are read out as words ("e to the power 8x").
 */
export function SeekBar({ video, duration, chapters, onSeek }: SeekBarProps) {
  const time = useMediaTime(video, 'frame')
  const [buffered, setBuffered] = useState(0)
  const [hover, setHover] = useState<{ x: number; t: number; w: number } | null>(null)
  const [scrubbing, setScrubbing] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)
  const safeDuration = duration > 0 ? duration : 0

  useEffect(() => {
    if (!video) return
    const update = () => setBuffered(bufferedEndAt(video))
    video.addEventListener('progress', update)
    video.addEventListener('timeupdate', update)
    video.addEventListener('seeked', update)
    update()
    return () => {
      video.removeEventListener('progress', update)
      video.removeEventListener('timeupdate', update)
      video.removeEventListener('seeked', update)
    }
  }, [video])

  const pct = (t: number) => (safeDuration ? Math.min(100, Math.max(0, (t / safeDuration) * 100)) : 0)
  const chapterAt = (t: number) => chapters[chapterIndexAt(chapters, t)]

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || !safeDuration) return
    const x = Math.min(rect.width, Math.max(0, e.clientX - rect.left))
    setHover({ x, t: (x / rect.width) * safeDuration, w: rect.width })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const steps: Record<string, number> = { ArrowLeft: -5, ArrowRight: 5, ArrowDown: -5, ArrowUp: 5, PageDown: -10, PageUp: 10 }
    let target: number | null = null
    if (e.key in steps) target = time + steps[e.key]
    else if (e.key === 'Home') target = 0
    else if (e.key === 'End') target = Math.max(0, safeDuration - 0.1)
    if (target === null) return
    e.preventDefault()
    e.stopPropagation()
    onSeek(Math.min(safeDuration, Math.max(0, target)))
  }

  const current = chapterAt(time)
  const hoverChapter = hover ? chapterAt(hover.t) : undefined
  const active = scrubbing || hover !== null

  return (
    // The hit area is 44 px tall like every other player control, with a mouse too (owner: 44 px
    // targets with a mouse as well). It grows 20 px upward into the top padding of the control bar
    // (-mt-5 takes them back, pt-5 keeps them empty), so the bar keeps its height, the button row
    // below stays clear, and the track, thumb and focus ring are drawn where they always were: in the
    // bottom 24 px band, the track in its middle.
    <div
      data-seekbar=""
      className="group/seek relative -mt-5 flex h-11 cursor-pointer touch-none items-center pt-5"
      onPointerMove={onPointerMove}
      onPointerLeave={() => !scrubbing && setHover(null)}
      onPointerDown={() => setScrubbing(true)}
      onPointerUp={() => setScrubbing(false)}
      onPointerCancel={() => setScrubbing(false)}
    >
      <div
        ref={trackRef}
        className={cx(
          'relative w-full overflow-hidden rounded-full bg-white/25 transition-[height] duration-150',
          active ? 'h-1.5' : 'h-1 group-has-[:focus-visible]/seek:h-1.5',
        )}
      >
        <div className="absolute inset-y-0 left-0 bg-white/40" style={{ width: `${pct(buffered)}%` }} />
        {hover ? <div className="absolute inset-y-0 left-0 bg-white/25" style={{ width: `${pct(hover.t)}%` }} /> : null}
        <div className="absolute inset-y-0 left-0 bg-player-accent" style={{ width: `${pct(time)}%` }} />
        {chapters
          .filter((c) => c.t > 0 && c.t < safeDuration)
          .map((c) => (
            <span key={c.t} aria-hidden="true" className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-black/70" style={{ left: `${pct(c.t)}%` }} />
          ))}
      </div>

      <span
        aria-hidden="true"
        className={cx(
          'pointer-events-none absolute top-[calc(100%-0.75rem)] size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-player-accent shadow-[0_0_0_3px_rgb(0_0_0/0.25)] transition-transform duration-150',
          active ? 'scale-100' : 'scale-0 group-hover/seek:scale-100 group-has-[:focus-visible]/seek:scale-100',
        )}
        style={{ left: `${pct(time)}%` }}
      />

      {hover && safeDuration ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-full mb-2.5 whitespace-nowrap rounded-lg bg-black/85 px-2.5 py-1.5 text-center text-xs font-semibold text-white shadow-pop"
          // over the pointer, but whole inside the track's ends, so the player's edge never cuts it off
          style={{ left: hover.x, translate: previewShift(hover.x, hover.w) }}
        >
          {hoverChapter ? (
            // a 20 px line, as the readout beside the time has: truncate clips at the line box, and on
            // the tooltip's own 15 px line the top of a raised power's "²" ("e^(3x² + 7x)") was cut off
            <span className="block max-w-48 truncate text-[0.7rem] leading-5 font-medium text-white/75">
              <CaretText text={hoverChapter.title} />
            </span>
          ) : null}
          <span className="font-mono tabular-nums">{formatClock(hover.t)}</span>
        </span>
      ) : null}

      <input
        type="range"
        min={0}
        max={safeDuration || 1}
        step={0.1}
        value={Math.min(time, safeDuration || 1)}
        onChange={(e) => onSeek(Number(e.currentTarget.value))}
        onKeyDown={onKeyDown}
        aria-label="Seek"
        aria-valuetext={`${spokenDuration(time)} of ${spokenDuration(safeDuration)}${current ? `, chapter: ${caretToSpeech(current.title)}` : ''}`}
        disabled={!safeDuration}
        className="tg-range absolute inset-0 h-full w-full"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-1 top-5 bottom-0 rounded-md opacity-0 outline-2 outline-player-focus group-has-[:focus-visible]/seek:opacity-100"
      />
    </div>
  )
}
