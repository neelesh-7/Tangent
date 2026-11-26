import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { spriteBackground } from './stageMath'
import type { CoverSprite, OverlayState } from './types'

interface NetworkInformationLike {
  saveData?: boolean
}

function saveDataOn(): boolean {
  if (typeof navigator === 'undefined') return false
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection?.saveData === true
}

/** The atlas cell as the card's picture (object-fit: cover, as the cover file would be). */
function spriteStyle(sprite: CoverSprite, width: number, height: number): CSSProperties {
  const { size, position } = spriteBackground(sprite, width, height)
  return {
    backgroundImage: `url(${JSON.stringify(sprite.image)})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${size[0]}px ${size[1]}px`,
    backgroundPosition: `${position[0]}px ${position[1]}px`,
  }
}

/**
 * The card in front of the ring, in HTML, exactly over the card: its cover (the ring's atlas cell
 * when it has one, so it shows at once), the lesson's teaser (muted, looping, loaded only now; not
 * with reduced motion or Save-Data), and over them, on their own dark backing, "Lesson N.M · M min",
 * the title and "Watch lesson". The whole card is a link to the lesson while it is shown by hover
 * or tap; brought forward by a focused lesson link elsewhere it is a picture only (that link is the
 * one to use). There is only ever one, so only one teaser plays at a time.
 */
export function StageOverlay({
  state,
  reducedMotion,
  onHold,
}: {
  state: OverlayState | null
  reducedMotion: boolean
  onHold: (kind: 'pointer' | 'focus', on: boolean) => void
}) {
  // keep the last card while it fades out
  const [last, setLast] = useState<OverlayState | null>(state)
  if (state && state !== last) setLast(state)
  const info = state ?? last
  const shown = state !== null
  const lesson = info?.lesson ?? null
  const teaser = lesson?.teaser ?? null
  const play = shown && teaser !== null && !reducedMotion && !saveDataOn()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (play && teaser) {
      if (video.getAttribute('src') !== teaser) {
        setPlaying(false)
        video.src = teaser
      }
      video.muted = true
      video.currentTime = 0
      video.play().catch(() => setPlaying(false))
      return
    }
    video.pause()
  }, [play, teaser])

  if (!info || !lesson) return <div className="tg-stage-overlays" data-print-hide />
  const interactive = shown && info.interactive
  const { left, top, width, height } = info.rect
  return (
    <div className="tg-stage-overlays" data-print-hide>
      <Link
        to={lesson.href}
        className="tg-stage-card"
        data-stage-overlay=""
        data-shown={shown ? '' : undefined}
        data-interactive={interactive ? '' : undefined}
        style={{ left, top, width, height }}
        inert={!interactive}
        aria-hidden={interactive ? undefined : true}
        tabIndex={interactive ? 0 : -1}
        onPointerEnter={(e) => e.pointerType === 'mouse' && onHold('pointer', true)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onHold('pointer', false)}
        onFocus={() => onHold('focus', true)}
        onBlur={() => onHold('focus', false)}
      >
        {info.sprite ? (
          <span key={`sprite-${lesson.id}`} className="tg-stage-card-media" style={spriteStyle(info.sprite, width, height)} />
        ) : (
          <img
            key={lesson.id}
            className="tg-stage-card-media"
            src={lesson.cover}
            alt=""
            decoding="async"
            draggable={false}
            onError={(e) => {
              const img = e.currentTarget
              if (img.dataset.fallback !== 'poster' && lesson.poster !== lesson.cover) {
                img.dataset.fallback = 'poster'
                img.src = lesson.poster
              }
            }}
          />
        )}
        {teaser ? (
          <video
            ref={videoRef}
            className="tg-stage-card-media"
            data-playing={playing && play ? '' : undefined}
            muted
            playsInline
            loop
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setPlaying(false)}
          />
        ) : null}
        <span className="tg-stage-card-text">
          <span className="tg-stage-card-title">{lesson.title}</span>{' '}
          <span className="tg-stage-card-meta">{lesson.meta}</span>{' '}
          <span className="tg-stage-card-cta">
            Watch lesson
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
            </svg>
          </span>
        </span>
      </Link>
    </div>
  )
}
