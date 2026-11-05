import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { buildPracticeSet, type ProblemRef } from '../engine/api'
import { buildSkillPractice } from '../engine/assessments'
import { getLesson, getSkill, type LessonLocation } from '../content/index'
import { numberedTitle } from '../components/course/courseHelpers'
import { Breadcrumb } from '../components/layout/Breadcrumb'
import { LESSONS_CRUMB, lessonCrumb } from '../components/layout/crumbs'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'

/**
 * /practice/:lessonId — straight into the lesson's practice: one question at a time, instant
 * feedback, a hint and one more try when you miss.
 * /practice/:lessonId?skill=<skillId> — 4 questions on one skill of the lesson (old links).
 */
export default function PracticePage() {
  const { lessonId = '' } = useParams()
  const [params] = useSearchParams()
  const loc = getLesson(lessonId)
  const skillParam = params.get('skill')
  // skill practice only for a skill that belongs to this lesson
  const skillId = skillParam && loc?.lesson.skills.includes(skillParam) && getSkill(skillParam) ? skillParam : null
  useDocumentTitle(loc ? `Practice: ${numberedTitle(loc.lesson)}` : 'Practice')
  const ready = Boolean(loc && loc.lesson.status === 'ready')

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      {loc ? <Breadcrumb items={[LESSONS_CRUMB, lessonCrumb(loc.lesson), { label: 'Practice' }]} className="mb-3" /> : null}
      {loc && ready && skillId ? (
        <SkillPracticeScreen key={`${loc.lesson.id}|${skillId}`} loc={loc} skillId={skillId} />
      ) : loc && ready && loc.lesson.practice?.items.length ? (
        <PracticeScreen key={loc.lesson.id} loc={loc} />
      ) : (
        <LessonUnavailable loc={loc} what="practice" />
      )}
    </div>
  )
}

/** 4 questions on one skill (difficulties 1, 2, 2, 3), straight into the runner. */
function SkillPracticeScreen({ loc, skillId }: { loc: LessonLocation; skillId: string }) {
  const [run, setRun] = useState<{ id: number; refs: ProblemRef[] }>(() => ({ id: 1, refs: buildSkillPractice(skillId) }))
  const scope = useMemo(() => ({ kind: 'skill' as const, id: skillId }), [skillId])
  useEffect(() => warmUp(), [])
  const title = getSkill(skillId)?.title ?? 'Skill practice'
  return (
    <>
      <h1 className="mb-4 text-xl font-bold leading-tight text-ink sm:text-2xl">{title}</h1>
      <PracticeRunner
        key={run.id}
        mode="practice"
        refs={run.refs}
        lessonId={loc.lesson.id}
        scope={scope}
        onRestart={() => setRun((prev) => ({ id: prev.id + 1, refs: buildSkillPractice(skillId) }))}
        focusOnStart={run.id > 1}
      />
    </>
  )
}

/** The lesson's practice set, starting at question 1. */
function PracticeScreen({ loc }: { loc: LessonLocation }) {
  const { lesson } = loc
  const [run, setRun] = useState<{ id: number; refs: ProblemRef[] }>(() => ({ id: 1, refs: buildPracticeSet(lesson) }))
  // Warm the answer checker and the math keyboard straight away.
  useEffect(() => warmUp(), [])
  const restart = () => setRun((prev) => ({ id: prev.id + 1, refs: buildPracticeSet(lesson) }))
  return (
    <>
      {/* the breadcrumb above already reads "Lessons › 2. The Power Rule › Practice" */}
      <h1 className="sr-only">Practice: {lesson.title}</h1>
      <PracticeRunner key={run.id} mode="practice" refs={run.refs} lessonId={lesson.id} onRestart={restart} focusOnStart={run.id > 1} />
    </>
  )
}
