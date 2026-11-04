import { useRef, useState, type ReactNode } from 'react'
import type { LessonVideo, VideoChapter } from '../../content/types'
import { peekVideoProgress } from '../../lib/progress/store'
import { cx } from '../ui/cx'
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
  /** content over the video when it finishes, e.g. a "Start practice" button */
  endScreen?: ReactNode
  /** render the chapter list under the player; default true */
  showChapters?: boolean
  className?: string
}

/**
 * Lesson video: the custom HTML5 player (or a privacy-enhanced YouTube embed
 * when `video.youtubeId` is set) plus a clickable chapter list. Resumes from
 * where the learner stopped last time and reports progress to the store.
 */
export function VideoPlayer({ lessonId, video, title, startAt, endScreen, showChapters = true, className }: VideoPlayerProps) {
  const playerRef = useRef<PlayerHandle>(null)
  const [chapterIndex, setChapterIndex] = useState(-1)
  const [ytStart, setYtStart] = useState(startAt)
  const [ytToken, setYtToken] = useState(0)
  // read once: later writes from this very player must not move the resume point
  const [resumeAt] = useState<number | null>(() => peekVideoProgress(lessonId)?.lastPositionSec ?? null)
  const chapters = [...video.chapters].sort((a, b) => a.t - b.t)
  const youtubeId = video.youtubeId

  const onChapter = (c: VideoChapter) => {
    if (youtubeId) {
      setYtStart(c.t)
      setYtToken((n) => n + 1)
      setChapterIndex(chapters.indexOf(c))
    } else {
      playerRef.current?.seek(c.t, true)
    }
  }

  return (
    <div className={cx('space-y-4', className)}>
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
        />
      )}
      {showChapters ? <ChapterList chapters={chapters} currentIndex={chapterIndex} onSelect={onChapter} /> : null}
    </div>
  )
}
