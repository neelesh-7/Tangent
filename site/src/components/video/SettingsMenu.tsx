import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from '../ui/cx'
import { CogIcon, GaugeIcon } from '../ui/Icon'
import { Tooltip } from '../ui/Tooltip'
import { PLAYBACK_RATES, type PlaybackRate } from './prefs'
import { QUALITY_LABEL, type Quality, type QualityPref } from './quality'

export interface SettingsMenuProps {
  /** omitted when the lesson has no 720p file */
  quality?: {
    pref: QualityPref
    /** what is playing now */
    playing: Quality
    /** what Auto resolves to right now */
    auto: Quality
    onChange: (pref: QualityPref) => void
  }
  rate: PlaybackRate
  onRate: (rate: PlaybackRate) => void
  buttonClassName: string
  /** told when the menu opens and when it closes (the player keeps its controls up meanwhile) */
  onOpenChange?: (open: boolean) => void
}

interface Item {
  id: string
  group: 'quality' | 'speed'
  label: ReactNode
  /** accessible name when the label is terse */
  name: string
  checked: boolean
  select: () => void
}

/**
 * Player settings: Quality (Auto / 1080p / 720p) and Speed, as two compact
 * rows of choices so the popover fits on a phone-sized player.
 * A role="menu" with grouped menuitemradio items: arrows / Home / End move,
 * Enter / Space choose (and close), Esc closes and returns focus.
 * The button shows what the menu holds: a gear ("Settings") with both rows, a
 * speedometer ("Playback speed") when the lesson has one quality and the menu
 * is speed alone (every lesson on the static site, which publishes only 720p).
 */
export function SettingsMenu({ quality, rate, onRate, buttonClassName, onOpenChange }: SettingsMenuProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const onOpenChangeRef = useRef(onOpenChange)
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  })

  const items: Item[] = []
  if (quality) {
    const prefs: QualityPref[] = ['auto', 'hd', 'sd']
    for (const p of prefs) {
      const label = p === 'auto' ? `Auto (${QUALITY_LABEL[quality.auto]})` : QUALITY_LABEL[p]
      items.push({
        id: `q-${p}`,
        group: 'quality',
        label:
          p === 'hd' ? (
            <>
              1080p<sup className="ml-0.5 text-[0.58rem] font-bold">HD</sup>
            </>
          ) : (
            label
          ),
        name: p === 'hd' ? '1080p HD' : label,
        checked: quality.pref === p,
        select: () => quality.onChange(p),
      })
    }
  }
  for (const r of PLAYBACK_RATES) {
    items.push({
      id: `r-${r}`,
      group: 'speed',
      label: `${r}×`,
      name: r === 1 ? 'Normal speed' : `${r} times speed`,
      checked: rate === r,
      select: () => onRate(r),
    })
  }

  // once when it opens, once when it closes (or goes away open)
  useEffect(() => {
    if (!open) return
    const report = onOpenChangeRef.current
    report?.(true)
    return () => report?.(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    // focus the current choice (the quality row comes first)
    const els = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null)
    ;(els.find((el) => el.getAttribute('aria-checked') === 'true') ?? els[0])?.focus()
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // keep the player's shortcuts (k, j, l, arrows…) from firing while the menu is open
    e.stopPropagation()
    const els = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null)
    const current = els.indexOf(document.activeElement as HTMLButtonElement)
    let next = -1
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (current + 1) % els.length
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (current - 1 + els.length) % els.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = els.length - 1
    else if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
      return
    } else if (e.key === 'Tab') {
      setOpen(false)
      return
    }
    if (next >= 0) {
      e.preventDefault()
      els[next]?.focus()
    }
  }

  const qualityItems = items.filter((it) => it.group === 'quality')
  const speedItems = items.filter((it) => it.group === 'speed')
  const renderItem = (it: Item) => {
    // DOM order matches `items` (quality row, then speed row)
    const i = items.indexOf(it)
    return (
      <button
        key={it.id}
        ref={(el) => {
          itemRefs.current[i] = el
        }}
        type="button"
        role="menuitemradio"
        aria-checked={it.checked}
        aria-label={it.name}
        tabIndex={-1}
        onClick={() => {
          it.select()
          close(true)
        }}
        className={cx(
          // focus: a ring in the player's focus colour (the outline is off; the ring replaces it);
          // drawn 36 px tall with a mouse, its target still 44 (an invisible ::before reaching 4 px above
          // and below; the rows keep 8 px apart when they wrap, so no two targets overlap); 44 px on a
          // touch screen, where the ::before adds nothing
          'relative h-9 pointer-coarse:h-11 pointer-coarse:min-w-11 shrink-0 whitespace-nowrap rounded-lg px-1.5 text-[0.8rem] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-player-focus',
          "before:absolute before:inset-x-0 before:inset-y-[min(0px,calc(50%_-_1.375rem))] before:content-['']",
          it.group === 'speed' && 'min-w-9 font-mono tabular-nums',
          it.checked ? 'bg-player-accent text-player-on-accent' : 'text-white/85 hover:bg-white/12 hover:text-white focus-visible:bg-white/12',
        )}
      >
        {it.label}
      </button>
    )
  }

  const playingLabel = quality ? QUALITY_LABEL[quality.playing] : null
  // speed alone: name and draw the button as the speed control, not as general settings
  const menuName = quality ? 'Settings' : 'Playback speed'

  return (
    // not positioned: the popover anchors to the control bar's right edge, so it never runs off a phone-width player
    // speed alone from sm up: the bar's own "1×" speed button is there, so this one steps aside
    // (one speed control on desktop; phones, without the "1×" button, keep this one)
    <div ref={rootRef} className={quality ? 'inline-flex' : 'inline-flex sm:hidden'}>
      {/* end-aligned: near the right edge of a phone-width player a centred tip would run past it */}
      <Tooltip content={quality ? 'Quality and speed' : 'Playback speed'} align="end" disabled={open}>
        <button
          ref={triggerRef}
          type="button"
          aria-label={playingLabel ? `Settings (quality ${playingLabel}, speed ${rate}×)` : `Playback speed (${rate}×)`}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? `${id}-menu` : undefined}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              e.stopPropagation()
              setOpen(true)
            }
          }}
          className={cx(buttonClassName, 'relative')}
        >
          {quality ? (
            // six teeth: a 60 degree turn when the menu opens lands the gear back on its own shape
            <CogIcon size={22} className={cx('transition-transform duration-300', open && 'rotate-60')} />
          ) : (
            <GaugeIcon size={22} />
          )}
          {quality?.playing === 'hd' ? (
            <span
              aria-hidden="true"
              className="absolute right-1 top-1.5 rounded-[3px] bg-player-accent px-[3px] text-[0.55rem] font-extrabold leading-[0.8rem] text-player-on-accent"
            >
              HD
            </span>
          ) : null}
        </button>
      </Tooltip>
      {open ? (
        <div
          id={`${id}-menu`}
          role="menu"
          aria-label={menuName}
          onKeyDown={onMenuKey}
          className={cx(
            'absolute right-2 z-50 w-max max-w-[calc(100%-1rem)] animate-pop-in space-y-2.5 rounded-xl border border-white/10 bg-black/88 p-2.5 text-white shadow-pop backdrop-blur-md',
            // small players: cover the control row instead of rising off the top of the video
            'bottom-1 @md:bottom-[3.75rem] sm:@md:bottom-[4rem]',
            // ...and scroll inside the picture (56.25cqw is the 16:9 player's height; in fullscreen the
            // screen's) when the 44 px touch rows are taller than a phone-width player
            'max-h-[calc(56.25cqw-0.5rem)] overflow-y-auto overscroll-contain @md:max-h-none [:fullscreen_&]:max-h-[calc(100dvh-0.5rem)]',
          )}
        >
          {qualityItems.length > 0 ? (
            <Group id={`${id}-q`} label="Quality">
              {qualityItems.map(renderItem)}
            </Group>
          ) : null}
          <Group id={`${id}-s`} label="Speed">
            {speedItems.map(renderItem)}
          </Group>
        </div>
      ) : null}
    </div>
  )
}

function Group({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={id}>
      <div id={id} className="px-1 pb-1 text-[0.66rem] font-bold uppercase tracking-[0.1em] text-white/60">
        {label}
      </div>
      <div className="flex flex-wrap gap-x-1 gap-y-2 pointer-coarse:gap-y-1">{children}</div>
    </div>
  )
}
