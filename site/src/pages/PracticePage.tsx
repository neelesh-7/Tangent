import { useEffect, useMemo, useState } from 'react'
import { lessonIdFromKey, skillIdFromKey } from '../content'
import { useParams, useSearchParams } from 'react-router-dom'
import { buildPracticeSet, type ProblemRef } from '../engine/api'
import { buildSkillPractice } from '../engine/assessments'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Container } from '../components/layout/Container'
import { BackLink, IntroNotice } from '../components/assessment/introParts'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'

/**
 * /practice/:lessonId — the lesson's practice set, straight onto question 1 (no start screen:
 * owner, Nov 27). One problem at a time with instant feedback.
 * /practice/:lessonId?skill=<skillId> — 4-question skill practice, also straight onto question 1.
 * The header stays compact: the link back to the lesson (its title) over the runner's own
 * "Question 1 of 9" row. Focus mode (no tab bar on phones, no scroll effects): the page sits on
 * the site's grid, its left edge under the logo.
 */
export default function PracticePage() {
  const { lessonId: lessonParam = '' } = useParams()
  const [params] = useSearchParams()
  const lessonId = lessonIdFromKey(lessonParam)
  const loc = getLesson(lessonId)
  const skillKeyParam = params.get('skill')
  const skillParam = skillKeyParam ? skillIdFromKey(lessonId, skillKeyParam) : null
  // skill practice only for a skill that belongs to this (ready) lesson
  const skillId = skillParam && loc?.lesson.skills.includes(skillParam) && getSkill(skillParam) ? skillParam : null
  const skillTitle = skillId ? getSkill(skillId)?.title : undefined
  useDocumentTitle(loc ? (skillTitle ? `Practice: ${skillTitle}` : `Practice: ${loc.lesson.title}`) : 'Practice')
  const ready = Boolean(loc && loc.lesson.status === 'ready')

  return (
    <Container className="pb-[calc(3rem+4vw)]">
      {loc ? (
        <BackLink to={lessonPath(loc.lesson.id)} className="mt-4">
          {loc.lesson.title}
        </BackLink>
      ) : null}
      {loc && ready && skillId ? (
        <SkillPracticeScreen key={`${loc.lesson.id}|${skillId}`} skillId={skillId} lessonId={loc.lesson.id} />
      ) : loc && ready && loc.lesson.practice?.items.length ? (
        <PracticeScreen key={loc.lesson.id} loc={loc} unknownSkill={Boolean(skillParam) && !skillId} />
      ) : (
        <LessonUnavailable loc={loc} what="practice" />
      )}
    </Container>
  )
}

/** A new set each time: `id` remounts the runner ("Practice again"), so question 1 takes focus at the top again. */
interface Run {
  id: number
  refs: ProblemRef[]
}

/** 4 questions on one skill (difficulties 1, 2, 2, 3), straight onto question 1. */
function SkillPracticeScreen({ skillId, lessonId }: { skillId: string; lessonId: string }) {
  const [run, setRun] = useState<Run>(() => ({ id: 1, refs: buildSkillPractice(skillId) }))
  const scope = useMemo(() => ({ kind: 'skill' as const, id: skillId }), [skillId])
  useEffect(() => warmUp(), [])
  const title = getSkill(skillId)?.title ?? 'Skill practice'
  return (
    <>
      {/* the compact header: which skill, and the rule for levelling up, in body text so it stays
          below the runner's own "Question 1 of 4" */}
      <div className="mt-3 max-w-[48rem]">
        <h1 className="text-body font-medium text-ink">{title}</h1>
        <p className="max-w-[62ch] text-body text-muted">Skill practice · 4 questions. Get 3 right to level up, 4 for Proficient.</p>
      </div>
      <PracticeRunner
        key={run.id}
        mode="practice"
        refs={run.refs}
        lessonId={lessonId}
        scope={scope}
        onRestart={() => setRun((prev) => ({ id: prev.id + 1, refs: buildSkillPractice(skillId) }))}
        opensOnQuestion
        focusOnStart={run.id > 1}
      />
    </>
  )
}

/** The lesson's practice set, straight onto question 1. Exported for the dev harness. */
export function PracticeScreen({ loc, unknownSkill = false }: { loc: LessonLocation; unknownSkill?: boolean }) {
  const { lesson } = loc
  const [run, setRun] = useState<Run>(() => ({ id: 1, refs: buildPracticeSet(lesson) }))

  // Warm the answer checker and the math keyboard while the learner reads question 1.
  useEffect(() => warmUp(), [])

  const restart = () => setRun((prev) => ({ id: prev.id + 1, refs: buildPracticeSet(lesson) }))

  return (
    <>
      {unknownSkill ? <IntroNotice className="mt-4">That skill isn’t part of this lesson, so here’s the lesson’s full practice set.</IntroNotice> : null}
      {/* the visible title is the link back to the lesson above */}
      <h1 className="sr-only">Practice: {lesson.title}</h1>
      <PracticeRunner key={run.id} mode="practice" refs={run.refs} lessonId={lesson.id} onRestart={restart} opensOnQuestion focusOnStart={run.id > 1} />
    </>
  )
}
