import { Dialog } from '../ui/Dialog'

const SHORTCUTS: { keys: string[]; action: string }[] = [
  { keys: ['Space', 'K'], action: 'Play / pause' },
  { keys: ['←', '→'], action: 'Back / forward 5 seconds' },
  { keys: ['J', 'L'], action: 'Back / forward 10 seconds' },
  { keys: ['Home', 'End'], action: 'Jump to start / end' },
  { keys: ['<', '>'], action: 'Slower / faster' },
  { keys: ['M'], action: 'Mute / unmute' },
  { keys: ['C'], action: 'Captions on / off' },
  { keys: ['F'], action: 'Fullscreen' },
  { keys: ['?'], action: 'Show these shortcuts' },
]

/** Keyboard shortcut reference for the video player. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Video keyboard shortcuts" description="Work whenever the video player has focus." size="sm">
      <dl className="divide-y divide-line">
        {SHORTCUTS.map((s) => (
          <div key={s.action} className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-sm text-ink">{s.action}</dt>
            <dd className="flex shrink-0 gap-1.5">
              {s.keys.map((k) => (
                <kbd
                  key={k}
                  className="min-w-8 rounded-md border border-line-strong bg-surface-2 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-ink shadow-[0_1px_0_var(--color-line-strong)]"
                >
                  {k}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Dialog>
  )
}
