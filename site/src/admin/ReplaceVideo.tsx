/**
 * Replace a video: pick a live lesson and upload a new video for it. The job then re-times the
 * chapters, callouts, notes and Rewatch links, and the admin confirms each before approving.
 * Loaded lazily by AdminApp (#/replace and #/replace/<lessonId>).
 *
 * Part B of the build fills this page in; for now it says so.
 */
import { Notice, Panel } from './parts'

export interface ReplaceVideoProps {
  /** the lesson picked from the list (#/replace/<lessonId>), or null for the list */
  lessonId: string | null
  /** an admin call answered 401 */
  onAuthLost: () => void
}

export function ReplaceVideo(_props: ReplaceVideoProps) {
  return (
    <div className="mx-auto max-w-2xl">
      <Panel title="Replace a video">
        <Notice>This page is being built. Replacing a lesson's video will be done from here.</Notice>
      </Panel>
    </div>
  )
}
