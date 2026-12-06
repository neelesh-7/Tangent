import { useEffect } from 'react'
import { lessonIdFromKey } from '../content'
import { useParams, useSearchParams } from 'react-router-dom'
import { getLesson, lessonPath, type LessonLocation } from '../content/index'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { defaultSetNumber, parseSeed } from '../components/lesson/sheetSeed'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { PaperSheet, PrintFrame } from '../components/print/PaperSheet'
import { worksheetHref } from '../components/print/printPaths'
import { PrintToolbar } from '../components/print/PrintToolbar'
import { useLightPaper } from '../components/print/useLightPaper'
import { WorksheetSheet, type WorksheetVariant } from '../components/print/WorksheetSheet'
import { Button } from '../components/ui/Button'
import { RotateIcon } from '../components/ui/Icon'
import { randomSeed } from '../engine/api'
import { paths } from '../components/course/courseHelpers'
import { useSlugRedirect } from './slugRedirect'
import '../components/problem/worksheet.css'
import '../components/print/print.css'

/**
 * /worksheet/:lessonId?seed=…&v=solutions — the lesson's printable worksheet,
 * or its solutions (no app chrome). Without a seed it uses the lesson's fixed
 * set, so "Worksheet" and "Worksheet solutions" opened from the lesson page
 * always match. `?key=1` (older links) opens the solutions. An old link with the lesson's id moves
 * to the slug address (useSlugRedirect) before the sheet keeps its seed in the address.
 */
export default function WorksheetPage() {
  const { lessonId: lessonParam = '' } = useParams()
  const lessonId = lessonIdFromKey(lessonParam)
  const [params] = useSearchParams()
  const loc = getLesson(lessonId)
  const solutions = params.get('v') === 'solutions' || params.get('key') === '1'
  useDocumentTitle(loc ? `${solutions ? 'Worksheet solutions' : 'Worksheet'}: ${loc.lesson.title}` : 'Worksheet')
  useLightPaper()
  const redirect = useSlugRedirect(loc ? paths.worksheet(loc.lesson.id) : undefined)
  if (redirect) return redirect

  const ready = loc && loc.lesson.status === 'ready' && loc.lesson.practice?.items.length
  return (
    <PrintFrame>
      {ready ? (
        <Worksheet key={loc.lesson.id} loc={loc} />
      ) : (
        <main className="mx-auto max-w-2xl px-4 py-16">
          <LessonUnavailable loc={loc} what="worksheet" />
        </main>
      )}
    </PrintFrame>
  )
}

/** The printable sheet for one lesson, with its toolbar. Exported for the dev harness. */
export function Worksheet({ loc }: { loc: LessonLocation }) {
  const { lesson } = loc
  const [params, setParams] = useSearchParams()
  const seed = parseSeed(params.get('seed')) ?? defaultSetNumber(lesson.id)
  const variant: WorksheetVariant = params.get('v') === 'solutions' || params.get('key') === '1' ? 'solutions' : 'questions'

  // Keep the seed in the URL so this exact sheet can be reprinted later.
  useEffect(() => {
    if (params.get('seed') === String(seed)) return
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('seed', String(seed))
        return next
      },
      { replace: true },
    )
  }, [params, seed, setParams])

  return (
    <>
      <PrintToolbar
        backTo={lessonPath(lesson.id)}
        backLabel="Back to lesson"
        choicesLabel="Worksheet or solutions"
        choices={[
          { label: 'Worksheet', to: worksheetHref(lesson.id, { seed }), current: variant === 'questions' },
          { label: 'Solutions', to: worksheetHref(lesson.id, { seed, solutions: true }), current: variant === 'solutions' },
        ]}
        extra={
          <Button
            variant="ghost"
            size="sm"
            leading={<RotateIcon size={16} />}
            onClick={() =>
              setParams((prev) => {
                const next = new URLSearchParams(prev)
                next.set('seed', String(randomSeed()))
                return next
              })
            }
          >
            New questions
          </Button>
        }
      />
      <PaperSheet className="px-6 py-8 sm:px-12 sm:py-12">
        <WorksheetSheet loc={loc} seed={seed} variant={variant} />
      </PaperSheet>
    </>
  )
}
