import type { SyncStatus } from '../../lib/progress/types'

export const SYNC_LABEL: Record<SyncStatus, string> = {
  'local-only': 'Saved on this device',
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline. Changes will sync when you reconnect',
  error: 'Couldn’t sync. Trying again',
}

export const SYNC_DOT: Record<SyncStatus, string> = {
  'local-only': 'bg-faint',
  syncing: 'bg-brand-400 motion-safe:animate-pulse',
  synced: 'bg-success',
  offline: 'bg-warning',
  error: 'bg-danger',
}
