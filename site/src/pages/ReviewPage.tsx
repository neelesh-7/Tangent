import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { buildReviewSet, type ReviewRef } from '../engine/api'
import { getLesson, lessonPath, type LessonLocation } from '../content/index'
import { getProgress } from '../lib/progress/store'
import { Breadcrumb, type Crumb } from '../components/layout/Breadcrumb'
import { LESSONS_CRUMB, PROGRESS_CRUMB, lessonCrumb } from '../components/layout/crumbs'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { TargetIcon } from '../components/ui/Icon'

const TITLE = 'Practise my mistakes'

/**
 * /review — "Practise my mistakes": a set built from the learner's own wrong answers (same
 * skills, new numbers), straight into the runner. ?lessonId= narrows it to one lesson (from a
 * practice summary); ?focus=due reviews only the skills due for spaced review (old links).
 */
export default function ReviewPage() {
  const [params] = useSearchParams()
  const lessonId = params.get('lessonId') || undefined
  const focus = params.get('focus') === 'due' ? 'due' : undefined
  const loc = lessonId ? getLesson(lessonId) : undefined
  useDocumentTitle(TITLE)
  const trail: Crumb[] = loc ? [LESSONS_CRUMB, lessonCrumb(loc.lesson), { label: TITLE }] : [PROGRESS_CRUMB, { label: TITLE }]

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <Breadcrumb items={trail} className="mb-3" />
      {/* a new ?lessonId= means a different set */}
      <ReviewScreen key={`${lessonId ?? 'all'}|${focus ?? ''}`} lessonId={loc ? loc.lesson.id : undefined} loc={loc} focus={focus} />
    </div>
  )
}

interface ReviewRun {
  id: number
  refs: ReviewRef[]
}

function buildRun(lessonId: string | undefined, id: number, focus?: 'due'): ReviewRun {
  // Built from a snapshot, ONCE per run: answering questions mustn't reshuffle the set mid-way.
  return { id, refs: buildReviewSet(getProgress(), { lessonId, focus }) }
}

/** The review flow for one scope (a lesson, or everything). Exported for the dev harness. */
export function ReviewScreen({ lessonId, loc, focus }: { lessonId: string | undefined; loc: LessonLocation | undefined; focus?: 'due' }) {
  const [run, setRun] = useState<ReviewRun>(() => buildRun(lessonId, 1, focus))
  useEffect(() => warmUp(), [])
  const restart = () => setRun((prev) => buildRun(lessonId, prev.id + 1))

  if (run.refs.length === 0) {
    return (
      <EmptyState
        level={1}
        icon={<TargetIcon size={22} />}
        title={loc ? 'No mistakes to practise in this lesson' : 'No mistakes to practise yet'}
        actions={
          loc ? (
            <Button to={lessonPath(loc.lesson.id)}>Back to the lesson</Button>
          ) : (
            <Button to="/progress">Back to my progress</Button>
          )
        }
      />
    )
  }

  return (
    <>
      {/* the breadcrumb above already says where this is */}
      <h1 className="sr-only">{loc ? `${TITLE}: ${loc.lesson.title}` : TITLE}</h1>
      <PracticeRunner key={run.id} mode="review" refs={run.refs} lessonId={lessonId ?? null} onRestart={restart} focusOnStart={run.id > 1} />
    </>
  )
}
