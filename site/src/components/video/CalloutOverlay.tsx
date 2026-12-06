import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { VideoCallout } from '../../content/types'
import { MathText } from '../math/MathText'
import { mathTextToSpeech } from '../math/speech'
import { cx } from '../ui/cx'
import { AlertIcon, XIcon } from '../ui/Icon'
import { activeCallouts, CALLOUT_LABEL, calloutSetKey, overlapsVertically, type PreparedCallout } from './callouts'
import { huggingWidth } from './captions'

export interface CalloutOverlayProps {
  video: HTMLVideoElement | null
  /** from prepareCallouts(): sorted, keyed */
  callouts: PreparedCallout[]
  /** false before the first play and while the end card or an error covers the video */
  enabled: boolean
  /** the control bar is up: lower-thirds and captions sit above it */
  controlsShown: boolean
  /** current caption text ('' when captions are off or silent) */
  caption: string
  /** the big Play shown while paused (Html5Player), or null: a caption that would cover it gives way */
  pausedPlay?: HTMLElement | null
  /** keys of the callouts whose time window contains the playhead (for the list under the video) */
  onActiveChange?: (keys: string[]) => void
}

/**
 * The bar and label colours of a lower-third card. The player's chrome is the same in every theme, so
 * these are fixed too: the key step takes player-keystep (4.5:1 on its card over a black or a white
 * frame, designTokens.test.ts); a correction keeps the warning amber of the dark theme, which has no
 * player token of its own yet (8.9:1 on the card over a white frame).
 */
const KIND_STYLE: Record<Exclude<VideoCallout['kind'], 'title'>, { bar: string; label: string }> = {
  correction: { bar: 'bg-[#ffb84d]', label: 'text-[#ffb84d]' },
  'key-step': { bar: 'bg-player-keystep', label: 'text-player-keystep' },
}

/**
 * Where the picture sits inside the player (object-contain), so the title strip lines up with the top
 * of the frame and the lower stack with its sides, even when fullscreen letterboxes a 16:9 video on a
 * 16:10 screen or pillarboxes it on an ultrawide one. It is CSS on the overlay's own size (the overlay
 * is a size container: cqw and cqh) and the video's ratio (--video-ratio), so the browser lays it out
 * with the player, in the same frame, and nothing is measured or rendered for it. It was React state
 * set from a ResizeObserver: React rendered it in a later task, so the first frame of fullscreen, and
 * the first one back, was painted with the strip and the captions at the old player's size (checks of
 * Dec 6); and before that it was measured as the overlay mounted, which forced the lesson's first
 * layout inside React's commit (calloutOverlayMount.test.ts). There is no fallback: every browser
 * shipped container units with the container queries the whole player is laid out by, and as the
 * values hold var(), a browser without them would not drop them but compute them to auto.
 */
const FRAME_WIDTH = 'min(100cqw, 100cqh * var(--video-ratio))'
const FRAME_HEIGHT = 'min(100cqh, 100cqw / var(--video-ratio))'
const FRAME = {
  left: `calc((100cqw - ${FRAME_WIDTH}) / 2)`,
  top: `calc((100cqh - ${FRAME_HEIGHT}) / 2)`,
  width: FRAME_WIDTH,
  height: FRAME_HEIGHT,
} satisfies CSSProperties
/** the lower stack's side of the frame */
const STACK_FRAME = { left: FRAME.left, width: FRAME.width } satisfies CSSProperties

/**
 * Timed pop-ups drawn inside the player (so they also show in fullscreen):
 * corrections and key steps as a lower-third card above the control bar,
 * and `title` callouts as a strip across the top of the frame that covers
 * the board's title area. Each one can be dismissed for its current showing;
 * seeking back to its start shows it again. Corrections are announced
 * politely to screen readers. The captions share the lower stack so the two
 * never overlap.
 */
export function CalloutOverlay({ video, callouts, enabled, controlsShown, caption, pausedPlay = null, onActiveChange }: CalloutOverlayProps) {
  const [activeKey, setActiveKey] = useState('')
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set())
  const ratio = useVideoRatio(video)

  // Track which callouts the playhead is inside. State only changes when that set changes,
  // so this doesn't re-render on every timeupdate.
  useEffect(() => {
    if (!video) return
    const update = () => {
      // a source switch (quality change) empties the element for a moment: keep what's showing
      if (video.readyState < 1) return
      const now = activeCallouts(callouts, video.currentTime)
      const key = calloutSetKey(now)
      setActiveKey(key)
      // a dismissal only lasts for the current showing
      setDismissed((prev) => {
        if (prev.size === 0) return prev
        const keep = new Set([...prev].filter((k) => now.some((c) => c.key === k)))
        return keep.size === prev.size ? prev : keep
      })
    }
    const onSeeked = () => {
      // jumping to a callout's start (e.g. from "Notes & corrections") shows it again
      const t = video.currentTime
      setDismissed((prev) => {
        const keep = new Set([...prev].filter((k) => !callouts.some((c) => c.key === k && Math.abs(c.t - t) < 1)))
        return keep.size === prev.size ? prev : keep
      })
      update()
    }
    const events = ['timeupdate', 'seeking', 'loadedmetadata', 'durationchange'] as const
    events.forEach((e) => video.addEventListener(e, update))
    video.addEventListener('seeked', onSeeked)
    update()
    return () => {
      events.forEach((e) => video.removeEventListener(e, update))
      video.removeEventListener('seeked', onSeeked)
    }
  }, [video, callouts])

  const active = useMemo(() => {
    const keys = new Set(activeKey.split('|'))
    return callouts.filter((c) => keys.has(c.key))
  }, [activeKey, callouts])

  useEffect(() => {
    onActiveChange?.(activeKey === '' ? [] : activeKey.split('|'))
  }, [activeKey, onActiveChange])

  const visible = enabled ? active.filter((c) => !dismissed.has(c.key)) : []
  const title = visible.filter((c) => c.kind === 'title').at(-1)
  const cards = visible.filter((c) => c.kind !== 'title')
  const corrections = visible.filter((c) => c.kind === 'correction')
  const dismiss = (key: string) => setDismissed((prev) => new Set(prev).add(key))
  const [stackEl, setStackEl] = useState<HTMLDivElement | null>(null)
  const [captionEl, setCaptionEl] = useState<HTMLDivElement | null>(null)
  const [stripEl, setStripEl] = useState<HTMLDivElement | null>(null)
  const captionBoxRef = useRef<HTMLParagraphElement>(null)
  const captionYields = useCaptionYields(stackEl, captionEl, cards.length)
  const captionUnderPlay = useCaptionCovers(stackEl, captionEl, pausedPlay)
  const captionOverStrip = useCaptionCovers(stackEl, captionEl, stripEl)
  useCaptionHugsLines(stackEl, captionBoxRef, caption)

  return (
    // a size container, so the frame below is CSS on the player's size (FRAME)
    <div className="pointer-events-none absolute inset-0 z-20 [container-type:size]" style={{ '--video-ratio': ratio } as CSSProperties}>
      {title ? (
        <div className="@container absolute" style={FRAME}>
          <TitleStrip key={title.key} ref={setStripEl} callout={title} onDismiss={() => dismiss(title.key)} />
        </div>
      ) : null}

      {/* lower third: cards above captions, both above the control bar when it's up, 4 px clear of the
          seek bar's 44 px target (its top is 92 px above the player's bottom below sm, 96 from sm:
          the control bar's bottom padding, the button row and the seek bar; playerLayout.test.ts).
          The stack ends at the player's top: a card taller than the room left on a small
          player (a correction with a fraction, paused on a phone) shrinks and scrolls its text, so it
          never runs off the top with its dismiss button. A card never shrinks below its dismiss
          button's 44 px target: where a caption would leave it less (a two-line caption on a phone
          with the controls up), the caption gives way until there is room again (useCaptionYields). */}
      <div
        ref={setStackEl}
        className={cx(
          'absolute top-0 flex flex-col justify-end gap-2 px-3 transition-[bottom,opacity] duration-200 @lg:px-4 @5xl:gap-3 @5xl:px-6',
          controlsShown ? 'bottom-[6rem] sm:bottom-[6.25rem]' : 'bottom-4 sm:bottom-5 @5xl:bottom-8',
          // get out of the way of open player menus and of the seek-bar time preview
          'group-has-[[role=menu]]/player:invisible group-has-[[data-seekbar]:hover]/player:opacity-0',
        )}
        // line up with the picture, not the letterbox/pillarbox bars
        style={STACK_FRAME}
      >
        {cards.map((c) => (
          <LowerThird key={c.key} callout={c} onDismiss={() => dismiss(c.key)} />
        ))}
        {caption ? (
          <div
            ref={setCaptionEl}
            aria-hidden="true"
            // giving way to a card, it leaves the flow but keeps its width (the stack's own padding), so it
            // is still measured as it would stand; giving way to the paused Play or the title strip, it
            // stays in place, unseen
            className={cx(
              'flex justify-center',
              captionYields && 'invisible absolute inset-x-0 bottom-0 px-[inherit]',
              (captionUnderPlay || captionOverStrip) && 'invisible',
            )}
          >
            {/* every cue fits between the player's top and the control bar at any player width from
                288 px (playerLayout.test.ts measures the real caption files), but not always below the
                title strip: with the controls up on a phone a two- or three-line cue reached over it, so
                the caption gives way to the strip then (useCaptionCovers). From a 576 px player
                (@xl) a cue keeps its own two lines, and each fits on one. On a smaller player its
                words flow as one balanced paragraph: kept, the two lines each wrapped on a phone,
                four lines in all, and the first was cut off at the player's top. From sm the text
                stays 14 px on a player under 384 px; under 320 px (the 288 px player of a 320 px
                phone) it is 13 px with tighter padding. The black box is drawn around the lines
                (useCaptionHugsLines), never left wider than they are. */}
            <p ref={captionBoxRef} className="max-w-[90%] rounded-md bg-black/80 px-3 py-1.5 text-center text-sm leading-snug font-medium text-balance text-white sm:text-lg @xl:whitespace-pre-line @5xl:text-2xl sm:@max-[24rem]:text-sm @max-xs:px-2 @max-xs:py-1 @max-xs:text-[0.8125rem]">
              {caption}
            </p>
          </div>
        ) : null}
      </div>

      <div aria-live="polite" className="sr-only">
        {corrections.map((c) => (
          <p key={c.key}>Correction: {mathTextToSpeech(c.text)}</p>
        ))}
      </div>
    </div>
  )
}

function DismissButton({ label, onClick, tone }: { label: string; onClick: () => void; tone: 'dark' | 'light' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cx(
        // 32 px visual, 44 px hit area. It reaches 2 px up (to the card's or the strip's top edge, which
        // can be the player's own top, where more would be cut off) and 10 px down, and 2 px right (the
        // card's own padding there, inside its clipped edge; the strip's is 3.5 px or more at the edge of
        // the player) and 10 px left, over the end of the text, which takes no clicks. The player's
        // focus colour reads on the dark card and the white strip
        'pointer-events-auto relative grid size-8 shrink-0 place-items-center rounded-lg transition-colors after:absolute after:-left-2.5 after:-right-0.5 after:-top-0.5 after:-bottom-2.5 after:content-[""] focus-visible:outline-2 focus-visible:outline-player-focus',
        tone === 'dark' ? 'text-white/65 hover:bg-white/10 hover:text-white' : 'text-player-on-accent/60 hover:bg-black/5 hover:text-player-on-accent',
      )}
    >
      <XIcon size={16} />
    </button>
  )
}

function LowerThird({ callout, onDismiss }: { callout: PreparedCallout; onDismiss: () => void }) {
  const kind = callout.kind === 'correction' ? 'correction' : 'key-step'
  const style = KIND_STYLE[kind]
  const label = CALLOUT_LABEL[kind]
  const textRef = useRef<HTMLDivElement>(null)
  // squeezed on a small player (the stack's top), the text scrolls and takes keyboard focus; otherwise
  // nothing in the card scrolls, not even a fraction of a pixel of the maths (Chrome would make such a
  // scroller a tab stop)
  const scrolls = useScrolls(textRef)
  return (
    <div
      role="note"
      aria-label={label}
      // the big play button steps aside while a card is up (Html5Player)
      data-lower-third=""
      className={cx(
        'pointer-events-auto flex min-h-0 w-fit max-w-[min(100%,24rem)] animate-pop-in self-start overflow-hidden rounded-xl bg-[#0c0f1d]/88 text-white shadow-pop ring-1 ring-white/10 backdrop-blur-md',
        '@2xl:max-w-[30rem] @5xl:max-w-[38rem] @7xl:max-w-[46rem]',
      )}
    >
      <span aria-hidden="true" className={cx('w-1 shrink-0 @5xl:w-1.5', style.bar)} />
      <div
        ref={textRef}
        tabIndex={scrolls ? 0 : undefined}
        className={cx(
          'min-w-0 flex-1 rounded-lg py-1.5 pl-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-player-focus @md:py-2 @md:pl-3 @lg:py-2.5 @lg:pl-3.5 @5xl:py-3.5 @5xl:pl-5',
          scrolls ? 'overflow-x-hidden overflow-y-auto overscroll-contain' : 'overflow-hidden',
        )}
      >
        <p
          className={cx(
            'flex items-center gap-1.5 text-[0.6rem] font-bold uppercase leading-none tracking-[0.12em] @md:text-[0.66rem] @3xl:text-[0.72rem] @5xl:text-sm',
            style.label,
          )}
        >
          {kind === 'correction' ? <AlertIcon size={13} strokeWidth={2.4} className="@5xl:size-4" /> : <KeyIcon size={13} />}
          {label}
        </p>
        <MathText
          source={callout.text}
          className="mt-1 block text-xs font-medium leading-snug text-white @md:text-[0.8125rem] @lg:text-sm @3xl:text-base @5xl:mt-1.5 @5xl:text-xl @7xl:text-2xl"
        />
      </div>
      {/* at least 44 px tall, so a one-line card (no maths to lift it) still holds the whole target */}
      <div className="min-h-11 p-0.5 @md:p-1 @5xl:p-2">
        <DismissButton label={`Dismiss ${label.toLowerCase()}`} onClick={onDismiss} tone="dark" />
      </div>
    </div>
  )
}

function TitleStrip({ callout, onDismiss, ref }: { callout: PreparedCallout; onDismiss: () => void; ref?: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      role="note"
      aria-label="Lesson title"
      // the big play button steps aside while the strip is up (Html5Player)
      data-title-strip=""
      // a white strip over the board's own title (player-accent, a touch see-through), in the player's
      // black ink; its bar is that ink too (the white brand bar it had was invisible on the white strip)
      className="pointer-events-auto absolute inset-x-0 top-0 flex animate-fade-in items-center gap-[1.4cqw] bg-player-accent/97 py-[1.1cqw] pl-[3.2cqw] pr-[1.2cqw] text-player-on-accent shadow-[0_1px_0_rgb(0_0_0/0.08),0_10px_24px_-14px_rgb(0_0_0/0.45)]"
    >
      <span aria-hidden="true" className="my-[0.3cqw] w-[3px] shrink-0 self-stretch rounded-full bg-player-on-accent @3xl:w-1" />
      <MathText
        source={callout.text}
        className="min-w-0 flex-1 font-display text-[length:clamp(0.85rem,2.9cqw,2.6rem)] font-bold leading-tight tracking-tight"
      />
      <DismissButton label="Dismiss title" onClick={onDismiss} tone="light" />
    </div>
  )
}

function KeyIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="8" cy="15" r="4" />
      <path d="m10.85 12.15 8.65-8.65M16 7l2.5 2.5M18.5 4.5l2 2" />
    </svg>
  )
}

/**
 * True while the element's content is taller than the element by more than 6 px (its smallest bottom
 * padding), so some of the text would be cut off (it scrolls then).
 */
function useScrolls(ref: RefObject<HTMLElement | null>): boolean {
  const [scrolls, setScrolls] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const check = () => setScrolls(el.scrollHeight > el.clientHeight + 6)
    const ro = new ResizeObserver(check)
    // the box (squeezed or not) and what is in it (the maths may lay out after the first paint)
    ro.observe(el)
    Array.from(el.children).forEach((child) => ro.observe(child))
    check()
    return () => ro.disconnect()
  }, [ref])
  return scrolls
}

/** A lower-third card's least height: its dismiss button's 44 px target (2 px above the button, 10 below). */
const CARD_MIN_PX = 44

/**
 * True while the caption and the lower-third cards can't share the stack with every card at least
 * CARD_MIN_PX tall. With the controls up on a phone-sized player a two-line caption left a correction
 * 7.5 px at a 288 px player and 38 px at 343, its text unreadable and its dismiss target cut down. The
 * caption then gives way (the card stays, so a viewer who paused to read it can), and it is back as
 * soon as the controls hide, the card is dismissed or a shorter line fits. Neither measure depends on
 * the answer (the stack's height is set by its position, and the caption keeps its width out of the
 * flow), so it never flips back and forth. As useCaptionCovers does, it measures as the caption or the
 * stack comes, and then in the ResizeObserver's callback, committing the answer there at once
 * (flushSync): fullscreen starting or ending with a card up painted one frame of the old answer.
 */
function useCaptionYields(stack: HTMLElement | null, caption: HTMLElement | null, cards: number): boolean {
  const [size, setSize] = useState({ room: 0, caption: 0, gap: 0 })
  useLayoutEffect(() => {
    if (!stack || !caption || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const next = { room: stack.clientHeight, caption: caption.getBoundingClientRect().height, gap: parseFloat(getComputedStyle(stack).rowGap) || 0 }
      setSize((prev) => (prev.room === next.room && prev.caption === next.caption && prev.gap === next.gap ? prev : next))
    }
    const ro = new ResizeObserver(() => flushSync(measure))
    ro.observe(stack)
    ro.observe(caption)
    measure()
    return () => ro.disconnect()
  }, [stack, caption])
  return caption !== null && cards > 0 && size.caption > 0 && size.room < size.caption + cards * (CARD_MIN_PX + size.gap)
}

/**
 * True while the caption would cover `other`, the big Play shown while paused or the title strip; the
 * caption then gives way (it stays in place, invisible, so it is measured where it stands and never
 * flips back and forth). Both centre across the picture, so sharing height is covering.
 *
 * The Play: on a small player the picture above the seek bar's target (70 px at 288 px) can't hold the
 * 56 px Play and a caption (31 px a line) apart: a one-line caption covered half the button at 288 px,
 * a two-line one more on a 375 px phone. The caption is back when the video plays again; the Play hides
 * by itself while a card or the title strip is up (its box is then empty), so the caption is back then.
 *
 * The title strip: with the controls up on a phone a two- or three-line cue reaches the top of the
 * picture, over the strip (the first cue of first principles covered 34 of its 38 px at a 288 px
 * player, the title cut to "Deriva", checks of Dec 6). The caption is back when the controls hide (the
 * stack drops to the bottom of the picture), the strip goes or a shorter cue fits.
 *
 * It measures as the caption, the other or the stack comes, and then in the ResizeObserver's callback
 * (a new cue, the stack following the control bar, a new player size), which comes after layout and
 * before paint: the answer is committed there at once (flushSync), so no frame is painted with the
 * caption over them.
 */
function useCaptionCovers(stack: HTMLElement | null, caption: HTMLElement | null, other: HTMLElement | null): boolean {
  const [covers, setCovers] = useState(false)
  useLayoutEffect(() => {
    if (!caption || !other || typeof ResizeObserver === 'undefined') return
    const measure = () => setCovers(overlapsVertically(caption.getBoundingClientRect(), other.getBoundingClientRect()))
    const ro = new ResizeObserver(() => flushSync(measure))
    ro.observe(caption)
    ro.observe(other)
    if (stack) ro.observe(stack)
    measure()
    return () => ro.disconnect()
  }, [stack, caption, other])
  return caption !== null && other !== null && covers
}

/**
 * Draws the caption's box around its lines. On a player under 576 px a cue's words flow as one balanced
 * paragraph in a box up to 90% of the stack wide, and a box only shrinks to its text when the text fits
 * on one line: a cue of two or three lines kept the box at 90% while balancing evened its lines out
 * well inside it (184 px of empty black beside lines of 226 and 232 px in a 440 px box on a 521 px
 * player, up to 69 px beside three short lines at 288 px). So each cue is laid out with no width of its
 * own, then the box takes its widest line's (huggingWidth): the same lines, so the same height
 * (playerLayout.test.ts), and the box around them, as it is from 576 px. A new width of the player
 * measures again; the stack's height, which follows the control bar, does not. It measures in the
 * ResizeObserver's callback, which comes after layout and before paint: a cue never shows in the wide
 * box, and nothing is read inside React's commit.
 */
function useCaptionHugsLines(stack: HTMLElement | null, boxRef: RefObject<HTMLElement | null>, text: string) {
  useLayoutEffect(() => {
    // the box is there whenever there is text (the caption shows with its text, and goes without it)
    const box = boxRef.current
    if (!stack || !box || !text || typeof ResizeObserver === 'undefined') return
    // a new cue: the last one's width goes before this one is laid out
    box.style.width = ''
    /** the stack's width the box was last measured at */
    const measured = { at: -1 }
    const ro = new ResizeObserver((entries) => {
      const width = entries.at(-1)?.contentRect.width ?? -1
      if (width === measured.at) return
      measured.at = width
      box.style.width = ''
      const range = document.createRange()
      range.selectNodeContents(box)
      const lines = Array.from(range.getClientRects(), (r) => r.width)
      const style = getComputedStyle(box)
      const hug = huggingWidth(lines, parseFloat(style.paddingLeft) + parseFloat(style.paddingRight), box.getBoundingClientRect().width)
      if (hug !== null) box.style.width = `${hug}px`
    })
    ro.observe(stack)
    return () => ro.disconnect()
  }, [stack, boxRef, text])
}

/** The video's width over its height, once its metadata is in (16:9 until then, as every lesson is). */
function useVideoRatio(video: HTMLVideoElement | null): number {
  const [ratio, setRatio] = useState(16 / 9)
  useEffect(() => {
    if (!video) return
    const read = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) setRatio(video.videoWidth / video.videoHeight)
    }
    video.addEventListener('loadedmetadata', read)
    read()
    return () => video.removeEventListener('loadedmetadata', read)
  }, [video])
  return ratio
}
