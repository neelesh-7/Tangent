import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { flushSync } from 'react-dom'
import type { LessonVideo } from '../../content/types'
import { statsVideoError } from '../../lib/stats'
import { CaretText } from '../lesson/CaretText'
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
import { cueDisplayText, newestCue } from './captions'
import {
  applyVolume,
  loadCaptions,
  loadMuted,
  loadQuality,
  loadRate,
  loadVolume,
  PLAYBACK_RATES,
  saveCaptions,
  saveMuted,
  saveQuality,
  saveRate,
  saveVolume,
  type PlaybackRate,
} from './prefs'
import { effectiveQuality, QUALITY_LABEL, sourceFor, useAutoQuality, type Quality, type QualityPref } from './quality'
import { revealForPlay } from './revealOnPlay'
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

/**
 * The poster's Resume and Start over pills: drawn 36 px tall with a mouse, their target 44 all the
 * same (an invisible ::before reaching 4 px above and below, to the pill's own edge, and no wider, so
 * the two never share a point); 44 px drawn on a touch screen, where the ::before adds nothing.
 */
const posterPill =
  "relative h-9 pointer-coarse:h-11 rounded-full font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-player-focus before:absolute before:inset-x-0 before:inset-y-[min(0px,calc(50%_-_1.375rem))] before:content-['']"

const rateLabel = (r: number) => (r === 1 ? 'Normal' : `${r}×`)

function setTrackMode(track: TextTrack | undefined, mode: TextTrackMode) {
  if (track) track.mode = mode
}

/** True when the player shows its Mute button (VolumeControl, by the player's width): it has a box. */
function muteButtonShown(player: HTMLElement | null): boolean {
  return (player?.querySelector('[data-player-mute]')?.getClientRects().length ?? 0) > 0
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
  /** the error message's Try again: where focus in the player goes while the message is up */
  const retryRef = useRef<HTMLButtonElement>(null)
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
  /** how many of the control bar's menus (speed, settings) are open: the bar stays up while one is */
  const [menusOpen, setMenusOpen] = useState(0)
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
  /** a finger came down on the picture while a menu of the control bar was open: that tap only closes it */
  const tapClosesMenu = useRef(false)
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

  /** whether focus was in the player as the video failed (raiseError), for the layout effect below */
  const focusWasInPlayer = useRef(false)
  /** Every failure shows the message through here, which notes where focus was before it shows. */
  const raiseError = useCallback(() => {
    focusWasInPlayer.current = Boolean(containerRef.current?.contains(document.activeElement))
    setError(true)
  }, [])

  // While the error message is up the control bar under it is inert. Focus in the player moves to Try
  // again, so it never sits on a control under the scrim. A layout effect: the browser drops focus from
  // the inert bar once it lays it out. A button the message takes away (the poster's Play or Resume and
  // Start over, the paused Play, a card's close button) has already left its focus on the page by then,
  // so raiseError noted that it was in the player (checks of Dec 6: Play on the poster lost it)
  useLayoutEffect(() => {
    if (!error) return
    const wasIn = focusWasInPlayer.current
    focusWasInPlayer.current = false
    const active = document.activeElement
    const dropped = wasIn && (active === null || active === document.body)
    if (dropped || containerRef.current?.contains(active)) retryRef.current?.focus({ preventScroll: true })
  }, [error])

  const controlsShown = !playing || !idle || keepControls || menusOpen > 0 || ended || error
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

  const onMenuOpenChange = useCallback((open: boolean) => setMenusOpen((n) => Math.max(0, n + (open ? 1 : -1))), [])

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
      // Refused by the autoplay policy or cut short by a pause: nothing to show. But an element that has
      // already failed refuses too, with no event, so the error shows here with its Try again (a Play
      // that did nothing was all a learner saw when the video failed before the player listened)
      if (v.error) raiseError()
    })
  }, [raiseError])

  /**
   * A play the learner starts in the player (a tap, a click or a key). On a touch screen, when the control
   * bar is under the tab bar or the header, the page first scrolls just enough to bring it back with the
   * whole player (revealOnPlay.ts). Plays the page starts (a jump from the notes, a quality switch) do not
   * come here: a jump has VideoPlayer's reveal.
   */
  const startPlay = useCallback(() => {
    revealForPlay(containerRef.current)
    play()
  }, [play])

  /** The overlay button just pressed is about to disappear: keep keyboard focus in the player. */
  const focusControls = useCallback(() => {
    window.requestAnimationFrame(() => playPauseRef.current?.focus({ preventScroll: true }))
  }, [])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused || v.ended) startPlay()
    else v.pause()
  }, [startPlay])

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
    // the Mute button and the m key save the mute: a reload and the next lesson keep it
    saveMuted(v.muted)
    // a saved 0 is how the slider saves a mute: unmuting from it saves the level the sound comes back
    // at, or the next lesson starts muted again
    if (!v.muted && v.volume === 0) {
      v.volume = 0.5
      saveVolume(0.5)
    }
    flash(v.muted ? 'Muted' : 'Sound on')
  }

  const changeVolume = (v: number) => {
    const media = videoRef.current
    if (!media) return
    media.volume = v
    media.muted = v === 0
    saveVolume(v)
    // a level above 0 is sound on: a saved mute from the Mute button ends (a 0 saves its own mute)
    if (v > 0) saveMuted(false)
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
      raiseError()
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
    // a new element starts at full volume with sound: give it the saved level before onVolume reads it
    // back, or that 1.0 lands in state and onMeta plays it once the metadata arrives. The saved mute
    // too, where the player shows its Mute button to undo it (from a 448 px player): a phone has no
    // mute control, so a mute made on a wider screen would leave its lessons silent for good
    applyVolume(media, prefsRef.current.volume, loadMuted() && muteButtonShown(containerRef.current))
    // The element starts loading as React creates it, a render before these listeners: metadata that
    // came in first is read now, and so is a failure (an offline visit fails at once). Missed, it left
    // the poster with a Play that did nothing and no Try again, and the failure went uncounted
    if (media.readyState >= 1) onMeta()
    if (media.error) onError()
    onVolume()
    return () => map.forEach(([name, fn]) => media.removeEventListener(name, fn))
  }, [el, video.durationSec, poke, raiseError])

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
    // one caption at a time: the newest active cue (two that overlap would stack for a moment)
    const onCue = () => {
      const c = newestCue(tt.activeCues as ArrayLike<VTTCue> | null)
      setCue(c ? cueDisplayText(c.text) : '')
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

  // touch / pen: a tap on the picture while a menu of the bar is open only closes the menu (its own
  // pointerdown listener does that, after this one). The bar stays up, without a fade, and the video
  // plays on, however long the menu was open. A mouse click there still plays or pauses, as before.
  const onSurfacePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    tapClosesMenu.current = e.pointerType !== 'mouse' && menusOpen > 0
    if (tapClosesMenu.current) poke()
  }

  const onSurfacePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    lastPointerType.current = e.pointerType
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return
      togglePlay()
      poke()
      return
    }
    if (tapClosesMenu.current) {
      tapClosesMenu.current = false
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
  // the paused Play's button, so a caption that would cover it gives way (CalloutOverlay)
  const [bigPlayEl, setBigPlayEl] = useState<HTMLButtonElement | null>(null)
  // callouts and captions show from the first play until the end card: before it the poster block
  // (Resume and Start over, or the Play, and the length) owns the picture, and a caption at the resume
  // point or a ?t= start covered it on a phone; at the end a last cue still running sat on the end card
  const overlayOn = started && !ended && !error
  const replay = useCallback(() => {
    revealForPlay(containerRef.current)
    seek(0, true)
  }, [seek])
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
      onPointerLeave={(e) => {
        // a mouse leaving the player hides the controls; a finger fires pointerleave too, as it lifts
        // after every tap, so a tap on a control would hide the bar it was using
        if (playing && e.pointerType === 'mouse') setIdle(true)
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
        onPointerDown={onSurfacePointerDown}
        onPointerUp={onSurfacePointerUp}
        onDoubleClick={() => {
          if (lastPointerType.current === 'mouse') toggleFs()
        }}
      />

      {/* callouts (lower thirds, title strip) and captions */}
      <CalloutOverlay
        video={el}
        callouts={callouts}
        enabled={overlayOn}
        controlsShown={controlsShown}
        caption={captionsOn && overlayOn ? cue : ''}
        pausedPlay={showBigPlay ? bigPlayEl : null}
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

      {/* poster: play (or resume) plus the video's length and chapter count. The seek bar's 44 px target
          reaches 20 px above its track (with a mouse too), and the control bar is up before the first
          play, so the poster block is centred in the picture above that target: its bottom padding is
          the target's top (92 px below sm, 96 from sm, as the end screen's box), so nothing of it takes
          the seek bar's taps (owner: 44 px targets). A small player has too little picture there for
          the column: a 320 px phone has 70 px, and the column takes 86 (a 56 px Play, a 6 px gap, a
          24 px pill). So below a 360 px player (432 from sm, where the Play is 80 px) the length sits
          beside the Play, and gives way to the Resume pills, which leave no room beside them.
          playerLayout.test.ts holds the sums. On a touch screen a tap on the length plays, as the Play
          button does (a tap there once fell through to the seek bar and jumped to the middle): its
          wrapper's invisible ::after, the pill's size, takes the tap above the control bar (z-20 over
          its z-10), while the pill is drawn under the bar's menus and tooltips. With a mouse it takes
          no clicks, as before. While a menu is open (it covers the picture on a phone) the menu takes
          the tap. */}
      {showPoster ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-linear-to-t from-black/60 via-black/10 to-black/5 px-3 pb-[5.75rem] sm:gap-3.5 sm:pb-[6rem] max-sm:@max-[22.5rem]:flex-row max-sm:@max-[22.5rem]:gap-3 sm:@max-[27rem]:flex-row">
          {resumeOffer !== null ? (
            <div className="pointer-events-auto flex animate-pop-in items-center gap-1 rounded-full bg-black/80 p-1 text-sm shadow-pop backdrop-blur">
              <button
                type="button"
                onClick={() => {
                  startPlay()
                  focusControls()
                }}
                className={cx(posterPill, 'bg-player-accent px-3.5 text-player-on-accent hover:bg-player-accent/85')}
              >
                Resume from {formatClock(resumeOffer)}
              </button>
              <button
                type="button"
                onClick={() => {
                  revealForPlay(containerRef.current)
                  seek(0, true)
                  focusControls()
                }}
                className={cx(posterPill, 'inline-flex items-center gap-1.5 px-3 text-white/90 hover:bg-white/10')}
              >
                <RotateIcon size={15} />
                Start over
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                startPlay()
                poke()
                focusControls()
              }}
              aria-label={`Play video (${spokenDuration(duration)}${chapterText ? `, ${chapterText}` : ''})`}
              className="pointer-events-auto grid size-14 place-items-center rounded-full bg-player-accent text-player-on-accent shadow-pop ring-4 ring-white/15 transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white focus-visible:shadow-[0_0_0_8px_#000] sm:size-20 @5xl:size-24"
            >
              <PlayIcon size={30} className="ml-1" />
            </button>
          )}
          <div
            data-poster-length=""
            aria-hidden="true"
            onClick={startPlay}
            className={cx(
              "relative pointer-coarse:pointer-events-auto after:absolute after:inset-0 after:z-20 after:content-[''] group-has-[[role=menu]]/player:pointer-events-none",
              resumeOffer !== null && 'max-sm:@max-[22.5rem]:hidden sm:@max-[27rem]:hidden',
            )}
          >
            <p className="flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white/90 shadow-pop backdrop-blur-sm sm:text-[0.8rem] @5xl:text-sm">
              <span className="font-mono tabular-nums">{formatClock(duration)}</span>
              {chapterText ? (
                <>
                  <span className="text-white/45">·</span>
                  <span>{chapterText}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>
      ) : null}

      {/* paused mid-video: the big Play. Centred in the whole picture it reached the seek bar's 44 px
          target on a phone (at a 320 px phone's 288 px player it spanned 53 to 109 px from the top, the
          target 70 to 114), so a tap on the track there played instead of seeking. Now it is centred in
          the picture above that target, as the poster block is: its bottom padding is the target's top
          (92 px below sm, 96 from sm), so neither the button nor its tap box reaches the target at any
          player width (a 288 px player has 70 px there for the 56 px button; playerLayout.test.ts holds
          the sums). From sm, on a player under 384 px, the control bar's top padding (drawn above the
          button) still reaches over its lower part: on a touch screen the button's invisible ::after, its
          own size, takes the tap above the bar (z-20 over its z-10), while the button is drawn where it
          is, under the bar's menus; while a menu is open the ::after steps aside, so the menu takes what
          it covers and the button the rest. Not with a mouse: its hover scale makes the button a stacking
          context, which would sink the ::after under the bar and make the hover flicker on a small player.
          It steps aside while a correction or key-step card is up (on a phone the card covers the middle
          of the picture) and while the title strip is up (on a small player the strip, about 38 px tall
          at 288 px, reaches down over it); the control bar, always up while paused, has its own play
          button. It stays while it has keyboard focus, so focus never vanishes, and is drawn above the
          callouts (z-30 over the overlay's z-20) so the focused button can be seen. */}
      {showBigPlay ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-linear-to-t from-black/45 via-transparent to-transparent pb-[5.75rem] sm:pb-[6rem] focus-within:z-30 group-has-[[data-lower-third]]/player:not-focus-within:hidden group-has-[[data-title-strip]]/player:not-focus-within:hidden">
          <button
            type="button"
            onClick={() => {
              startPlay()
              poke()
              focusControls()
            }}
            aria-label="Play"
            ref={setBigPlayEl}
            className="pointer-events-auto relative pointer-coarse:after:absolute pointer-coarse:after:inset-0 pointer-coarse:after:z-20 pointer-coarse:after:rounded-full pointer-coarse:after:content-[''] group-has-[[role=menu]]/player:after:pointer-events-none grid size-14 place-items-center rounded-full bg-player-accent text-player-on-accent shadow-pop ring-4 ring-white/15 transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white focus-visible:shadow-[0_0_0_8px_#000] sm:size-20 @5xl:size-24"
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

      {/* end screen: the scrim covers the whole picture; its content lives in a box that ends where the
          seek bar's 44 px target begins (the control bar stays up for scrubbing back), so a card or
          button can never sit on the seek target or the control row, however small the player, even
          when the box has to scroll. The seek target's top is the control bar's bottom padding plus the
          button row (44) plus the seek bar (44): 4 + 88 below sm, 8 + 88 from sm (playerLayout.test.ts).
          Inside, 6 px at the top and 4 px at the bottom keep the cards' focus rings (2 px out, 2 px
          wide) inside the box. */}
      {ended ? (
        <div className="absolute inset-0 animate-fade-in bg-black/75 backdrop-blur-[3px]">
          <div className="absolute inset-x-0 top-0 bottom-[5.75rem] grid place-items-center overflow-y-auto overscroll-contain px-3 pb-1 pt-1.5 text-center sm:bottom-[6rem] @md:px-6">
            {typeof endScreen === 'function' ? (
              <EndScreenSlot render={endScreen} replay={replay} />
            ) : (
              <div className="flex flex-col items-center gap-3">
                {endScreen}
                <button
                  type="button"
                  onClick={replay}
                  className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <RotateIcon size={16} />
                  Replay
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* error */}
      {error ? (
        // Drawn over the control bar (z-20 over its z-10), whose Play and seek bar can do nothing for a
        // video that failed. Under the bar, Try again sat on the seek bar or the button row of a phone's
        // player, so a tap there seeked or pressed Captions and the video never loaded again (checks of
        // Dec 6). The whole message fits on the player from 288 px: under a 360 px player (a 320 px
        // phone's is 288) it leaves out the icon, has 12 px of padding, not 24, and a 16 px title in any
        // window (playerLayout.test.ts holds the sums). The bar is inert meanwhile, so Tab never lands on
        // a control under the scrim, and focus in the player moves to Try again.
        <div role="alert" className="absolute inset-0 z-20 grid place-items-center bg-black/80 p-6 text-center @max-[22.5rem]:p-3">
          <div className="max-w-sm">
            <AlertIcon size={28} className="mx-auto text-player-accent @max-[22.5rem]:hidden" />
            <p className="mt-3 font-semibold @max-[22.5rem]:mt-0 @max-[22.5rem]:text-base">We couldn’t load this video.</p>
            <p className="mt-1 text-sm text-white/75">Check your connection, then try again.</p>
            <button
              ref={retryRef}
              type="button"
              onClick={() => {
                // the bar is back before this button goes, so focus moves to its Play, not to the page
                flushSync(() => setError(false))
                playPauseRef.current?.focus({ preventScroll: true })
                videoRef.current?.load()
              }}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-player-accent px-4 text-sm font-semibold text-player-on-accent hover:bg-player-accent/85 focus-visible:outline-2 focus-visible:outline-player-focus"
            >
              <RotateIcon size={16} />
              Try again
            </button>
          </div>
        </div>
      ) : null}

      {/* control bar */}
      <div
        // under the error message it can do nothing for the video, and its focus ring can't be seen
        inert={error}
        onFocus={onControlsFocus}
        onBlur={onControlsBlur}
        onPointerEnter={() => setKeepControls(true)}
        onPointerLeave={() => setKeepControls(false)}
        // a tap on a control starts the countdown again (a mouse does that by moving)
        onPointerUp={poke}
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
        {/* The button row. Optional controls join it by the player's own width (container queries: the
            player is a @container), widest first to go, so nothing ever overlaps at any width, with a
            mouse or on a touch screen. The worst case is a mouse from sm, a lesson with two qualities
            and picture-in-picture, a time like "14:20 / 14:23" (109 px) and "1.25×" (55 px) as the
            speed; with 2 px gaps, a row of play, time, speed, captions, settings and fullscreen takes
            356 px, and the row is the player less 24 px of padding (16 below sm). So: mute from 448
            (needs 432), the 10 s skips from 528 (524), the volume slider from 608 (604, a mouse only),
            picture-in-picture from 672 (650) and keyboard shortcuts from 768 (696, a mouse only); below
            320 the time drops its "/ length" (the poster showed the length, but not beside the Resume
            pills, which leave it no room there). The chapter title takes
            what is left from 768 and truncates. playerLayout.test.ts holds these sums. */}
        <div className="flex items-center gap-0.5">
          <Tooltip content={playing ? 'Pause (k)' : 'Play (k)'} align="start">
            <button ref={playPauseRef} type="button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} aria-keyshortcuts="k Space" className={ctrlBtn}>
              {playing ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
            </button>
          </Tooltip>
          <div data-player-skips="" className="hidden items-center gap-0.5 @min-[33rem]:flex">
            <Tooltip content="Back 10 s (j)">
              <button type="button" onClick={() => seekBy(-10)} aria-label="Back 10 seconds" aria-keyshortcuts="j" className={ctrlBtn}>
                <SkipBackIcon size={20} />
              </button>
            </Tooltip>
            <Tooltip content="Forward 10 s (l)">
              <button type="button" onClick={() => seekBy(10)} aria-label="Forward 10 seconds" aria-keyshortcuts="l" className={ctrlBtn}>
                <SkipForwardIcon size={20} />
              </button>
            </Tooltip>
          </div>
          <VolumeControl muted={muted} volume={volume} onToggleMute={toggleMute} onVolume={changeVolume} buttonClassName={ctrlBtn} />
          <TimeReadout video={el} duration={duration} chapters={video.chapters} onChapterChange={onChapterChange} />

          <div className="ml-auto flex shrink-0 items-center gap-0.5">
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
              onOpenChange={onMenuOpenChange}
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
              onOpenChange={onMenuOpenChange}
            />
            {/* hidden with their tooltip wrappers (display: contents once shown), so a hidden one leaves no gap */}
            {supportsPip ? (
              <span data-player-pip="" className="hidden @2xl:contents">
                <Tooltip content={pip ? 'Exit picture-in-picture' : 'Picture-in-picture'}>
                  <button type="button" onClick={togglePip} aria-label="Picture-in-picture" aria-pressed={pip} className={ctrlBtn}>
                    <PipIcon size={22} />
                  </button>
                </Tooltip>
              </span>
            ) : null}
            <span data-player-shortcuts="" className="hidden pointer-fine:@3xl:contents">
              <Tooltip content="Keyboard shortcuts (?)">
                <button type="button" onClick={openShortcuts} aria-label="Keyboard shortcuts" className={ctrlBtn}>
                  <KeyboardIcon size={22} />
                </button>
              </Tooltip>
            </span>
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

/**
 * "1:23 / 4:56 · Chapter title": re-renders on timeupdate only. Also reports chapter changes upward.
 * The title's typed powers ("y = e^(8x)") show raised (CaretText). Exported for its test.
 */
export function TimeReadout({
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

  // Two items of the button row: the time never shrinks (the row's container queries keep room for it),
  // the chapter title takes what is left and truncates
  return (
    <>
      <span data-player-time="" className="ml-1.5 shrink-0 whitespace-nowrap font-mono text-[0.8rem] tabular-nums text-white/90 sm:text-sm">
        {formatClock(time)}
        <span className="text-white/60 @max-xs:hidden"> / {formatClock(duration)}</span>
      </span>
      {chapter ? (
        <span className="ml-1.5 hidden min-w-0 truncate text-sm text-white/75 @3xl:inline">
          <span aria-hidden="true" className="mr-2 text-white/40">
            ·
          </span>
          <CaretText text={chapter.title} />
        </span>
      ) : null}
    </>
  )
}

