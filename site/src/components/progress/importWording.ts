// What a progress file holds and what importing it adds, in words (Settings, DataControls.tsx).
import type { ImportSummary } from '../../lib/progress/transfer'
import { plural } from './format'

/** "a", "a and b", "a, b and c" */
function joinList(items: string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** What the file holds, leaving out what it has none of: "5 answers, 2 sessions and 3 videos". */
export function importHolds(s: Pick<ImportSummary, 'answers' | 'sessions' | 'videos'>): string {
  const items: string[] = []
  if (s.answers > 0) items.push(plural(s.answers, 'answer'))
  if (s.sessions > 0) items.push(plural(s.sessions, 'session'))
  if (s.videos > 0) items.push(plural(s.videos, 'video'))
  return joinList(items)
}

/**
 * What importing the file adds to this device, counted by the merge itself (transfer.ts
 * previewImport): "3 answers, 1 video and more watching on 2 videos". Empty when it adds nothing.
 */
export function importAdds(s: Pick<ImportSummary, 'newAnswers' | 'newSessions' | 'newVideos' | 'moreVideos'>): string {
  const items: string[] = []
  if (s.newAnswers > 0) items.push(plural(s.newAnswers, 'answer'))
  if (s.newSessions > 0) items.push(plural(s.newSessions, 'session'))
  if (s.newVideos > 0) items.push(plural(s.newVideos, 'video'))
  if (s.moreVideos > 0) items.push(`more watching on ${plural(s.moreVideos, 'video')}`)
  return joinList(items)
}

export const NOTHING_NEW = 'Nothing new in that file. This device already has all of it.'

/** The toast once the import is done. */
export function importedMessage(s: Pick<ImportSummary, 'newAnswers' | 'newSessions' | 'newVideos' | 'moreVideos'>): string {
  const adds = importAdds(s)
  return adds ? `Imported ${adds}.` : NOTHING_NEW
}
