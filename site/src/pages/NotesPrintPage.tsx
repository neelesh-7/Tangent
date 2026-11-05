import { useParams, useSearchParams } from 'react-router-dom'
import { SITE_NAME } from '../config'
import { getLesson, lessonPath } from '../content/index'
import { numberedTitle } from '../components/course/courseHelpers'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import type { NotesVariant } from '../components/lesson/notesText'
import { NotesSheet } from '../components/print/NotesSheet'
import { notesPrintHref } from '../components/print/printPaths'
import { PrintToolbar } from '../components/print/PrintToolbar'
import { useLightPaper } from '../components/print/useLightPaper'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { BookIcon } from '../components/ui/Icon'
import '../components/problem/worksheet.css'
import '../components/print/print.css'

/**
 * /print/notes/:lessonId?v=blank|filled — a lesson's written notes on paper
 * (no app chrome): blank to fill in while watching, or filled in.
 */
export default function NotesPrintPage() {
  const { lessonId = '' } = useParams()
  const [params] = useSearchParams()
  const variant: NotesVariant = params.get('v') === 'blank' ? 'blank' : 'filled'
  const loc = getLesson(lessonId)
  const ready = loc !== undefined && loc.lesson.status === 'ready' && (loc.lesson.notesDoc?.length ?? 0) > 0
  useDocumentTitle(loc ? `${variant === 'blank' ? 'Notes (blank)' : 'Notes (filled in)'}: ${loc.lesson.title}` : 'Lesson notes')
  useLightPaper()

  return (
    <div className="tg-worksheet tg-notes-print min-h-dvh bg-canvas text-ink">
      {loc && ready ? (
        <>
          <PrintToolbar
            backTo={lessonPath(loc.lesson.id)}
            backLabel="Back to lesson"
            choicesLabel="Notes version"
            choices={[
              { label: 'Blank', to: notesPrintHref(loc.lesson.id, 'blank'), current: variant === 'blank' },
              { label: 'Filled in', to: notesPrintHref(loc.lesson.id, 'filled'), current: variant === 'filled' },
            ]}
          />
          <main className="tg-sheet mx-auto my-6 max-w-[52rem] rounded-card border border-line bg-surface px-5 py-7 shadow-card sm:my-10 sm:px-12 sm:py-12">
            <NotesSheet loc={loc} variant={variant} />
            <footer className="mt-12 border-t border-line pt-3 text-xs text-muted">
              <p>
                Lesson {numberedTitle(loc.lesson)} · {variant === 'blank' ? 'Notes (blank)' : 'Notes (filled in)'} · {SITE_NAME} — free Grade 12 Calculus
                notes, written from the lesson video ·{' '}
                <span className="break-all">{typeof window !== 'undefined' ? `${window.location.origin}${lessonPath(loc.lesson.id)}` : lessonPath(loc.lesson.id)}</span>
              </p>
            </footer>
          </main>
        </>
      ) : (
        <main className="mx-auto max-w-2xl px-4 py-16">
          <EmptyState level={1}
            icon={<BookIcon size={22} />}
            title={loc ? `“${loc.lesson.title}” has no printable notes` : 'We couldn’t find that lesson'}
            actions={
              loc ? (
                <Button to={lessonPath(loc.lesson.id)} variant="primary">
                  Go to the lesson
                </Button>
              ) : (
                <Button to="/" variant="primary">
                  Back to lessons
                </Button>
              )
            }
          >
            {!loc ? 'The link may be old or mistyped. Pick a lesson from the list instead.' : 'This lesson has no written notes to print. Its video and practice are on the lesson page.'}
          </EmptyState>
        </main>
      )}
    </div>
  )
}
