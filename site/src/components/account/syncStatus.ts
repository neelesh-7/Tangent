import type { SyncStatus } from '../../lib/progress/types'

/** The sync state in words: beside the dot (SyncStatusBadge) and for screen readers (the account chip). */
export const SYNC_LABEL: Record<SyncStatus, string> = {
  'local-only': 'Saved on this device',
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline. Changes will sync when you reconnect',
  error: 'Couldn’t sync. Trying again',
}
