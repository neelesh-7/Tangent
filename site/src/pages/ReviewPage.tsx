import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { lessonIdFromKey } from '../content'
import { useSearchParams } from 'react-router-dom'
import { buildReviewSet, type ReviewReason, type ReviewRef } from '../engine/api'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { getProgress } from '../lib/progress/store'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Container } from '../components/layout/Container'
import { paths } from '../components/course/courseHelpers'
import { BackLink, IntroActions, IntroBlock, StateScreen } from '../components/assessment/introParts'
import { MathText } from '../components/math/MathText'
import { numberedLessonTitle } from '../components/progress/names'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { generateEntries } from '../components/problem/problemSet'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { RotateIcon, SparkleIcon, TargetIcon } from '../components/ui/Icon'

/**
 * /review (optional ?lessonId=): a personalized set built from the learner's own mistakes, plus
 * questions due for spaced review (like ones answered right a while ago). ?focus=due (the "Review
 * due" row and chip) builds the spaced review only. The page speaks of questions and lessons only
 * (owner, Nov 28: no skills anywhere). Like practice: on the site's grid, no scroll effects.
 */
export default function ReviewPage() {
  const [params] = useSearchParams()
  const lessonParam = params.get('lessonId')
  const lessonId = lessonParam ? lessonIdFromKey(lessonParam) : undefined
  const focus = params.get('focus') === 'due' ? 'due' : undefined
  const loc = lessonId ? getLesson(lessonId) : undefined
  useDocumentTitle(loc ? `Review: ${loc.lesson.title}` : 'Review your mistakes')

  return (
    <Container className="pb-[calc(3rem+4vw)]">
      {loc ? (
        <BackLink to={lessonPath(loc.lesson.id)} className="mt-4">
          {loc.lesson.title}
        </BackLink>
      ) : null}
      {/* a new ?lessonId= means a different set */}
      <ReviewScreen key={`${lessonId ?? 'all'}|${focus ?? ''}`} lessonId={loc ? loc.lesson.id : undefined} loc={loc} focus={focus} />
    </Container>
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
  // "New review set" after a due-only review: the due questions were just answered, so go back to the full set
  const restart = () => setRun((prev) => buildRun(lessonId, prev.id + 1))

  if (run.refs.length === 0) {
    const cleared = run.id > 1
    return (
      <StateScreen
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
          : loc
            ? 'Do this lesson’s practice first.'
            : 'Do some practice or a unit test first.'}
      </StateScreen>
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
    <>
      <PageHeader
        // a long word in the narrow label column breaks with a hyphen instead of running into the title
        eyebrow={<span className="hyphens-auto">Personalized review</span>}
        title={title}
        description={
          <p>
            This set of {n} question{n === 1 ? '' : 's'} was built from <em>your</em> answers: the same kinds of questions with new numbers.
            {mistake.count ? ' The first ones aim at the exact mistakes you made: get one right and that mistake comes off your list.' : ''}
            {due.count ? ` ${mistake.count || weak.count ? 'Then' : 'It’s'} a quick check on questions you got right a while ago, so they stick.` : ''}
          </p>
        }
        reveal={false}
      />

      {mistake.count || weak.count ? (
        <ReasonGroup reason="mistake" title={mistake.count ? 'From your mistakes' : 'Questions to try again'} count={mistake.count + weak.count}>
          {mistake.targets.length ? (
            <ul role="list" className="mt-5 border-t border-line">
              {mistake.targets.map((t) => (
                <li key={t.key} className="border-b border-line py-3.5 text-body text-ink">
                  <span className="block max-w-[62ch] font-medium">
                    <MathText source={t.label} />
                  </span>
                  {t.lesson ? <span className="block text-muted">{t.lesson}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <LessonChips lessons={[...mistake.lessons, ...weak.lessons]} />
        </ReasonGroup>
      ) : null}

      {due.count ? (
        <ReasonGroup
          reason="due"
          title="Due for review"
          count={due.count}
          lead="You got these right before. Answering them again now, spaced out over days, is what makes them stick."
        >
          <LessonChips lessons={due.lessons} />
        </ReasonGroup>
      ) : null}

      <IntroActions>
        <Button size="lg" onClick={() => setStarted(true)} leading={<SparkleIcon size={18} />}>
          Start review
        </Button>
      </IntroActions>
    </>
  )
}

/** One reason the set was built (mistakes, due for review): a medium heading with its icon and question count, in the wide column. */
function ReasonGroup({ reason, title, count, lead, children }: { reason: ReviewReason; title: string; count: number; lead?: ReactNode; children: ReactNode }) {
  const Icon = reason === 'due' ? RotateIcon : TargetIcon
  return (
    <IntroBlock
      icon={<Icon size={24} />}
      // one run of text, with a no-break space before the " · ", so a wrapped line never starts with the dot
      heading={
        <span>
          {title}
          {' '}
          <span className="text-muted">
            · {count} question{count === 1 ? '' : 's'}
          </span>
        </span>
      }
      lead={lead}
    >
      {children}
    </IntroBlock>
  )
}

/** The lessons a group's questions come from, as outline chips (labels, not links). */
function LessonChips({ lessons }: { lessons: string[] }) {
  const unique = [...new Set(lessons)]
  if (unique.length === 0) return null
  return (
    <ul role="list" aria-label="From these lessons" className="mt-5 flex flex-wrap gap-2">
      {unique.map((s) => (
        <li key={s} className="rounded-full border border-field px-3.5 py-1.5 text-body text-ink">
          {s}
        </li>
      ))}
    </ul>
  )
}

interface ReasonSummary {
  count: number
  /** targeted misconceptions (labels from the generated problems), with the lesson each question is from */
  targets: { key: string; label: string; lesson?: string }[]
  /** "1.3 The Power Rule": the lessons the questions come from */
  lessons: string[]
}

/** Per reason: how many questions, the misconceptions targeted and the lessons involved. */
function describeSet(refs: ReviewRef[]): Record<ReviewReason, ReasonSummary> {
  const out: Record<ReviewReason, ReasonSummary> = {
    mistake: { count: 0, targets: [], lessons: [] },
    due: { count: 0, targets: [], lessons: [] },
    weak: { count: 0, targets: [], lessons: [] },
  }
  const { entries } = generateEntries(refs)
  const seen = new Set<string>()
  for (const { ref, problem } of entries) {
    const reason: ReviewReason = (ref as Partial<ReviewRef>).reason ?? 'mistake'
    const group = out[reason]
    group.count += 1
    const lessonId = getSkill(ref.skillId)?.lessonId
    const lesson = lessonId && getLesson(lessonId) ? numberedLessonTitle(lessonId) : undefined
    if (lesson && !group.lessons.includes(lesson)) group.lessons.push(lesson)
    const id = ref.targetMisconception
    if (!id) continue
    const key = `${ref.skillId}:${id}`
    if (seen.has(key)) continue
    seen.add(key)
    const m = problem.parts.flatMap((p) => p.misconceptions).find((x) => x.id === id)
    if (m) group.targets.push({ key, label: m.label, lesson })
  }
  return out
}
