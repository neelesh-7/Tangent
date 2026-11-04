import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { buildReviewSet, type ProblemRef } from '../engine/api'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { getProgress } from '../lib/progress/store'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { MathText } from '../components/math/MathText'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { generateEntries } from '../components/problem/problemSet'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ArrowLeftIcon, SparkleIcon, TargetIcon } from '../components/ui/Icon'

/** /review (optional ?lessonId=) — a personalised set built from the learner's own mistakes. */
export default function ReviewPage() {
  const [params] = useSearchParams()
  const lessonId = params.get('lessonId') || undefined
  const loc = lessonId ? getLesson(lessonId) : undefined
  useDocumentTitle(loc ? `Review: ${loc.lesson.title}` : 'Review your mistakes')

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
      {/* a new ?lessonId= means a different set */}
      <ReviewScreen key={lessonId ?? 'all'} lessonId={loc ? loc.lesson.id : undefined} loc={loc} />
    </div>
  )
}

interface ReviewRun {
  id: number
  refs: ProblemRef[]
}

function buildRun(lessonId: string | undefined, id: number): ReviewRun {
  // Built from a snapshot, ONCE per run: answering questions mustn't reshuffle the set mid-way.
  return { id, refs: buildReviewSet(getProgress(), { lessonId }) }
}

function ReviewScreen({ lessonId, loc }: { lessonId: string | undefined; loc: LessonLocation | undefined }) {
  const [run, setRun] = useState<ReviewRun>(() => buildRun(lessonId, 1))
  const [started, setStarted] = useState(false)
  useEffect(() => warmUp(), [])

  const { targets, skills } = useMemo(() => describeSet(run.refs), [run.refs])
  const restart = () => setRun((prev) => buildRun(lessonId, prev.id + 1))

  if (run.refs.length === 0) {
    const cleared = run.id > 1
    return (
      <EmptyState
        icon={<TargetIcon size={22} />}
        title={cleared ? 'You’re all caught up' : loc ? 'Nothing to review in this lesson yet' : 'Nothing to review yet'}
        actions={
          loc ? (
            <>
              <Button to={`/practice/${encodeURIComponent(loc.lesson.id)}`}>Practise this lesson</Button>
              <Button to={lessonPath(loc.lesson.id)} variant="secondary">
                Back to lesson
              </Button>
            </>
          ) : (
            <Button to="/courses">Browse courses</Button>
          )
        }
      >
        {cleared
          ? 'You fixed every mistake on your list. Keep it that way with a practice set or the quiz.'
          : 'Your review set is built from your own mistakes — every learner gets a different one. Do some practice or take a quiz, and the questions you miss will show up here with fresh numbers.'}
      </EmptyState>
    )
  }

  if (started) {
    return (
      <>
        <h1 className="sr-only">Review your mistakes</h1>
        <PracticeRunner key={run.id} mode="review" refs={run.refs} lessonId={lessonId ?? null} onRestart={restart} />
      </>
    )
  }

  return (
    <Card padding="lg" className="animate-rise motion-reduce:animate-none">
      <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.08em] text-accent-ink">
        <TargetIcon size={16} />
        Personalised review
      </p>
      <h1 className="mt-2 text-[1.75rem] leading-[1.15] font-extrabold text-ink sm:text-4xl">
        {loc ? `Your mistakes in ${loc.lesson.title}` : 'Practise your mistakes'}
      </h1>
      <p className="mt-4 max-w-prose text-[1.05rem] leading-relaxed text-muted">
        This set of {run.refs.length} question{run.refs.length === 1 ? '' : 's'} was built from <em>your</em> answers — same skills, fresh
        numbers, aimed at the exact mistakes you made. Get one right and that mistake comes off your list.
      </p>

      {targets.length ? (
        <div className="mt-6">
          <h2 className="font-sans text-sm font-bold text-ink">Mistakes we’re targeting</h2>
          <ul role="list" className="mt-2.5 space-y-2">
            {targets.map((t) => (
              <li key={t.key} className="flex gap-3 rounded-xl border-l-4 border-accent-500 bg-accent-soft/60 px-4 py-2.5 text-[0.98rem] text-ink">
                <span className="min-w-0 flex-1">
                  <MathText source={t.label} />
                  {t.skillTitle ? <span className="block text-sm text-muted">{t.skillTitle}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {skills.length ? (
        <div className="mt-6">
          <h2 className="font-sans text-sm font-bold text-ink">{targets.length ? 'Skills in this set' : 'Skills that need another look'}</h2>
          <ul role="list" className="mt-2 flex flex-wrap gap-2">
            {skills.map((s) => (
              <li key={s} className="rounded-full border border-line bg-surface px-3 py-1 text-sm text-muted">
                {s}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-8">
        <Button size="lg" onClick={() => setStarted(true)} leading={<SparkleIcon size={18} />}>
          Start review
        </Button>
      </div>
    </Card>
  )
}

/** Labels of the targeted misconceptions (from the generated problems) and the skills involved. */
function describeSet(refs: ProblemRef[]): { targets: { key: string; label: string; skillTitle?: string }[]; skills: string[] } {
  const { entries } = generateEntries(refs)
  const seen = new Set<string>()
  const targets: { key: string; label: string; skillTitle?: string }[] = []
  for (const { ref, problem } of entries) {
    const id = ref.targetMisconception
    if (!id) continue
    const key = `${ref.skillId}:${id}`
    if (seen.has(key)) continue
    seen.add(key)
    const m = problem.parts.flatMap((p) => p.misconceptions).find((x) => x.id === id)
    if (m) targets.push({ key, label: m.label, skillTitle: getSkill(ref.skillId)?.title })
  }
  const skills = [...new Set(refs.map((r) => getSkill(r.skillId)?.title).filter((t): t is string => Boolean(t)))]
  return { targets, skills }
}
