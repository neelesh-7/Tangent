import { useEffect, useRef, useState } from 'react'
import type { LessonVideo } from '../../content/types'
import { recordVideoProgress } from '../../lib/progress/store'
import { PlayIcon } from '../ui/Icon'

export interface YouTubeEmbedProps {
  lessonId: string
  video: LessonVideo & { youtubeId: string }
  title: string
  /** start time in seconds; changing it (e.g. from the chapter list) reloads the player there */
  startAt?: number
  /** bump to force a reload at `startAt` even if it hasn't changed */
  seekToken?: number
}

/**
 * Privacy-enhanced YouTube embed (youtube-nocookie.com) behind a click-to-load
 * facade, so nothing from YouTube loads until the learner presses play.
 * Progress tracking is limited to "opened".
 */
export function YouTubeEmbed({ lessonId, video, title, startAt, seekToken = 0 }: YouTubeEmbedProps) {
  const [clicked, setClicked] = useState(false)
  // a chapter click before loading also starts the player
  const loaded = clicked || seekToken > 0
  const recorded = useRef(false)

  useEffect(() => {
    if (!loaded || recorded.current) return
    recorded.current = true
    recordVideoProgress(lessonId, { positionSec: startAt ?? 0, durationSec: video.durationSec, playedDeltaSec: 0 })
  }, [loaded, lessonId, startAt, video.durationSec])

  const params = new URLSearchParams({ rel: '0', modestbranding: '1', playsinline: '1', autoplay: '1' })
  if (startAt && startAt > 0) params.set('start', String(Math.floor(startAt)))
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?${params.toString()}`

  return (
    <div className="relative aspect-video overflow-hidden rounded-card bg-black">
      {loaded ? (
        <iframe
          key={`${startAt ?? 0}-${seekToken}`}
          src={src}
          title={`Video: ${title}`}
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button
          type="button"
          onClick={() => setClicked(true)}
          // the frame clips anything outside it, so the focus outline is drawn just inside its edge
          className="group absolute inset-0 grid place-items-center text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-player-focus"
          aria-label={`Play video: ${title} (loads YouTube)`}
        >
          {video.poster ? <img src={video.poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" /> : null}
          <span className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-black/20" aria-hidden="true" />
          <span className="relative grid size-18 place-items-center rounded-full bg-player-accent text-player-on-accent shadow-pop transition-transform duration-200 group-hover:scale-105">
            <PlayIcon size={30} className="ml-1" />
          </span>
          <span className="absolute bottom-3 left-4 right-4 text-left text-xs text-white/80">
            Plays on YouTube (privacy-enhanced mode). Nothing loads until you press play.
          </span>
        </button>
      )}
    </div>
  )
}
