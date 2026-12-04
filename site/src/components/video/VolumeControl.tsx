import type { KeyboardEvent } from 'react'
import { VolumeIcon, VolumeOffIcon } from '../ui/Icon'
import { Tooltip } from '../ui/Tooltip'

export interface VolumeControlProps {
  muted: boolean
  volume: number
  onToggleMute: () => void
  onVolume: (v: number) => void
  buttonClassName: string
}

const SLIDER_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

/**
 * Mute toggle plus (on devices with a fine pointer) a compact volume slider. Both join the player's
 * button row by the player's own width (container queries, Html5Player): the mute button from a
 * 448 px player, the slider from 608, so the row never runs into the time.
 */
export function VolumeControl({ muted, volume, onToggleMute, onVolume, buttonClassName }: VolumeControlProps) {
  const level = muted ? 0 : volume
  const Icon = level === 0 ? VolumeOffIcon : VolumeIcon
  return (
    // data-player-mute: the player applies a saved mute only while this shows (Html5Player)
    <div className="mr-1.5 hidden items-center @md:flex" data-player-mute="">
      <Tooltip content={muted ? 'Unmute (m)' : 'Mute (m)'}>
        <button type="button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'} aria-keyshortcuts="m" className={buttonClassName}>
          <Icon size={22} />
        </button>
      </Tooltip>
      {/* 44 px tall like the buttons beside it (the target), the track in its middle where it was */}
      <div className="relative hidden h-11 w-20 items-center pointer-fine:@min-[38rem]:flex">
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/25" aria-hidden="true">
          <div className="absolute inset-y-0 left-0 bg-player-accent" style={{ width: `${level * 100}%` }} />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-player-accent"
          style={{ left: `${level * 100}%` }}
        />
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={level}
          onChange={(e) => onVolume(Number(e.currentTarget.value))}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (SLIDER_KEYS.has(e.key)) e.stopPropagation()
          }}
          aria-label="Volume"
          aria-valuetext={`${Math.round(level * 100)}%`}
          className="tg-range peer absolute inset-0 h-full w-full"
        />
        <span
          aria-hidden="true"
          // the focus ring keeps its 32 px height inside the taller target
          className="pointer-events-none absolute -inset-x-1.5 inset-y-1.5 rounded-md opacity-0 outline-2 outline-player-focus peer-focus-visible:opacity-100"
        />
      </div>
    </div>
  )
}
