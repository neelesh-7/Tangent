import type { SyncStatus } from '../../lib/progress/types'
import { cx } from '../progress/styles'
import { SYNC_LABEL } from './syncStatus'

/**
 * The sync state's dot. Synced, offline and error are hue marks, so they take the -mark colours
 * (index.css: in the grey theme the plain success/warning/danger text colours are near white and
 * would read as one more white dot); saved-here and syncing stay neutral greys.
 */
const SYNC_MARK: Record<SyncStatus, string> = {
  'local-only': 'bg-faint',
  syncing: 'bg-brand-400 motion-safe:animate-pulse',
  synced: 'bg-success-mark',
  offline: 'bg-warning-mark',
  error: 'bg-danger-mark',
}

/** The dot alone (decorative: say the state in text beside it, as SyncStatusBadge and the account chip do). */
export function SyncDot({ status, className }: { status: SyncStatus; className?: string }) {
  return <span aria-hidden="true" className={cx('inline-block size-2.5 shrink-0 rounded-full', SYNC_MARK[status], className)} />
}

/** Coloured dot (+ optional text) for the sync state. The label is always available to screen readers. */
export function SyncStatusBadge({ status, showLabel = false, className }: { status: SyncStatus; showLabel?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <SyncDot status={status} />
      <span className={showLabel ? 'text-sm text-muted' : 'sr-only'}>{SYNC_LABEL[status]}</span>
    </span>
  )
}
