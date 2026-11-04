import type { SyncStatus } from '../../lib/progress/types'
import { cx } from '../progress/styles'
import { SYNC_DOT, SYNC_LABEL } from './syncStatus'

/** Coloured dot (+ optional text) for the sync state. The label is always available to screen readers. */
export function SyncStatusBadge({ status, showLabel = false, className }: { status: SyncStatus; showLabel?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5', className)}>
      <span aria-hidden="true" className={cx('inline-block size-2 shrink-0 rounded-full', SYNC_DOT[status])} />
      <span className={showLabel ? 'text-sm text-muted' : 'sr-only'}>{SYNC_LABEL[status]}</span>
    </span>
  )
}
