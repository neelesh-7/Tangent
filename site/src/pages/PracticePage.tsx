import { useEffect, useState } from 'react'
import { lessonIdFromKey } from '../content'
import { useParams } from 'react-router-dom'
import { buildPracticeSet, type ProblemRef } from '../engine/api'
import { getLesson, lessonPath, type LessonLocation } from '../content/index'
import { paths } from '../components/course/courseHelpers'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Container } from '../components/layout/Container'
import { BackLink } from '../components/assessment/introParts'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { useSlugRedirect } from './slugRedirect'

/**
 * /practice/:lessonId — the lesson's practice set, straight onto question 1 (no start screen:
 * owner, Nov 27). One problem at a time with instant feedback. Old links with a query (such as
 * ?skill=…) open the same full set: the query is ignored. Opening the page doesn't start the set;
 * the first checked answer does (PracticeRunner's opensOnQuestion).
 * The header stays compact: the link back to the lesson (its title) over the runner's own
 * "Question 1 of 9" row. Focus mode (no tab bar on phones, no scroll effects): the page sits on
 * the site's grid, its left edge under the logo. An old link with the lesson's id (or a skill's full
 * id in ?skill=) moves to the slug address (useSlugRedirect).
 */
export default function PracticePage() {
  const { lessonId: lessonParam = '' } = useParams()
  const lessonId = lessonIdFromKey(lessonParam)
  const loc = getLesson(lessonId)
  useDocumentTitle(loc ? `Practice: ${loc.lesson.title}` : 'Practice')
  const redirect = useSlugRedirect(loc ? paths.practice(loc.lesson.id) : undefined, { skill: 'skill' })
  if (redirect) return redirect
  const ready = Boolean(loc && loc.lesson.status === 'ready')

  return (
    <Container className="pb-[calc(3rem+4vw)]">
      {loc ? (
        <BackLink to={lessonPath(loc.lesson.id)} className="mt-4">
          {loc.lesson.title}
        </BackLink>
      ) : null}
      {loc && ready && loc.lesson.practice?.items.length ? <PracticeScreen key={loc.lesson.id} loc={loc} /> : <LessonUnavailable loc={loc} what="practice" />}
    </Container>
  )
}

/** A new set each time: `id` remounts the runner ("Practice again"), so question 1 takes focus at the top again. */
interface Run {
  id: number
  refs: ProblemRef[]
}

/** The lesson's practice set, straight onto question 1. Exported for the dev harness. */
export function PracticeScreen({ loc }: { loc: LessonLocation }) {
  const { lesson } = loc
  const [run, setRun] = useState<Run>(() => ({ id: 1, refs: buildPracticeSet(lesson) }))

  // Warm the answer checker and the math keyboard while the learner reads question 1.
  useEffect(() => warmUp(), [])

  const restart = () => setRun((prev) => ({ id: prev.id + 1, refs: buildPracticeSet(lesson) }))

  return (
    <>
      {/* the visible title is the link back to the lesson above */}
      <h1 className="sr-only">Practice: {lesson.title}</h1>
      <PracticeRunner key={run.id} mode="practice" refs={run.refs} lessonId={lesson.id} onRestart={restart} opensOnQuestion focusOnStart={run.id > 1} />
    </>
  )
}
