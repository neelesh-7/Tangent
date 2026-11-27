import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react'
import type { LessonVideo } from '../../content/types'
import { statsVideoError } from '../../lib/stats'
import { cx } from '../ui/cx'
import { formatClock, spokenDuration } from '../ui/format'
import {
  AlertIcon,
  CaptionsIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  KeyboardIcon,
  PauseIcon,
  PipIcon,
  PlayIcon,
  RotateIcon,
  SkipBackIcon,
  SkipForwardIcon,
  Spinner,
} from '../ui/Icon'
import { SelectMenu } from '../ui/SelectMenu'
import { Tooltip } from '../ui/Tooltip'
import {
  canFullscreenVideo,
  canPictureInPicture,
  fullscreenElement,
  onFullscreenChange,
  toggleFullscreen,
  togglePictureInPicture,
} from './fullscreen'
import { CalloutOverlay } from './CalloutOverlay'
import { prepareCallouts, type PreparedCallout } from './callouts'
import {
  loadCaptions,
  loadQuality,
  loadRate,
  loadVolume,
  PLAYBACK_RATES,
  saveCaptions,
  saveQuality,
  saveRate,
  saveVolume,
  type PlaybackRate,
} from './prefs'
import { effectiveQuality, QUALITY_LABEL, sourceFor, useAutoQuality, type Quality, type QualityPref } from './quality'
import { SeekBar } from './SeekBar'
import { SettingsMenu } from './SettingsMenu'
import { ShortcutsDialog } from './ShortcutsDialog'
import { chapterIndexAt, useMediaTime } from './useMediaTime'
import { useProgressReporter } from './useProgressReporter'
import { VolumeControl } from './VolumeControl'

export interface PlayerHandle {
  /** jump to `t` seconds; plays when `play` is true */
  seek: (t: number, play?: boolean) => void
}

export interface Html5PlayerProps {
  lessonId: string
  video: LessonVideo
  title: string
  /** deep-link start (e.g. ?t=90); wins over the resume position */
  startAt?: number
  /** where the learner stopped last time; offered as "Resume from m:ss" */
  resumeAt?: number | null
  onChapterChange?: (index: number) => void
  /**
   * Shown over the video when it ends. A node gets a "Replay" button under it;
   * a function receives `replay` and renders everything itself.
   */
  endScreen?: ReactNode | ((api: { replay: () => void }) => ReactNode)
  /** prepared on-screen callouts; defaults to `video.callouts` */
  callouts?: PreparedCallout[]
  /** keys of the callouts whose time window contains the playhead */
  onActiveCalloutsChange?: (keys: string[]) => void
  ref?: Ref<PlayerHandle>
}

const HIDE_AFTER_MS = 2600
/**
 * A control-bar button. Focus outlines in the player: player-focus (#767676, 4.5:1 on black and on
 * white) where one side of the outline is always black or white, as on the control bar's black
 * gradient and the white pills; white on the end screen's black/75 scrim (a mid grey over the last
 * frame, where player-focus is under 3:1); and on the big Play buttons, which sit straight on the
 * frame (any colour), a white outline inside a black halo, so the ring reads on a white board and
 * on a dark one alike.
 */
const ctrlBtn =
  'grid size-11 shrink-0 place-items-center rounded-lg text-white/90 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-player-focus'

const rateLabel = (r: number) => (r === 1 ? 'Normal' : `${r}×`)

function setTrackMode(track: TextTrack | undefined, mode: TextTrackMode) {
  if (track) track.mode = mode
}

export function Html5Player({
  lessonId,
  video,
  title,
  startAt,
  resumeAt,
  onChapterChange,
  endScreen,
  callouts: calloutsProp,
  onActiveCalloutsChange,
  ref,
}: Html5PlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLTrackElement>(null)
  /** the control bar's play/pause button: where focus goes when an overlay button vanishes on play */
  const playPauseRef = useRef<HTMLButtonElement>(null)
  // the element lives in a ref for imperative calls and in state so hooks re-run once it mounts
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [el, setEl] = useState<HTMLVideoElement | null>(null)
  const attachVideo = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node
    setEl(node)
  }, [])

  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [ended, setEnded] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState(false)
  const [duration, setDuration] = useState(video.durationSec)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(loadVolume)
  const [rate, setRate] = useState<PlaybackRate>(loadRate)
  const [captionsOn, setCaptionsOn] = useState(loadCaptions)
  const [cue, setCue] = useState('')
  const [fullscreen, setFullscreen] = useState(false)
  const [pip, setPip] = useState(false)
  const [resumeOffer, setResumeOffer] = useState<number | null>(null)
  const [idle, setIdle] = useState(false)
  const [keepControls, setKeepControls] = useState(false)
  const [bezel, setBezel] = useState<{ id: number; text: string } | null>(null)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)

  // Quality: Auto picks 720p on narrow viewports / data saver / 2g-3g, else 1080p. Auto's choice is
  // locked once playback starts so a resize or a flaky connection never interrupts the lesson.
  const [qualityPref, setQualityPref] = useState<QualityPref>(loadQuality)
  const liveAuto = useAutoQuality()
  const [lockedAuto, setLockedAuto] = useState<Quality | null>(null)
  const [switching, setSwitching] = useState(false)
  const hasSd = Boolean(video.srcSd)
  const autoChoice = lockedAuto ?? liveAuto
  const quality = effectiveQuality(qualityPref, autoChoice, hasSd)
  const src = sourceFor(video, quality)
  const liveAutoRef = useRef(liveAuto)
  /** set right before a quality switch: where to pick up once the new file's metadata arrives */
  const switchRef = useRef<{ time: number; play: boolean } | null>(null)
  const fallbackCallouts = useMemo(() => prepareCallouts(video.callouts), [video.callouts])
  const callouts = calloutsProp ?? fallbackCallouts

  const hideTimer = useRef<number | undefined>(undefined)
  const bezelTimer = useRef<number | undefined>(undefined)
  const tapTimer = useRef<number | undefined>(undefined)
  const lastTap = useRef<{ at: number; side: 'left' | 'center' | 'right' }>({ at: 0, side: 'center' })
  const lastPointerType = useRef<string>('mouse')
  const startApplied = useRef<number | undefined>(undefined)
  const prefsRef = useRef({ rate, volume, captionsOn, startAt, resumeAt })
  useEffect(() => {
    prefsRef.current = { rate, volume, captionsOn, startAt, resumeAt }
    liveAutoRef.current = liveAuto
  })

  useProgressReporter(el, lessonId, video.durationSec)

  // anonymous counts (lib/stats): a video that fails to load, at most once per player
  const errorCounted = useRef(false)
  useEffect(() => {
    if (!error || errorCounted.current) return
    errorCounted.current = true
    statsVideoError(lessonId)
  }, [error, lessonId])

  const controlsShown = !playing || !idle || keepControls || ended || error
  const controlsShownRef = useRef(controlsShown)
  useEffect(() => {
    controlsShownRef.current = controlsShown
  })

  // ---- actions -------------------------------------------------------------

  const poke = useCallback(() => {
    setIdle(false)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setIdle(true), HIDE_AFTER_MS)
  }, [])

  const flash = useCallback((text: string) => {
    window.clearTimeout(bezelTimer.current)
    setBezel({ id: Date.now(), text })
    bezelTimer.current = window.setTimeout(() => setBezel(null), 700)
  }, [])

  const play = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.ended) v.currentTime = 0
    v.play().catch(() => {
      // autoplay policy or a decode error; the error event covers real failures
    })
  }, [])

  /** The overlay button just pressed is about to disappear: keep keyboard focus in the player. */
  const focusControls = useCallback(() => {
    window.requestAnimationFrame(() => playPauseRef.current?.focus({ preventScroll: true }))
  }, [])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused || v.ended) play()
    else v.pause()
  }, [play])

  const seek = useCallback(
    (t: number, andPlay = false) => {
      const v = videoRef.current
      if (!v) return
      const max = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : duration
      v.currentTime = Math.min(Math.max(0, t), Math.max(0, max - 0.05))
      setResumeOffer(null)
      setEnded(false)
      if (andPlay) play()
    },
    [duration, play],
  )

  const seekBy = useCallback(
    (delta: number) => {
      const v = videoRef.current
      if (!v) return
      seek(v.currentTime + delta)
      flash(`${delta > 0 ? '+' : '−'}${Math.abs(delta)} s`)
    },
    [seek, flash],
  )

  const changeRate = useCallback(
    (r: PlaybackRate) => {
      setRate(r)
      saveRate(r)
      const v = videoRef.current
      if (v) {
        v.playbackRate = r
        v.defaultPlaybackRate = r
      }
    },
    [],
  )

  const changeQuality = (pref: QualityPref) => {
    setQualityPref(pref)
    saveQuality(pref)
    const next = effectiveQuality(pref, autoChoice, hasSd)
    if (next === quality) return
    const v = videoRef.current
    // keep the place and the play state across the source swap (picked up in onMeta)
    if (v && (started || v.currentTime > 0)) {
      switchRef.current = { time: v.currentTime, play: !v.paused && !v.ended }
      setSwitching(true)
    }
    flash(QUALITY_LABEL[next])
  }

  const stepRate = (dir: 1 | -1) => {
    const i = PLAYBACK_RATES.indexOf(rate)
    const next = PLAYBACK_RATES[Math.min(PLAYBACK_RATES.length - 1, Math.max(0, i + dir))]
    changeRate(next)
    flash(`${next}×`)
  }

  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    if (!v.muted && v.volume === 0) v.volume = 0.5
    flash(v.muted ? 'Muted' : 'Sound on')
  }

  const changeVolume = (v: number) => {
    const media = videoRef.current
    if (!media) return
    media.volume = v
    media.muted = v === 0
    saveVolume(v)
  }

  const toggleCaptions = () => {
    if (!video.captions) return
    const next = !captionsOn
    setCaptionsOn(next)
    saveCaptions(next)
    flash(next ? 'Captions on' : 'Captions off')
  }

  const toggleFs = () => {
    if (containerRef.current && videoRef.current) void toggleFullscreen(containerRef.current, videoRef.current)
  }

  const togglePip = () => {
    if (videoRef.current) void togglePictureInPicture(videoRef.current)
  }

  const openShortcuts = () => {
    // the dialog lives outside the player, so leave fullscreen first
    if (fullscreenElement() && containerRef.current && videoRef.current) void toggleFullscreen(containerRef.current, videoRef.current)
    videoRef.current?.pause()
    setShortcutsOpen(true)
  }

  useImperativeHandle(ref, () => ({ seek }), [seek])


  // ---- media element events -------------------------------------------------

  useEffect(() => {
    const media = videoRef.current
    if (!el || !media) return
    const onMeta = () => {
      const d = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : video.durationSec
      setDuration(d)
      const { rate: r, volume: v, startAt: s, resumeAt: res } = prefsRef.current
      media.playbackRate = r
      media.defaultPlaybackRate = r
      media.volume = v
      const sw = switchRef.current
      if (sw) {
        // a quality switch: same place, same play state
        switchRef.current = null
        media.currentTime = Math.min(sw.time, Math.max(0, d - 0.25))
        if (sw.play) {
          media.play().catch(() => {
            setPlaying(false)
            setSwitching(false)
          })
        } else {
          setPlaying(false)
        }
        return
      }
      if (s !== undefined && s > 0) {
        media.currentTime = Math.min(s, Math.max(0, d - 0.5))
        startApplied.current = s
      } else if (res != null && res >= 5 && res < d - 5) {
        media.currentTime = res
        setResumeOffer(res)
      }
    }
    const onPlay = () => {
      // start the auto-hide countdown however playback was started
      poke()
      setPlaying(true)
      setStarted(true)
      setEnded(false)
      setResumeOffer(null)
      setError(false)
      setLockedAuto((prev) => prev ?? liveAutoRef.current)
    }
    const onPause = () => setPlaying(false)
    const onEnded = () => {
      setPlaying(false)
      setEnded(true)
    }
    const onWaiting = () => setWaiting(true)
    // scrubbing back from the end card (seek bar, chapters, keys) hides it again
    const onSeeked = () => {
      onReady()
      if (!media.ended) setEnded(false)
    }
    const onReady = () => {
      setWaiting(false)
      if (switchRef.current === null) setSwitching(false)
    }
    const onVolume = () => {
      setMuted(media.muted)
      setVolume(media.volume)
    }
    const onRate = () => {
      const r = media.playbackRate
      if ((PLAYBACK_RATES as readonly number[]).includes(r)) setRate(r as PlaybackRate)
    }
    const onError = () => {
      setError(true)
      setWaiting(false)
      setSwitching(false)
    }
    const onPipIn = () => setPip(true)
    const onPipOut = () => setPip(false)
    // iPhone native fullscreen draws its own captions from the track
    const onIosFsStart = () => {
      if (prefsRef.current.captionsOn) setTrackMode(trackRef.current?.track, 'showing')
    }
    const onIosFsEnd = () => {
      setTrackMode(trackRef.current?.track, 'hidden')
    }

    const map: [string, EventListener][] = [
      ['loadedmetadata', onMeta],
      ['play', onPlay],
      ['pause', onPause],
      ['ended', onEnded],
      ['waiting', onWaiting],
      ['playing', onReady],
      ['canplay', onReady],
      ['seeked', onSeeked],
      ['volumechange', onVolume],
      ['ratechange', onRate],
      ['error', onError],
      ['enterpictureinpicture', onPipIn],
      ['leavepictureinpicture', onPipOut],
      ['webkitbeginfullscreen', onIosFsStart],
      ['webkitendfullscreen', onIosFsEnd],
    ]
    map.forEach(([name, fn]) => media.addEventListener(name, fn))
    if (media.readyState >= 1) onMeta()
    onVolume()
    return () => map.forEach(([name, fn]) => media.removeEventListener(name, fn))
  }, [el, video.durationSec, poke])

  // Later deep links (?t= changes while the page stays mounted).
  useEffect(() => {
    const media = videoRef.current
    if (!el || !media || startAt === undefined || media.readyState < 1 || startApplied.current === startAt) return
    startApplied.current = startAt
    seek(startAt)
  }, [el, startAt, seek])

  // Captions: keep the track "hidden" (cues load, nothing native renders) and draw cues ourselves.
  useEffect(() => {
    const trackEl = trackRef.current
    const tt = trackEl?.track
    if (!tt) return
    setTrackMode(tt, 'hidden')
    const onCue = () => {
      const cues = tt.activeCues
      const lines: string[] = []
      if (cues) {
        for (let i = 0; i < cues.length; i++) {
          const c = cues[i] as VTTCue
          lines.push(c.text.replace(/<[^>]+>/g, ''))
        }
      }
      setCue(lines.join('\n'))
    }
    tt.addEventListener('cuechange', onCue)
    return () => tt.removeEventListener('cuechange', onCue)
  }, [el, video.captions])

  useEffect(() => onFullscreenChange(() => setFullscreen(fullscreenElement() === containerRef.current)), [])

  useEffect(
    () => () => {
      window.clearTimeout(hideTimer.current)
      window.clearTimeout(bezelTimer.current)
      window.clearTimeout(tapTimer.current)
    },
    [],
  )

  // ---- input ------------------------------------------------------------------

  const onSurfacePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    lastPointerType.current = e.pointerType
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return
      togglePlay()
      poke()
      return
    }
    // touch / pen: tap shows controls (or toggles play if they're up); double-tap the sides to skip 10 s
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const side = x < rect.width / 3 ? 'left' : x > (rect.width * 2) / 3 ? 'right' : 'center'
    const now = performance.now()
    if (side !== 'center' && side === lastTap.current.side && now - lastTap.current.at < 320) {
      window.clearTimeout(tapTimer.current)
      lastTap.current = { at: 0, side: 'center' }
      seekBy(side === 'left' ? -10 : 10)
      poke()
      return
    }
    lastTap.current = { at: now, side }
    window.clearTimeout(tapTimer.current)
    const wasShown = controlsShownRef.current
    tapTimer.current = window.setTimeout(
      () => {
        if (wasShown || !started) togglePlay()
        poke()
      },
      side === 'center' ? 0 : 260,
    )
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
    const target = e.target as HTMLElement
    // ignore keys from portalled children (e.g. the shortcuts dialog)
    if (!containerRef.current?.contains(target)) return
    const onControl = target !== containerRef.current && target.closest('button, a, [role="menuitemradio"]') !== null
    if ((e.key === ' ' || e.key === 'Enter') && onControl) return
    if (target.matches('input[type="range"]') && /^(Arrow|Home|End|Page)/.test(e.key)) return
    switch (e.key) {
      case ' ':
      case 'k':
      case 'K':
        togglePlay()
        break
      case 'ArrowLeft':
        seekBy(-5)
        break
      case 'ArrowRight':
        seekBy(5)
        break
      case 'j':
      case 'J':
        seekBy(-10)
        break
      case 'l':
      case 'L':
        seekBy(10)
        break
      case 'Home':
        seek(0)
        break
      case 'End':
        seek(duration)
        break
      case 'f':
      case 'F':
        toggleFs()
        break
      case 'c':
      case 'C':
        toggleCaptions()
        break
      case 'm':
      case 'M':
        toggleMute()
        break
      case '<':
        stepRate(-1)
        break
      case '>':
        stepRate(1)
        break
      case '?':
        openShortcuts()
        break
      default:
        return
    }
    e.preventDefault()
    poke()
  }

  const onControlsFocus = (e: FocusEvent<HTMLDivElement>) => {
    if (e.target.matches(':focus-visible')) setKeepControls(true)
  }
  const onControlsBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setKeepControls(false)
  }

  const supportsPip = canPictureInPicture(el)
  const supportsFs = canFullscreenVideo(el)
  // before the first play the poster block (play or resume, plus length) owns the centre
  const showPoster = !started && !error && !waiting && !switching
  const showBigPlay = started && !playing && !waiting && !switching && !ended && !error
  const replay = useCallback(() => seek(0, true), [seek])
  const chapterCount = video.chapters.length
  const chapterText = chapterCount > 0 ? `${chapterCount} ${chapterCount === 1 ? 'chapter' : 'chapters'}` : ''

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label={`Video player: ${title}`}
      onKeyDown={onKeyDown}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') poke()
      }}
      onPointerLeave={() => {
        if (playing) setIdle(true)
      }}
      className={cx(
        'group/player @container relative isolate aspect-video w-full overflow-hidden bg-black text-white select-none',
        fullscreen ? 'rounded-none' : 'rounded-card shadow-lift',
        !controlsShown && 'cursor-none',
      )}
    >
      <video
        ref={attachVideo}
        src={src}
        poster={video.poster}
        preload="metadata"
        playsInline
        className="absolute inset-0 h-full w-full object-contain"
        aria-label={title}
      >
        {video.captions ? <track ref={trackRef} kind="captions" src={video.captions} srcLang="en" label="English" /> : null}
      </video>

      {/* click / tap surface */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        onPointerUp={onSurfacePointerUp}
        onDoubleClick={() => {
          if (lastPointerType.current === 'mouse') toggleFs()
        }}
      />

      {/* callouts (lower thirds, title strip) and captions */}
      <CalloutOverlay
        video={el}
        callouts={callouts}
        enabled={started && !ended && !error}
        controlsShown={controlsShown}
        caption={captionsOn ? cue : ''}
        onActiveChange={onActiveCalloutsChange}
      />

      {/* buffering */}
      {(waiting || switching) && !error ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid size-16 place-items-center rounded-full bg-black/50 animate-fade-in [animation-delay:300ms]">
            <Spinner size={30} />
            <span className="sr-only">Loading video</span>
          </span>
        </div>
      ) : null}

      {/* poster: play (or resume) plus the video's length and chapter count. On a touch phone the resume
          pills grow to 44 px and the seek bar's hit area reaches 20 px above its track, so the column
          sits higher: the length pill clears the track and the Resume pills clear the seek target. */}
      {showPoster ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-linear-to-t from-black/60 via-black/10 to-black/5 px-3 pb-10 sm:gap-3.5 sm:pb-14 max-sm:pointer-coarse:gap-1.5 max-sm:pointer-coarse:pb-16">
          {resumeOffer !== null ? (
            <div className="pointer-events-auto flex animate-pop-in items-center gap-1 rounded-full bg-black/80 p-1 text-sm shadow-pop backdrop-blur">
              <button
                type="button"
                onClick={() => {
                  play()
                  focusControls()
                }}
                className="h-9 pointer-coarse:h-11 rounded-full bg-player-accent px-3.5 font-semibold text-player-on-accent transition-colors hover:bg-player-accent/85 focus-visible:outline-2 focus-visible:outline-player-focus"
              >
                Resume from {formatClock(resumeOffer)}
              </button>
              <button
                type="button"
                onClick={() => {
                  seek(0, true)
                  focusControls()
                }}
                className="inline-flex h-9 pointer-coarse:h-11 items-center gap-1.5 rounded-full px-3 font-semibold text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-player-focus"
              >
                <RotateIcon size={15} />
                Start over
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                play()
                poke()
                focusControls()
              }}
              aria-label={`Play video (${spokenDuration(duration)}${chapterText ? `, ${chapterText}` : ''})`}
              className="pointer-events-auto grid size-14 place-items-center rounded-full bg-player-accent text-player-on-accent shadow-pop ring-4 ring-white/15 transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white focus-visible:shadow-[0_0_0_8px_#000] sm:size-20 @5xl:size-24"
            >
              <PlayIcon size={30} className="ml-1" />
            </button>
          )}
          <p
            aria-hidden="true"
            className="flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white/90 shadow-pop backdrop-blur-sm sm:text-[0.8rem] @5xl:text-sm"
          >
            <span className="font-mono tabular-nums">{formatClock(duration)}</span>
            {chapterText ? (
              <>
                <span className="text-white/45">·</span>
                <span>{chapterText}</span>
              </>
            ) : null}
          </p>
        </div>
      ) : null}

      {/* big play button (paused mid-video). It steps aside while a correction or key-step card is up:
          on a phone the card covers the middle of the picture, and the control bar (always up while
          paused) has its own play button. It stays while it has keyboard focus, so focus never vanishes,
          and is drawn above the card (z-30 over the overlay's z-20) so the focused button can be seen. */}
      {showBigPlay ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-linear-to-t from-black/45 via-transparent to-transparent focus-within:z-30 group-has-[[data-lower-third]]/player:not-focus-within:hidden">
          <button
            type="button"
            onClick={() => {
              play()
              poke()
              focusControls()
            }}
            aria-label="Play"
            className="pointer-events-auto grid size-14 place-items-center rounded-full bg-player-accent text-player-on-accent shadow-pop ring-4 ring-white/15 transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white focus-visible:shadow-[0_0_0_8px_#000] sm:size-20 @5xl:size-24"
          >
            <PlayIcon size={30} className="ml-1" />
          </button>
        </div>
      ) : null}

      {/* keyboard feedback */}
      {bezel ? (
        <div key={bezel.id} aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="animate-pop-in rounded-full bg-black/70 px-4 py-2 font-mono text-base font-semibold tabular-nums text-white">
            {bezel.text}
          </span>
        </div>
      ) : null}

      {/* end screen (kept clear of the control bar, which stays up for scrubbing back) */}
      {ended ? (
        <div className="absolute inset-0 grid animate-fade-in place-items-center overflow-y-auto bg-black/75 px-3 pb-[4.75rem] pt-3 text-center backdrop-blur-[3px] sm:pb-[5.25rem] @md:px-6">
          {typeof endScreen === 'function' ? (
            <EndScreenSlot render={endScreen} replay={replay} />
          ) : (
            <div className="flex flex-col items-center gap-3">
              {endScreen}
              <button
                type="button"
                onClick={replay}
                className="inline-flex h-10 pointer-coarse:h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
              >
                <RotateIcon size={16} />
                Replay
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* error */}
      {error ? (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center">
          <div className="max-w-sm">
            <AlertIcon size={28} className="mx-auto text-player-accent" />
            <p className="mt-3 font-semibold">We couldn’t load this video.</p>
            <p className="mt-1 text-sm text-white/75">Check your connection, then try again.</p>
            <button
              type="button"
              onClick={() => {
                setError(false)
                videoRef.current?.load()
              }}
              className="mt-4 inline-flex h-10 pointer-coarse:h-11 items-center gap-2 rounded-full bg-player-accent px-4 text-sm font-semibold text-player-on-accent hover:bg-player-accent/85 focus-visible:outline-2 focus-visible:outline-player-focus"
            >
              <RotateIcon size={16} />
              Try again
            </button>
          </div>
        </div>
      ) : null}

      {/* control bar */}
      <div
        onFocus={onControlsFocus}
        onBlur={onControlsBlur}
        onPointerEnter={() => setKeepControls(true)}
        onPointerLeave={() => setKeepControls(false)}
        className={cx(
          'absolute inset-x-0 bottom-0 z-10 bg-linear-to-t from-black/85 via-black/50 to-transparent px-2 pb-1 pt-6 transition-opacity duration-300 sm:px-3 sm:pb-2 sm:pt-10',
          // mouse: hidden controls still take clicks (the pointer reveals them on the way in), so a click
          // where a button sits never falls through to the play/pause surface; touch: a tap reveals them first
          controlsShown ? 'opacity-100' : 'opacity-0 pointer-coarse:pointer-events-none',
        )}
      >
        <div className="px-1.5">
          <SeekBar video={el} duration={duration} chapters={video.chapters} onSeek={(t) => seek(t)} />
        </div>
        <div className="flex items-center gap-0.5">
          <Tooltip content={playing ? 'Pause (k)' : 'Play (k)'} align="start">
            <button ref={playPauseRef} type="button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} aria-keyshortcuts="k Space" className={ctrlBtn}>
              {playing ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
            </button>
          </Tooltip>
          <Tooltip content="Back 10 s (j)">
            <button type="button" onClick={() => seekBy(-10)} aria-label="Back 10 seconds" aria-keyshortcuts="j" className={cx(ctrlBtn, 'hidden sm:grid')}>
              <SkipBackIcon size={20} />
            </button>
          </Tooltip>
          <Tooltip content="Forward 10 s (l)">
            <button type="button" onClick={() => seekBy(10)} aria-label="Forward 10 seconds" aria-keyshortcuts="l" className={cx(ctrlBtn, 'hidden sm:grid')}>
              <SkipForwardIcon size={20} />
            </button>
          </Tooltip>
          <VolumeControl muted={muted} volume={volume} onToggleMute={toggleMute} onVolume={changeVolume} buttonClassName={ctrlBtn} />
          <TimeReadout video={el} duration={duration} chapters={video.chapters} onChapterChange={onChapterChange} />

          <div className="ml-auto flex items-center gap-0.5">
            {/* phones get speed from the settings menu */}
            <SelectMenu
              className="max-sm:hidden"
              triggerLabel={`Playback speed: ${rateLabel(rate)}`}
              menuLabel="Speed"
              trigger={<span className="font-mono text-[0.8rem] font-semibold tabular-nums">{rate}×</span>}
              triggerClassName={cx(ctrlBtn, 'w-auto min-w-11 px-2')}
              options={PLAYBACK_RATES.map((r) => ({ value: r, label: rateLabel(r) }))}
              value={rate}
              onChange={changeRate}
              placement="top-end"
              surface="dark"
            />
            {video.captions ? (
              <Tooltip content={captionsOn ? 'Captions off (c)' : 'Captions on (c)'}>
                <button
                  type="button"
                  onClick={toggleCaptions}
                  aria-label="Captions"
                  aria-pressed={captionsOn}
                  aria-keyshortcuts="c"
                  className={cx(ctrlBtn, 'relative')}
                >
                  <CaptionsIcon size={22} />
                  <span
                    aria-hidden="true"
                    className={cx('absolute bottom-1.5 h-0.5 w-5 rounded-full bg-player-accent transition-opacity', captionsOn ? 'opacity-100' : 'opacity-0')}
                  />
                </button>
              </Tooltip>
            ) : null}
            <SettingsMenu
              quality={hasSd ? { pref: qualityPref, playing: quality, auto: autoChoice, onChange: changeQuality } : undefined}
              rate={rate}
              onRate={changeRate}
              buttonClassName={ctrlBtn}
            />
            {supportsPip ? (
              <Tooltip content={pip ? 'Exit picture-in-picture' : 'Picture-in-picture'}>
                <button type="button" onClick={togglePip} aria-label="Picture-in-picture" aria-pressed={pip} className={cx(ctrlBtn, 'hidden sm:grid')}>
                  <PipIcon size={22} />
                </button>
              </Tooltip>
            ) : null}
            <Tooltip content="Keyboard shortcuts (?)">
              <button type="button" onClick={openShortcuts} aria-label="Keyboard shortcuts" className={cx(ctrlBtn, 'hidden pointer-fine:md:grid')}>
                <KeyboardIcon size={22} />
              </button>
            </Tooltip>
            {supportsFs ? (
              <Tooltip content={fullscreen ? 'Exit fullscreen (f)' : 'Fullscreen (f)'} align="end">
                <button type="button" onClick={toggleFs} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} aria-keyshortcuts="f" className={ctrlBtn}>
                  {fullscreen ? <ExitFullscreenIcon size={22} /> : <FullscreenIcon size={22} />}
                </button>
              </Tooltip>
            ) : null}
          </div>
        </div>
      </div>

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  )
}

/** Renders a function-style end screen (it only calls `replay` from its own click handlers). */
function EndScreenSlot({ render, replay }: { render: (api: { replay: () => void }) => ReactNode; replay: () => void }) {
  return render({ replay })
}

/** "1:23 / 4:56 · Chapter title" — re-renders on timeupdate only. Also reports chapter changes upward. */
function TimeReadout({
  video,
  duration,
  chapters,
  onChapterChange,
}: {
  video: HTMLVideoElement | null
  duration: number
  chapters: LessonVideo['chapters']
  onChapterChange?: (index: number) => void
}) {
  const time = useMediaTime(video, 'tick')
  const index = chapterIndexAt(chapters, time)
  const chapter = chapters[index]

  useEffect(() => {
    onChapterChange?.(index)
  }, [index, onChapterChange])

  return (
    <div className="ml-1.5 flex min-w-0 items-center gap-2 text-[0.8rem] sm:text-sm">
      <span className="whitespace-nowrap font-mono tabular-nums text-white/90">
        {formatClock(time)}
        <span className="text-white/60"> / {formatClock(duration)}</span>
      </span>
      {chapter ? (
        <span className="hidden min-w-0 truncate text-white/75 md:inline">
          <span aria-hidden="true" className="mr-2 text-white/40">
            •
          </span>
          {chapter.title}
        </span>
      ) : null}
    </div>
  )
}

