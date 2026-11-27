import { useEffect, useMemo, useState } from 'react'
import { courseIdFromKey } from '../content'
import { useParams } from 'react-router-dom'
import { getCourse, getSkill } from '../content/index'
import type { Course } from '../content/types'
import type { ProblemRef } from '../engine/api'
import {
  buildMasteryChallenge,
  CHALLENGE_MIN_FAMILIAR,
  CHALLENGE_MIN_PROFICIENT,
  challengeAvailability,
  challengeEstimateMinutes,
  challengeSkills,
} from '../engine/assessments'
import { getProgress, useProgress } from '../lib/progress/store'
import { challengeStatus, levelChanges, summarizeLevelChanges } from '../lib/progress/selectors'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { paths } from '../components/course/courseHelpers'
import { Container } from '../components/layout/Container'
import { AssessmentIntro } from '../components/assessment/AssessmentIntro'
import { StateScreen } from '../components/assessment/introParts'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { BookIcon, ClockIcon, LockIcon } from '../components/ui/Icon'

/**
 * /challenge/:courseId — mastery challenge: 6 questions on 3 skills you've
 * already practiced (2 each), instant feedback, scored on the first try. Both
 * right on a skill moves it up a level (up to Mastered); both wrong moves it
 * down. Unlocks at 3 skills Familiar and 1 Proficient; one per 12 hours.
 */
export default function ChallengePage() {
  const { courseId: courseParam = '' } = useParams()
  const courseId = courseIdFromKey(courseParam)
  const course = getCourse(courseId)
  useDocumentTitle('Mastery challenge')

  // focus mode, on the site's grid (its left edge under the logo), no scroll effects
  return (
    <Container className="pb-[calc(3rem+4vw)]">
      {course ? (
        <ChallengeScreen key={course.id} course={course} />
      ) : (
        <StateScreen
          level={1}
          icon={<BookIcon size={22} />}
          title="We couldn’t find that course"
          actions={
            <Button to={paths.units()} variant="primary">
              All units
            </Button>
          }
        >
          The link may be old or mistyped.
        </StateScreen>
      )}
    </Container>
  )
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

function hoursUntil(ts: number, now: number): string {
  const h = Math.max(1, Math.ceil((ts - now) / 3_600_000))
  return h === 1 ? 'about an hour' : `about ${h} hours`
}

function ChallengeScreen({ course }: { course: Course }) {
  const progress = useProgress()
  const [run, setRun] = useState<{ refs: ProblemRef[] } | null>(null)
  const [now] = useState(() => Date.now())
  const scope = useMemo(() => ({ kind: 'course' as const, id: course.id }), [course.id])
  useEffect(() => warmUp(), [])

  if (run) {
    return (
      <>
        <h1 className="sr-only">Mastery challenge</h1>
        <PracticeRunner mode="challenge" scope={scope} refs={run.refs} lessonId={null} focusOnStart />
      </>
    )
  }

  const av = challengeAvailability(progress, course, now)
  const back = (
    <Button to={paths.course(course)} variant="secondary">
      {course.code || course.title} lessons
    </Button>
  )

  if (!av.meetsSkillRule) {
    return (
      <StateScreen
        level={1}
        icon={<LockIcon size={22} />}
        title="Mastery challenge is locked"
        actions={
          <>
            <Button to={paths.course(course)} variant="primary">
              Keep practicing
            </Button>
          </>
        }
      >
        Unlocks when {CHALLENGE_MIN_FAMILIAR} skills are Familiar and {CHALLENGE_MIN_PROFICIENT} is Proficient. You have {plural(av.familiarOrHigher, 'skill')}{' '}
        Familiar or higher and {av.proficientOrHigher} Proficient or higher. Practice sets and unit tests raise your levels.
      </StateScreen>
    )
  }

  if (av.cooldownEndsAt !== null) {
    const last = challengeStatus(progress, course, now).lastSessionId
    const sum = last ? summarizeLevelChanges(levelChanges(progress, last)) : null
    const parts = sum
      ? [sum.up ? `${plural(sum.up, 'skill')} up` : '', sum.down ? `${plural(sum.down, 'skill')} down` : '', sum.same ? `${sum.same} the same` : ''].filter(Boolean)
      : []
    return (
      <StateScreen level={1} icon={<ClockIcon size={22} />} title={parts.length ? `Done today: ${parts.join(', ')}.` : 'Done for now'} actions={back}>
        You’ve done a mastery challenge in the last 12 hours. The next one opens in {hoursUntil(av.cooldownEndsAt, now)}. Spacing them out is what makes them
        work.
      </StateScreen>
    )
  }

  const skills = challengeSkills(progress, course, now)
  const preview = buildMasteryChallenge(progress, course, { now })
  // the same average-based estimate as the challenge card and Up next
  const minutes = Math.max(1, Math.round(challengeEstimateMinutes(progress, course, now)))
  const start = () => {
    const refs = buildMasteryChallenge(getProgress(), course, { now: Date.now() })
    if (refs.length > 0) setRun({ refs })
  }

  return (
    <AssessmentIntro
      back={{ to: paths.course(course), label: course.title }}
      eyebrow={`${course.code ? `${course.code} · ` : ''}Mastery challenge`}
      title="Mastery challenge"
      lead="6 questions on 3 skills you’ve already practiced. Get both right on a skill to move it up a level."
      questions={preview.length}
      minutes={null}
      aboutMinutes={minutes}
      coverage={{
        heading: 'Skills in this challenge',
        lessons: skills.map((id) => ({ id, title: getSkill(id)?.title ?? id })),
      }}
      rules={[
        'Instant feedback after each question. Your first answer is the one that counts.',
        'Both right on a skill: up one level, as far as Mastered. Both wrong: down one level. One of each: no change.',
        'One challenge every 12 hours.',
      ]}
      startLabel="Start challenge"
      onStart={start}
    />
  )
}
