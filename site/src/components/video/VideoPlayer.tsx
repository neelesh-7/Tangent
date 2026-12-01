import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { videoOverrideFor } from '../../content/index'
import type { LessonVideo, VideoChapter } from '../../content/types'
import { resumePoint } from '../../content/videoOverride'
import { peekVideoProgress } from '../../lib/progress/store'
import { cx } from '../ui/cx'
import { CalloutList } from './CalloutList'
import { prepareCallouts, type PreparedCallout } from './callouts'
import { ChapterList } from './ChapterList'
import { Html5Player, type PlayerHandle } from './Html5Player'
import { remPx, revealScroll, scrollRoom } from './revealOnPlay'
import { YouTubeEmbed } from './YouTubeEmbed'
import { prefersReducedMotion } from '../ui/useMediaQuery'

export interface VideoPlayerProps {
  lessonId: string
  video: LessonVideo
  /** lesson title, used for accessible names */
  title: string
  /** start position in seconds (from a `?t=` deep link) */
  startAt?: number
  /**
   * Content over the video when it finishes, e.g. the practice / unit test end card.
   * A function receives `replay` and renders its own Replay button.
   */
  endScreen?: ReactNode | ((api: { replay: () => void }) => ReactNode)
  /** render the chapter list under the player; default true */
  showChapters?: boolean
  /** render "Notes & corrections" (the video's callouts) under the player; default true */
  showNotes?: boolean
  className?: string
  /** playback position in seconds, at most 4 times a second (self-hosted player only; YouTube reports nothing) */
  onTimeUpdate?: (sec: number) => void
  /** lets the page jump the video: `seek(t)` brings the player into view, moves to `t` and plays */
  controlRef?: Ref<{ seek(t: number): void }>
}

/** onTimeUpdate fires at most this often */
const TIME_UPDATE_MS = 250

const NO_KEYS: readonly string[] = []

/**
 * Lesson video: the custom HTML5 player (or a privacy-enhanced YouTube embed
 * when `video.youtubeId` is set) plus a clickable chapter list and the
 * "Notes & corrections" list. Resumes from where the learner stopped last
 * time and reports progress to the store.
 */
export function VideoPlayer({
  lessonId,
  video,
  title,
  startAt,
  endScreen,
  showChapters = true,
  showNotes = true,
  className,
  onTimeUpdate,
  controlRef,
}: VideoPlayerProps) {
  const playerRef = useRef<PlayerHandle>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [chapterIndex, setChapterIndex] = useState(-1)
  const [activeCallouts, setActiveCallouts] = useState<readonly string[]>(NO_KEYS)
  const [ytStart, setYtStart] = useState(startAt)
  const [ytToken, setYtToken] = useState(0)
  // read once: later writes from this very player must not move the resume point. A position saved
  // on another video of this lesson (before or after its video was replaced) is mapped, or dropped.
  const [resumeAt] = useState<number | null>(() => resumePoint(peekVideoProgress(lessonId), video, videoOverrideFor(lessonId)))
  const chapters = useMemo(() => [...video.chapters].sort((a, b) => a.t - b.t), [video.chapters])
  const callouts = useMemo(() => prepareCallouts(video.callouts), [video.callouts])
  const youtubeId = video.youtubeId

  /** Bring the player into view (lists sit below it; on phones it may have scrolled away). */
  const reveal = () => {
    const el = boxRef.current
    if (!el || typeof window === 'undefined') return
    const r = el.getBoundingClientRect()
    const reduced = prefersReducedMotion()
    // A phone on its side: the player is taller than the room between the header and the tab bar, and
    // its top under the header would put its control bar under the tab bar. Line its bottom up instead.
    const room = scrollRoom()
    if (r.bottom - r.top > room.bottom - room.top) {
      const d = revealScroll(r, room, remPx())
      if (d !== 0) window.scrollBy({ top: d, behavior: reduced ? 'auto' : 'smooth' })
      return
    }
    const headerPx = parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.5
    if (r.top >= headerPx && r.bottom <= window.innerHeight) return
    el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
  }

  const jumpTo = (t: number) => {
    reveal()
    if (youtubeId) {
      setYtStart(t)
      setYtToken((n) => n + 1)
    } else {
      playerRef.current?.seek(t, true)
    }
  }

  const onChapter = (c: VideoChapter) => {
    jumpTo(c.t)
    if (youtubeId) setChapterIndex(chapters.indexOf(c))
  }

  const onCallout = (c: PreparedCallout) => jumpTo(c.t)

  useImperativeHandle(controlRef, () => ({ seek: (t: number) => jumpTo(t) }))

  // Report the playback position, throttled. Media events don't bubble, so listen in the
  // capture phase on the wrapper: that also survives the <video> being swapped (quality switch).
  const timeRef = useRef(onTimeUpdate)
  useEffect(() => {
    timeRef.current = onTimeUpdate
  })
  const reportsTime = onTimeUpdate !== undefined
  useEffect(() => {
    const box = boxRef.current
    if (!box || !reportsTime) return
    const t: { last: number; timer: number; media: HTMLMediaElement | null } = { last: 0, timer: 0, media: null }
    const emit = () => {
      t.timer = 0
      t.last = performance.now()
      if (t.media) timeRef.current?.(t.media.currentTime)
    }
    const onEvent = (e: Event) => {
      if (!(e.target instanceof HTMLMediaElement)) return
      t.media = e.target
      const wait = TIME_UPDATE_MS - (performance.now() - t.last)
      if (wait <= 0) {
        window.clearTimeout(t.timer)
        emit()
      } else if (!t.timer) t.timer = window.setTimeout(emit, wait)
    }
    const events = ['timeupdate', 'seeking', 'seeked', 'loadedmetadata', 'emptied'] as const
    events.forEach((name) => box.addEventListener(name, onEvent, true))
    return () => {
      window.clearTimeout(t.timer)
      events.forEach((name) => box.removeEventListener(name, onEvent, true))
    }
  }, [reportsTime])

  const onActiveCallouts = useCallback((keys: string[]) => {
    setActiveCallouts((prev) => (prev.length === keys.length && prev.every((k, i) => k === keys[i]) ? prev : keys.length ? keys : NO_KEYS))
  }, [])

  return (
    <div className={cx('space-y-4', className)}>
      <div ref={boxRef}>
        {youtubeId ? (
          <YouTubeEmbed lessonId={lessonId} video={{ ...video, youtubeId }} title={title} startAt={ytStart} seekToken={ytToken} />
        ) : (
          <Html5Player
            ref={playerRef}
            lessonId={lessonId}
            video={{ ...video, chapters }}
            title={title}
            startAt={startAt}
            resumeAt={resumeAt}
            onChapterChange={setChapterIndex}
            endScreen={endScreen}
            callouts={callouts}
            onActiveCalloutsChange={onActiveCallouts}
          />
        )}
      </div>
      {showChapters ? <ChapterList chapters={chapters} currentIndex={chapterIndex} onSelect={onChapter} /> : null}
      {showNotes ? <CalloutList callouts={callouts} activeKeys={activeCallouts} onSelect={onCallout} /> : null}
    </div>
  )
}
