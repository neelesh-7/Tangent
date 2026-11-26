import { useParams, useSearchParams } from 'react-router-dom'
import { lessonIdFromKey } from '../content'
import { SITE_NAME } from '../config'
import { getLesson, lessonPath } from '../content/index'
import { lessonNumber, paths } from '../components/course/courseHelpers'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import type { NotesVariant } from '../components/lesson/notesText'
import { NotesSheet } from '../components/print/NotesSheet'
import { PaperSheet, PrintFrame } from '../components/print/PaperSheet'
import { notesPrintHref } from '../components/print/printPaths'
import { PrintToolbar } from '../components/print/PrintToolbar'
import { useLightPaper } from '../components/print/useLightPaper'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ClockIcon } from '../components/ui/Icon'
import '../components/problem/worksheet.css'
import '../components/print/print.css'

/**
 * /print/notes/:lessonId?v=blank|filled — a lesson's written notes on paper
 * (no app chrome): blank to fill in while watching, or filled in. On screen the
 * sheet lies on the site's grey page under the toolbar; only the sheet prints.
 */
export default function NotesPrintPage() {
  const { lessonId: lessonParam = '' } = useParams()
  const lessonId = lessonIdFromKey(lessonParam)
  const [params] = useSearchParams()
  const variant: NotesVariant = params.get('v') === 'blank' ? 'blank' : 'filled'
  const loc = getLesson(lessonId)
  const ready = loc !== undefined && loc.lesson.status === 'ready' && (loc.lesson.notesDoc?.length ?? 0) > 0
  useDocumentTitle(loc ? `${variant === 'blank' ? 'Notes (blank)' : 'Notes (filled in)'}: ${loc.lesson.title}` : 'Lesson notes')
  useLightPaper()

  return (
    <PrintFrame notes>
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
          <PaperSheet notes className="px-5 py-7 sm:px-12 sm:py-12">
            <NotesSheet loc={loc} variant={variant} />
            <footer className="mt-12 border-t border-line pt-3 text-xs text-muted">
              <p>
                L{lessonNumber(loc.unit, loc.lesson)} {loc.lesson.title} · {variant === 'blank' ? 'Notes (blank)' : 'Notes (filled in)'} · {SITE_NAME} · Free
                notes, written from the lesson video ·{' '}
                <span className="break-all">{typeof window !== 'undefined' ? `${window.location.origin}${lessonPath(loc.lesson.id)}` : lessonPath(loc.lesson.id)}</span>
              </p>
            </footer>
          </PaperSheet>
        </>
      ) : (
        <main className="mx-auto max-w-2xl px-4 py-16">
          <EmptyState level={1}
            icon={<ClockIcon size={22} />}
            title={loc ? `Notes for “${loc.lesson.title}” are coming soon` : 'We couldn’t find that lesson'}
            actions={
              loc ? (
                <Button to={lessonPath(loc.lesson.id)} variant="primary">
                  Go to the lesson
                </Button>
              ) : (
                <Button to={paths.units()} variant="primary">
                  All units
                </Button>
              )
            }
          >
            {!loc
              ? 'The link may be old or mistyped. You can find every lesson through the Units page.'
              : loc.lesson.status !== 'ready'
                ? 'Video coming soon. The written notes for a lesson are made from its video, so they appear once it is recorded.'
                : 'The written notes for this lesson are on their way. Its video and practice are ready now.'}
          </EmptyState>
        </main>
      )}
    </PrintFrame>
  )
}
