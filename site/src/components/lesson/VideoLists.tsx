/**
 * The video's chapter list and its "Notes & corrections" (the on-screen
 * callouts), shown in the lesson tabs instead of under the player. They
 * follow the playback position through the shared PlaybackTime store, so
 * only these lists re-render as the video plays.
 */
import { memo, useCallback, useMemo } from 'react'
import type { VideoChapter } from '../../content/types'
import { CalloutList } from '../video/CalloutList'
import { activeCallouts, calloutSetKey, type PreparedCallout } from '../video/callouts'
import { ChapterList } from '../video/ChapterList'
import { chapterIndexAt } from '../video/useMediaTime'
import { usePlaybackSelector, type PlaybackTime } from './playbackTime'

export const LiveChapterList = memo(function LiveChapterList({
  chapters,
  time,
  onSeek,
}: {
  chapters: readonly VideoChapter[]
  time: PlaybackTime | null
  onSeek: (t: number) => void
}) {
  const sorted = useMemo(() => [...chapters].sort((a, b) => a.t - b.t), [chapters])
  const pick = useCallback((sec: number) => (sec < 0 ? -1 : chapterIndexAt(sorted, sec)), [sorted])
  const current = usePlaybackSelector(time, pick)
  return <ChapterList chapters={sorted} currentIndex={current} onSelect={(c) => onSeek(c.t)} />
})

export const LiveCalloutList = memo(function LiveCalloutList({
  callouts,
  time,
  onSeek,
}: {
  callouts: PreparedCallout[]
  time: PlaybackTime | null
  onSeek: (t: number) => void
}) {
  const pick = useCallback((sec: number) => (sec < 0 ? '' : calloutSetKey(activeCallouts(callouts, sec))), [callouts])
  const key = usePlaybackSelector(time, pick)
  const activeKeys = useMemo(() => (key ? key.split('|') : []), [key])
  return <CalloutList callouts={callouts} activeKeys={activeKeys} onSelect={(c) => onSeek(c.t)} />
})
