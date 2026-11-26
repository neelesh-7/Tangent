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

/** Mute toggle plus (on devices with a fine pointer) a compact volume slider. */
export function VolumeControl({ muted, volume, onToggleMute, onVolume, buttonClassName }: VolumeControlProps) {
  const level = muted ? 0 : volume
  const Icon = level === 0 ? VolumeOffIcon : VolumeIcon
  return (
    <div className="mr-1.5 hidden items-center sm:flex">
      <Tooltip content={muted ? 'Unmute (m)' : 'Mute (m)'}>
        <button type="button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'} aria-keyshortcuts="m" className={buttonClassName}>
          <Icon size={22} />
        </button>
      </Tooltip>
      <div className="relative hidden h-8 w-20 items-center pointer-fine:flex">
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
          className="pointer-events-none absolute -inset-x-1.5 inset-y-0 rounded-md opacity-0 outline-2 outline-player-focus peer-focus-visible:opacity-100"
        />
      </div>
    </div>
  )
}
