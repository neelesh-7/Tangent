import { useEffect, useMemo, useState } from 'react'
import { lessonIdFromKey, skillIdFromKey } from '../content'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { buildPracticeSet, type ProblemRef } from '../engine/api'
import { buildSkillPractice } from '../engine/assessments'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { paths } from '../components/course/courseHelpers'
import { worksheetHref } from '../components/print/printPaths'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ArrowLeftIcon, CheckIcon, ClockIcon, InfoIcon, ListIcon, PrinterIcon, SparkleIcon, StopwatchIcon } from '../components/ui/Icon'

/**
 * /practice/:lessonId — intro panel, then one problem at a time with instant feedback.
 * /practice/:lessonId?skill=<skillId> — 4-question skill practice, starts straight away.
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
    <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
      {loc ? (
        <Link
          to={lessonPath(loc.lesson.id)}
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeftIcon size={16} />
          {loc.lesson.title}
        </Link>
      ) : null}
      {loc && ready && skillId ? (
        <SkillPracticeScreen key={`${loc.lesson.id}|${skillId}`} loc={loc} skillId={skillId} />
      ) : loc && ready && loc.lesson.practice?.items.length ? (
        <PracticeScreen key={loc.lesson.id} loc={loc} unknownSkill={Boolean(skillParam) && !skillId} />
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
      <div className="mb-5">
        <p className="text-sm font-bold uppercase tracking-[0.08em] text-brand-ink">Skill practice · {loc.lesson.title}</p>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight text-ink sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-[0.98rem] text-muted">4 questions, easy to hard. Get 3 right to level up, 4 for Proficient.</p>
      </div>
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
      {unknownSkill ? (
        <p role="status" className="mb-4 flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-[0.98rem] text-ink">
          <InfoIcon size={20} className="shrink-0 text-brand-ink" />
          That skill isn’t part of this lesson, so here’s the lesson’s full practice set.
        </p>
      ) : null}
      <Card padding="lg" className="animate-rise motion-reduce:animate-none">
        <p className="text-sm font-bold uppercase tracking-[0.08em] text-brand-ink">
          Practice · {course.code ? `${course.code} ` : ''}Unit {unit.number}
        </p>
        <h1 className="mt-2 text-[1.75rem] leading-[1.15] font-extrabold text-ink sm:text-4xl">{lesson.title}</h1>

        <ul role="list" className="mt-6 grid gap-3 text-[1.02rem] text-ink sm:grid-cols-3">
          <li className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
            <ListIcon size={20} className="text-brand-ink" />
            <span>
              About <strong className="font-semibold">{count}</strong> questions
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
            <ClockIcon size={20} className="text-brand-ink" />
            <span>
              About <strong className="font-semibold">{practice?.targetMinutes ?? 20} min</strong>
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
            <CheckIcon size={20} className="text-success" />
            <span>Instant feedback</span>
          </li>
        </ul>

        <p className="mt-6 max-w-prose text-[1.05rem] leading-relaxed text-muted">
          Questions start easy and get harder. If you miss one, you’ll see what most likely went wrong and get one more try. After that, or whenever
          you choose “Show me how”, you’ll see the full worked solution, solved the same way as in the video.
        </p>

        {skills.length ? (
          <div className="mt-5">
            <p className="text-sm font-semibold text-ink">Skills in this set</p>
            <p className="text-sm text-muted">Tap a skill for 4 quick questions on just that one.</p>
            <ul role="list" className="mt-2 flex flex-wrap gap-2">
              {skills.map((s) => (
                <li key={s.id}>
                  <Link
                    to={paths.skillPractice(lesson.id, s.id)}
                    className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3.5 text-sm text-muted hover:border-brand-400 hover:text-ink"
                  >
                    {s.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button size="lg" onClick={start} leading={<SparkleIcon size={18} />}>
            Start practice
          </Button>
          <Button to={paths.unitTest(unit.id)} variant="secondary" size="lg" leading={<StopwatchIcon size={18} />}>
            Unit {unit.number} test
          </Button>
          <Button
            href={worksheetHref(lesson.id)}
            target="_blank"
            rel="noopener"
            variant="ghost"
            size="lg"
            leading={<PrinterIcon size={18} />}
          >
            Printable worksheet
          </Button>
        </div>
      </Card>
    </>
  )
}
