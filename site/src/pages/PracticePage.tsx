import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { buildPracticeSet, type ProblemRef } from '../engine/api'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ArrowLeftIcon, CheckIcon, ClockIcon, ListIcon, PrinterIcon, SparkleIcon } from '../components/ui/Icon'

/** /practice/:lessonId — intro panel, then one problem at a time with instant feedback. */
export default function PracticePage() {
  const { lessonId = '' } = useParams()
  const loc = getLesson(lessonId)
  useDocumentTitle(loc ? `Practice: ${loc.lesson.title}` : 'Practice')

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
      {loc && loc.lesson.status === 'ready' && loc.lesson.practice?.items.length ? (
        <PracticeScreen key={loc.lesson.id} loc={loc} />
      ) : (
        <LessonUnavailable loc={loc} what="practice" />
      )}
    </div>
  )
}

/** Intro + practice runner for one lesson. Exported for the dev harness. */
export function PracticeScreen({ loc }: { loc: LessonLocation }) {
  const { lesson, unit, course } = loc
  const [run, setRun] = useState<{ id: number; refs: ProblemRef[] } | null>(null)

  // Warm the answer checker and the math keyboard while the learner reads the intro.
  useEffect(() => warmUp(), [])

  const start = () => setRun((prev) => ({ id: (prev?.id ?? 0) + 1, refs: buildPracticeSet(lesson) }))

  if (run) {
    return (
      <>
        <h1 className="sr-only">Practice: {lesson.title}</h1>
        <PracticeRunner key={run.id} mode="practice" refs={run.refs} lessonId={lesson.id} onRestart={start} />
      </>
    )
  }

  const practice = lesson.practice
  const count = practice?.items.reduce((n, item) => n + item.count, 0) ?? 0
  const skillTitles = lesson.skills.map((id) => getSkill(id)?.title).filter((t): t is string => Boolean(t))

  return (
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
        You’ll see right away what you got wrong and why, with the full worked solution — done the same way as in the video.
        Questions start easy and build up. Stuck? Use a hint, or choose “Show me how”.
      </p>

      {skillTitles.length ? (
        <div className="mt-5">
          <p className="text-sm font-semibold text-ink">Skills in this set</p>
          <ul role="list" className="mt-2 flex flex-wrap gap-2">
            {skillTitles.map((t) => (
              <li key={t} className="rounded-full border border-line bg-surface px-3 py-1 text-sm text-muted">
                {t}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button size="lg" onClick={start} leading={<SparkleIcon size={18} />}>
          Start practice
        </Button>
        <Button
          href={`/worksheet/${encodeURIComponent(lesson.id)}`}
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
  )
}
