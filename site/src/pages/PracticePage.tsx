import { useEffect, useMemo, useState } from 'react'
import { lessonIdFromKey, skillIdFromKey } from '../content'
import { useParams, useSearchParams } from 'react-router-dom'
import { buildPracticeSet, type ProblemRef } from '../engine/api'
import { buildSkillPractice } from '../engine/assessments'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Container } from '../components/layout/Container'
import { paths } from '../components/course/courseHelpers'
import { keepSeparator, keepTogether } from '../components/assessment/copy'
import { BackLink, IntroActions, IntroBlock, IntroFacts, IntroLinks, IntroNotice } from '../components/assessment/introParts'
import { worksheetHref } from '../components/print/printPaths'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { CheckIcon, PrinterIcon, SparkleIcon, StopwatchIcon } from '../components/ui/Icon'

/**
 * /practice/:lessonId — intro panel, then one problem at a time with instant feedback.
 * /practice/:lessonId?skill=<skillId> — 4-question skill practice, starts straight away.
 * Focus mode (no tab bar on phones, no scroll effects): the page sits on the site's grid, its
 * left edge under the logo.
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
  useDocumentTitle(loc ? (skillTitle ? `Practise: ${skillTitle}` : `Practice: ${loc.lesson.title}`) : 'Practice')
  const ready = Boolean(loc && loc.lesson.status === 'ready')

  return (
    <Container className="pb-[calc(3rem+4vw)]">
      {loc ? (
        <BackLink to={lessonPath(loc.lesson.id)} className="mt-4">
          {loc.lesson.title}
        </BackLink>
      ) : null}
      {loc && ready && skillId ? (
        <SkillPracticeScreen key={`${loc.lesson.id}|${skillId}`} loc={loc} skillId={skillId} />
      ) : loc && ready && loc.lesson.practice?.items.length ? (
        <PracticeScreen key={loc.lesson.id} loc={loc} unknownSkill={Boolean(skillParam) && !skillId} />
      ) : (
        <LessonUnavailable loc={loc} what="practice" />
      )}
    </Container>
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
      <PageHeader
        eyebrow={keepSeparator(`Skill practice · ${loc.lesson.title}`)}
        title={title}
        description="4 questions, easy to hard. Get 3 right to level up, 4 for Proficient."
        reveal={false}
      />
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

/** Intro + practice runner for one lesson. Exported for the dev harness. */
export function PracticeScreen({ loc, unknownSkill = false }: { loc: LessonLocation; unknownSkill?: boolean }) {
  const { lesson, unit, course } = loc
  const [run, setRun] = useState<{ id: number; refs: ProblemRef[] } | null>(null)

  // Warm the answer checker and the math keyboard while the learner reads the intro.
  useEffect(() => warmUp(), [])

  const start = () => setRun((prev) => ({ id: (prev?.id ?? 0) + 1, refs: buildPracticeSet(lesson) }))

  if (run) {
    return (
      <>
        <h1 className="sr-only">Practice: {lesson.title}</h1>
        <PracticeRunner key={run.id} mode="practice" refs={run.refs} lessonId={lesson.id} onRestart={start} focusOnStart />
      </>
    )
  }

  const practice = lesson.practice
  const count = practice?.items.reduce((n, item) => n + item.count, 0) ?? 0
  const skills = lesson.skills.flatMap((id) => {
    const s = getSkill(id)
    return s ? [{ id, title: s.title }] : []
  })

  return (
    <>
      {unknownSkill ? <IntroNotice className="mt-4">That skill isn’t part of this lesson, so here’s the lesson’s full practice set.</IntroNotice> : null}
      <PageHeader
        eyebrow={keepSeparator(`Practice · ${course.code ? `${course.code} ` : ''}Unit ${unit.number}`)}
        title={lesson.title}
        description="Questions start easy and get harder. If you miss one, you’ll see what most likely went wrong and get one more try. After that, or whenever you choose “Show me how”, you’ll see the full worked solution, solved the same way as in the video."
        reveal={false}
      />

      <IntroFacts
        label="This practice set at a glance"
        facts={[
          { key: 'q', label: `About ${count}`, title: 'Questions' },
          { key: 't', label: keepTogether(`About ${practice?.targetMinutes ?? 20} min`), title: 'Time' },
          { key: 'f', label: <CheckIcon size={24} className="size-[max(1.125rem,0.8em)]" />, title: 'Instant feedback' },
        ]}
      />

      {skills.length ? (
        <IntroBlock heading="Skills in this set" lead="Tap a skill for 4 quick questions on just that one.">
          <IntroLinks items={skills.map((s) => ({ key: s.id, title: s.title, href: paths.skillPractice(lesson.id, s.id) }))} />
        </IntroBlock>
      ) : null}

      <IntroActions>
        <Button size="lg" onClick={start} leading={<SparkleIcon size={18} />}>
          Start practice
        </Button>
        <Button to={paths.unitTest(unit.id)} variant="secondary" size="lg" leading={<StopwatchIcon size={18} />}>
          Unit {unit.number} test
        </Button>
        <Button href={worksheetHref(lesson.id)} target="_blank" rel="noopener" variant="ghost" size="lg" leading={<PrinterIcon size={18} />}>
          Printable worksheet
        </Button>
      </IntroActions>
    </>
  )
}
