import { memo, useMemo } from 'react'
import type { Lesson } from '../../content/types'
import { KeyIdeas } from './KeyIdeas'
import { NotesDoc } from './NotesDoc'
import { notesMeta, notesStats } from './notesText'
import type { PlaybackTime } from './playbackTime'

/**
 * The lesson page's "Notes" tab: the written lesson (following the video part
 * by part), then the short "Key ideas" summary.
 */
export const LessonNotes = memo(function LessonNotes({ lesson, onSeek, time }: { lesson: Lesson; onSeek?: (t: number) => void; time?: PlaybackTime | null }) {
  const doc = useMemo(() => lesson.notesDoc ?? [], [lesson.notesDoc])
  const stats = useMemo(() => notesStats(doc), [doc])
  return (
    <div className="max-w-3xl">
      {doc.length > 0 ? (
        <>
          <header className="mb-8">
            <h2 className="text-2xl font-extrabold text-ink">Lesson notes</h2>
            <p className="mt-1 text-sm text-muted">{notesMeta(stats)}</p>
          </header>
          <NotesDoc lessonId={lesson.id} doc={doc} chapters={lesson.video?.chapters} onSeek={lesson.video ? onSeek : undefined} time={time} />
        </>
      ) : null}
      {lesson.notes ? <KeyIdeas notes={lesson.notes} className={doc.length > 0 ? 'mt-12' : undefined} /> : null}
    </div>
  )
})
