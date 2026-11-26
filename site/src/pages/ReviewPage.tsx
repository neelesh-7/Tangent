import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { lessonIdFromKey } from '../content'
import { Link, useSearchParams } from 'react-router-dom'
import { buildReviewSet, type ReviewReason, type ReviewRef } from '../engine/api'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { getProgress } from '../lib/progress/store'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { paths } from '../components/course/courseHelpers'
import { MathText } from '../components/math/MathText'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { generateEntries } from '../components/problem/problemSet'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ArrowLeftIcon, RotateIcon, SparkleIcon, TargetIcon } from '../components/ui/Icon'

/**
 * /review (optional ?lessonId=) — a personalised set built from the learner's own mistakes, plus skills due for spaced review.
 * ?focus=due (the "Review due" card and chip) builds a spaced review of the due skills only.
 */
export default function ReviewPage() {
  const [params] = useSearchParams()
  const lessonParam = params.get('lessonId')
  const lessonId = lessonParam ? lessonIdFromKey(lessonParam) : undefined
  const focus = params.get('focus') === 'due' ? 'due' : undefined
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
  const [started, setStarted] = useState(false)
  useEffect(() => warmUp(), [])

  const groups = useMemo(() => describeSet(run.refs), [run.refs])
  // "New review set" after a due-only review: due skills were just reviewed, so go back to the full set
  const restart = () => setRun((prev) => buildRun(lessonId, prev.id + 1))

  if (run.refs.length === 0) {
    const cleared = run.id > 1
    return (
      <EmptyState
        level={1}
        icon={<TargetIcon size={22} />}
        title={cleared ? 'You’re all caught up' : loc ? 'Nothing to review in this lesson yet' : 'Nothing to review yet'}
        actions={
          loc ? (
            <>
              <Button to={paths.practice(loc.lesson.id)}>Practice this lesson</Button>
              <Button to={lessonPath(loc.lesson.id)} variant="secondary">
                Back to lesson
              </Button>
            </>
          ) : (
            <Button to={paths.units()}>All units</Button>
          )
        }
      >
        {cleared
          ? 'You fixed every mistake on your list and nothing is due for review. Keep it that way with a practice set or a unit test.'
          : 'Your review set is built from your own mistakes, so every learner gets a different one. Do some practice or a unit test, and the questions you miss will show up here with fresh numbers. Skills you’ve learned come back here too when they’re due for a quick review.'}
      </EmptyState>
    )
  }

  const { mistake, due, weak } = groups

  if (started) {
    return (
      <>
        <h1 className="sr-only">{mistake.count || weak.count ? 'Review your mistakes' : 'Spaced review'}</h1>
        <PracticeRunner key={run.id} mode="review" refs={run.refs} lessonId={lessonId ?? null} onRestart={restart} focusOnStart />
      </>
    )
  }

  const n = run.refs.length
  const dueOnly = due.count > 0 && mistake.count === 0 && weak.count === 0
  const title = dueOnly
    ? loc
      ? `Time to review ${loc.lesson.title}`
      : 'Time for a quick review'
    : loc
      ? `Your mistakes in ${loc.lesson.title}`
      : 'Practice your mistakes'

  return (
    <Card padding="lg" className="animate-rise motion-reduce:animate-none">
      <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.08em] text-accent-ink">
        <TargetIcon size={16} />
        Personalised review
      </p>
      <h1 className="mt-2 text-[1.75rem] leading-[1.15] font-extrabold text-ink sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-prose text-[1.05rem] leading-relaxed text-muted">
        This set of {n} question{n === 1 ? '' : 's'} was built from <em>your</em> answers: the same skills with new numbers.
        {mistake.count ? ' The first ones aim at the exact mistakes you made: get one right and that mistake comes off your list.' : ''}
        {due.count ? ` ${mistake.count || weak.count ? 'Then' : 'It’s'} a quick check on skills you got right a while ago, so they stick.` : ''}
      </p>

      {mistake.count || weak.count ? (
        <ReasonGroup reason="mistake" title={mistake.count ? 'From your mistakes' : 'Skills that need another look'} count={mistake.count + weak.count}>
          {mistake.targets.length ? (
            <ul role="list" className="mt-3 space-y-2">
              {mistake.targets.map((t) => (
                <li key={t.key} className="flex gap-3 rounded-xl border-l-4 border-accent-500 bg-accent-soft/60 px-4 py-2.5 text-[0.98rem] text-ink">
                  <span className="min-w-0 flex-1">
                    <MathText source={t.label} />
                    {t.skillTitle ? <span className="block text-sm text-muted">{t.skillTitle}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <SkillChips skills={[...mistake.skills, ...weak.skills]} />
        </ReasonGroup>
      ) : null}

      {due.count ? (
        <ReasonGroup reason="due" title="Due for review" count={due.count}>
          <p className="mt-1.5 text-[0.98rem] text-muted">You got these right before. Answering them again now, spaced out over days, is what makes them stick.</p>
          <SkillChips skills={due.skills} />
        </ReasonGroup>
      ) : null}

      <div className="mt-8">
        <Button size="lg" onClick={() => setStarted(true)} leading={<SparkleIcon size={18} />}>
          Start review
        </Button>
      </div>
    </Card>
  )
}

function ReasonGroup({ reason, title, count, children }: { reason: ReviewReason; title: string; count: number; children: ReactNode }) {
  const Icon = reason === 'due' ? RotateIcon : TargetIcon
  return (
    <section className="mt-6">
      <h2 className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-sans text-sm font-bold text-ink">
        <Icon size={16} className={reason === 'due' ? 'text-brand-ink' : 'text-accent-ink'} />
        {title}
        <span className="font-normal text-muted">
          · {count} question{count === 1 ? '' : 's'}
        </span>
      </h2>
      {children}
    </section>
  )
}

function SkillChips({ skills }: { skills: string[] }) {
  const unique = [...new Set(skills)]
  if (unique.length === 0) return null
  return (
    <ul role="list" className="mt-2.5 flex flex-wrap gap-2">
      {unique.map((s) => (
        <li key={s} className="rounded-full border border-line bg-surface px-3 py-1 text-sm text-muted">
          {s}
        </li>
      ))}
    </ul>
  )
}

interface ReasonSummary {
  count: number
  /** targeted misconceptions (labels from the generated problems) */
  targets: { key: string; label: string; skillTitle?: string }[]
  skills: string[]
}

/** Per reason: how many questions, the misconceptions targeted and the skills involved. */
function describeSet(refs: ReviewRef[]): Record<ReviewReason, ReasonSummary> {
  const out: Record<ReviewReason, ReasonSummary> = {
    mistake: { count: 0, targets: [], skills: [] },
    due: { count: 0, targets: [], skills: [] },
    weak: { count: 0, targets: [], skills: [] },
  }
  const { entries } = generateEntries(refs)
  const seen = new Set<string>()
  for (const { ref, problem } of entries) {
    const reason: ReviewReason = (ref as Partial<ReviewRef>).reason ?? 'mistake'
    const group = out[reason]
    group.count += 1
    const title = getSkill(ref.skillId)?.title
    if (title && !group.skills.includes(title)) group.skills.push(title)
    const id = ref.targetMisconception
    if (!id) continue
    const key = `${ref.skillId}:${id}`
    if (seen.has(key)) continue
    seen.add(key)
    const m = problem.parts.flatMap((p) => p.misconceptions).find((x) => x.id === id)
    if (m) group.targets.push({ key, label: m.label, skillTitle: title })
  }
  return out
}
