import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import type { LessonVideo, VideoChapter } from '../../content/types'
import { peekVideoProgress } from '../../lib/progress/store'
import { cx } from '../ui/cx'
import { CalloutList } from './CalloutList'
import { prepareCallouts, type PreparedCallout } from './callouts'
import { ChapterList } from './ChapterList'
import { Html5Player, type PlayerHandle } from './Html5Player'
import { YouTubeEmbed } from './YouTubeEmbed'

export interface VideoPlayerProps {
  lessonId: string
  video: LessonVideo
  /** lesson title, used for accessible names */
  title: string
  /** start position in seconds (from a `?t=` deep link) */
  startAt?: number
  /**
   * Content over the video when it finishes, e.g. the practice / quiz end card.
   * A function receives `replay` and renders its own Replay button.
   */
  endScreen?: ReactNode | ((api: { replay: () => void }) => ReactNode)
  /** render the chapter list under the player; default true */
  showChapters?: boolean
  /** render "Notes & corrections" (the video's callouts) under the player; default true */
  showNotes?: boolean
  className?: string
}

const NO_KEYS: readonly string[] = []

/**
 * Lesson video: the custom HTML5 player (or a privacy-enhanced YouTube embed
 * when `video.youtubeId` is set) plus a clickable chapter list and the
 * "Notes & corrections" list. Resumes from where the learner stopped last
 * time and reports progress to the store.
 */
export function VideoPlayer({ lessonId, video, title, startAt, endScreen, showChapters = true, showNotes = true, className }: VideoPlayerProps) {
  const playerRef = useRef<PlayerHandle>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [chapterIndex, setChapterIndex] = useState(-1)
  const [activeCallouts, setActiveCallouts] = useState<readonly string[]>(NO_KEYS)
  const [ytStart, setYtStart] = useState(startAt)
  const [ytToken, setYtToken] = useState(0)
  // read once: later writes from this very player must not move the resume point
  const [resumeAt] = useState<number | null>(() => peekVideoProgress(lessonId)?.lastPositionSec ?? null)
  const chapters = useMemo(() => [...video.chapters].sort((a, b) => a.t - b.t), [video.chapters])
  const callouts = useMemo(() => prepareCallouts(video.callouts), [video.callouts])
  const youtubeId = video.youtubeId

  /** Bring the player into view (lists sit below it; on phones it may have scrolled away). */
  const reveal = () => {
    const el = boxRef.current
    if (!el || typeof window === 'undefined') return
    const r = el.getBoundingClientRect()
    const headerPx = parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.5
    if (r.top >= headerPx && r.bottom <= window.innerHeight) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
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
